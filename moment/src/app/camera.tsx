import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, KeyboardAvoidingView, Linking, Platform, TextInput, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Avatar,
  Button,
  Glass,
  Icon,
  PressableScale,
  StateView,
  Text,
  type IconName,
  type StateViewProps,
} from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { chatTitle, pickDefaultChat, useChats, type ChatSummary } from '@/features/chats/api';
import { fetchMessage } from '@/features/messages/api';
import { queuePhoto } from '@/features/messages/outbox';
import { ReplyChip } from '@/features/messages/ReplyChip';
import { RecipientSheet } from '@/features/photos/RecipientSheet';
import { takePhotoWithSystemCamera } from '@/features/photos/system-camera';
import { confirmAsync } from '@/lib/confirm';
import { loadErrorState } from '@/lib/errors';
import { processPhoto, type ProcessedPhoto } from '@/lib/images';
import {
  CAPTION_COUNT_FROM,
  CAPTION_MAX,
  clampVisible,
  cleanOrNull,
  oneLine,
  visibleLength,
} from '@/lib/text-limit';
import {
  brandGradient,
  colors,
  maxContentWidth,
  resolveFontFamily,
  typography,
} from '@/theme/tokens';

/** The camera is always dark (Implementation 3.3). */
const dark = colors.dark;
const fadeTop = ['rgba(11,11,15,0.7)', 'rgba(11,11,15,0)'] as const;
const fadeBottom = ['rgba(11,11,15,0)', 'rgba(11,11,15,0.4)', 'rgba(11,11,15,0.85)'] as const;

/** How long "sent ✓" shows before the camera closes. */
const TOAST_MS = 900;

type Captured = {
  uri: string;
  /** Resizing starts right after capture, while the caption is typed (Implementation 6.2). */
  processing: Promise<ProcessedPhoto>;
};

/**
 * Stitch `camera_caption`. Opened from the tab bar, a chat (`?chatId=`), or the
 * widget's camera button. `replyTo` links the photo to the one it answers (Phase 4).
 */
export default function Camera() {
  const params = useLocalSearchParams<{ chatId?: string; replyTo?: string }>();
  const { session, profile } = useAuth();
  const chats = useChats(session?.user.id);
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [openedAt] = useState(() => Date.now());

  // Asked again when coming back from iOS Settings (CAM-03).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void getPermission();
    });
    return () => sub.remove();
  }, [getPermission]);

  const target = useMemo(
    () => pickDefaultChat(chats.data, params.chatId, profile?.widget_chat_id ?? null),
    [chats.data, params.chatId, profile?.widget_chat_id],
  );

  let content: ReactNode;
  // The camera starts straight away; who it sends to is worked out while you frame the
  // shot, so tapping the widget gets to the shutter as fast as possible (Implementation 6.2).
  if (chats.isError && !chats.data) {
    content = (
      <CameraNotice
        {...loadErrorState(chats.error)}
        action={{ label: 'Try again', onPress: () => chats.refetch() }}
      />
    );
  } else if (!chats.isPending && !target) {
    // No connections yet (CAM-14).
    content = (
      <CameraNotice
        kind="empty"
        icon="favorite-border"
        title="connect with your person first"
        message="then send them the moment you're in"
        action={{ label: 'Find your person', onPress: () => router.replace('/search') }}
      />
    );
  } else {
    content = (
      <CameraFlow
        chats={chats.data ?? []}
        initialChatId={target?.id ?? null}
        replyTo={params.replyTo ?? null}
        openedAt={openedAt}
        permission={permission}
        requestPermission={requestPermission}
      />
    );
  }

  return (
    <View className="flex-1 bg-dark-background">
      <StatusBar style="light" />
      {content}
    </View>
  );
}

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/chats');
}

// ---------------------------------------------------------------------------

type FlowProps = {
  /** Empty while the chats list is still loading. */
  chats: ChatSummary[];
  /** The default recipient, or null until the chats have loaded. */
  initialChatId: string | null;
  replyTo: string | null;
  openedAt: number;
  permission: ReturnType<typeof useCameraPermissions>[0];
  requestPermission: ReturnType<typeof useCameraPermissions>[1];
};

function CameraFlow({
  chats,
  initialChatId,
  replyTo,
  openedAt,
  permission,
  requestPermission,
}: FlowProps) {
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraView>(null);

  /** Set when you pick someone else in the recipient list. */
  const [chosenChatId, setChosenChatId] = useState<string | null>(null);
  const [facing, setFacing] = useState<CameraType>('back');
  const [flash, setFlash] = useState<'off' | 'on'>('off');
  const [ready, setReady] = useState(false);
  const [mountFailed, setMountFailed] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [captured, setCaptured] = useState<Captured | null>(null);
  const [caption, setCaption] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');

  const chat: ChatSummary | undefined =
    chats.find((c) => c.id === (chosenChatId ?? initialChatId)) ?? chats[0];
  const isWeb = Platform.OS === 'web';
  // A reply belongs to the chat it was started in; sending elsewhere makes it a normal photo.
  const activeReplyTo =
    replyTo && (chosenChatId === null || chosenChatId === initialChatId) ? replyTo : null;

  // Pause the camera while the app is in the background; a taken photo and its caption stay (CAM-18).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAppActive(s === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  const capturedUri = useRef<string | null>(null);
  useEffect(() => {
    capturedUri.current = captured?.uri ?? null;
  }, [captured]);

  const startProcessing = (uri: string) => {
    const processing = processPhoto(uri);
    // A photo that can't be used sends you back to the camera (SEND-12).
    processing.catch(() => {
      if (capturedUri.current !== uri) return;
      setCaptured(null);
      setNotice("couldn't use this photo, try again");
    });
    capturedUri.current = uri;
    setCaptured({ uri, processing });
    setCaption('');
  };

  const takePicture = async () => {
    // One photo per tap; the shutter waits until it's ready (CAM-17).
    if (capturing || !ready || !cameraRef.current) return;
    setCapturing(true);
    try {
      if (!isWeb) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.9 });
      if (photo?.uri) startProcessing(photo.uri);
    } catch {
      setNotice("couldn't take that one, try again");
    } finally {
      setCapturing(false);
    }
  };

  const openSystemCamera = async () => {
    if (picking) return;
    setPicking(true);
    try {
      const uri = await takePhotoWithSystemCamera();
      if (uri) startProcessing(uri);
    } finally {
      setPicking(false);
    }
  };

  const onClose = async () => {
    if (captured && !sent) {
      const discard = await confirmAsync({
        title: 'discard this moment?',
        confirmLabel: 'Discard',
        cancelLabel: 'Keep',
        destructive: true,
      });
      // Discarding goes back to the live camera, so you can take another (CAM-13).
      if (discard) setCaptured(null);
      return;
    }
    close();
  };

  const send = async () => {
    // One message per photo: the button locks after the first tap (SEND-01).
    if (!captured || sending || sent || !session || !chat) return;
    setSending(true);
    let images: ProcessedPhoto;
    // Check the original still exists while the photo finishes resizing.
    const originalCheck = activeReplyTo
      ? fetchMessage(activeReplyTo, session.user.id).catch(() => undefined)
      : Promise.resolve(undefined);
    try {
      images = await captured.processing;
    } catch {
      setSending(false);
      return; // startProcessing already went back to the camera with a notice.
    }

    // Deleted while the camera was open: send it as a normal photo (REP-02). If the
    // check itself failed (offline), keep the link; the outbox drops it if it's stale.
    let sendReplyTo = activeReplyTo;
    const original = await originalCheck;
    if (activeReplyTo && original !== undefined && (!original || original.deletedAt)) {
      sendReplyTo = null;
      setNotice('original was deleted');
    }

    queuePhoto({
      id: Crypto.randomUUID(),
      chatId: chat.id,
      senderId: session.user.id,
      caption: cleanOrNull(caption),
      replyTo: sendReplyTo,
      images,
      cameraOpenedAt: openedAt,
    });
    if (!isWeb) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSent(true);

    // The upload carries on in the chat, so nothing waits on the network here (SEND-07).
    setTimeout(() => {
      if (router.canGoBack()) router.back();
      else router.replace(`/chat/${chat.id}` as Href);
    }, TOAST_MS);
  };

  // --- Permission ---------------------------------------------------------

  let live: ReactNode;
  if (!permission) {
    live = <CameraNotice kind="loading" />;
  } else if (!permission.granted && permission.canAskAgain && !mountFailed) {
    // Explain first, then the system prompt (CAM-01).
    live = (
      <CameraNotice
        kind="empty"
        icon="photo-camera"
        title="Moment needs your camera to send moments"
        message="photos only go to the people you choose"
        action={{ label: 'Allow camera', onPress: () => void requestPermission() }}
      />
    );
  } else if (!permission.granted || mountFailed) {
    // Refused, removed later in Settings, or the browser camera didn't start (CAM-02, CAM-03, CAM-04).
    live = (
      <CameraNotice
        kind="error"
        icon="no-photography"
        title={mountFailed ? "the camera didn't start" : 'camera is off for Moment'}
        message={
          isWeb
            ? 'you can still take a photo with your iPhone camera'
            : 'turn on Camera for Moment in Settings to send moments'
        }
        action={
          isWeb
            ? { label: 'Use iPhone camera', onPress: () => void openSystemCamera() }
            : { label: 'Open Settings', onPress: () => void Linking.openSettings() }
        }
        footer={
          isWeb ? (
            <Button
              variant="text"
              label="Try again"
              onPress={() => {
                setMountFailed(false);
                void requestPermission();
              }}
            />
          ) : undefined
        }
      />
    );
  }

  // --- Screen -------------------------------------------------------------

  const showFlash = !isWeb && facing === 'back' && !captured; // CAM-06

  if (live && !captured) {
    return (
      <>
        {live}
        {notice ? <Toast top={insets.top + 64} label={notice} icon="error-outline" /> : null}
      </>
    );
  }

  return (
    <View className="flex-1 items-center">
      <View className="w-full flex-1" style={{ maxWidth: maxContentWidth }}>
        {/* Viewfinder or captured photo, edge to edge */}
        <View className="absolute inset-0">
          {captured ? (
            <Image
              source={{ uri: captured.uri }}
              contentFit="cover"
              style={{ flex: 1 }}
              accessibilityLabel="Your photo"
            />
          ) : (
            <CameraView
              ref={cameraRef}
              style={{ flex: 1 }}
              facing={facing}
              flash={flash}
              // Front photos are saved as seen in the preview (CAM-07).
              mirror={facing === 'front'}
              active={appActive}
              animateShutter={false}
              onCameraReady={() => setReady(true)}
              onMountError={() => setMountFailed(true)}
            />
          )}
          <LinearGradient
            colors={fadeTop}
            pointerEvents="none"
            style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 128 + insets.top }}
          />
          <LinearGradient
            colors={fadeBottom}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: 208 + insets.bottom,
            }}
          />
        </View>

        {/* Top controls */}
        <View
          className="flex-row items-center justify-between px-page-margin pt-md"
          style={{ paddingTop: insets.top + 12 }}
        >
          <CircleButton icon="close" label="Close camera" onPress={() => void onClose()} />
          {showFlash ? (
            <CircleButton
              icon={flash === 'on' ? 'flash-on' : 'flash-off'}
              label="Toggle flash"
              onPress={() => setFlash((f) => (f === 'on' ? 'off' : 'on'))}
            />
          ) : (
            <View className="h-11 w-11" />
          )}
        </View>
        {activeReplyTo && session ? (
          <View className="mt-sm items-center">
            <ReplyChip
              replyTo={activeReplyTo}
              myId={session.user.id}
              privacy={chat?.myPrivacy ?? false}
              align="center"
              scheme="dark"
            />
          </View>
        ) : null}

        {captured ? (
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            className="flex-1 justify-end"
          >
            <View className="gap-xl px-page-margin" style={{ paddingBottom: insets.bottom + 32 }}>
              <CaptionField value={caption} onChange={setCaption} />
              <View className="flex-row items-center justify-between gap-md">
                <RecipientChip chats={chats} chat={chat} onChange={setChosenChatId} />
                {/* Waits for the chats list if it's still loading. */}
                <SendPill onPress={() => void send()} busy={sending || !chat} done={sent} />
              </View>
            </View>
          </KeyboardAvoidingView>
        ) : (
          <View className="flex-1 justify-end">
            <View
              className="flex-row items-center justify-between px-page-margin"
              style={{ paddingBottom: insets.bottom + 32 }}
            >
              <View className="h-11 w-11" />
              <Shutter onPress={() => void takePicture()} disabled={capturing || !ready} />
              <CircleButton
                icon="flip-camera-ios"
                label="Flip camera"
                onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
              />
            </View>
          </View>
        )}

        {sent ? <Toast top={insets.top + 64} label="sent ✓" icon="check-circle" success /> : null}
        {notice ? (
          <Toast top={insets.top + (sent ? 112 : 64)} label={notice} icon="error-outline" />
        ) : null}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Parts
// ---------------------------------------------------------------------------

/** 44 pt dark glass circle: close, flash, flip. */
function CircleButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <PressableScale
      scaleTo={0.95}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="rounded-full"
    >
      <Glass scheme="dark" className="h-11 w-11 items-center justify-center rounded-full">
        <Icon name={icon} size={22} color={dark.onSurface} />
      </Glass>
    </PressableScale>
  );
}

/** 80 pt shutter with the coral-to-peach ring. */
function Shutter({ onPress, disabled }: { onPress: () => void; disabled: boolean }) {
  return (
    <PressableScale
      scaleTo={0.9}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel="Capture moment"
      accessibilityState={{ disabled }}
      className="rounded-full shadow-lg"
    >
      <LinearGradient
        colors={brandGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ width: 80, height: 80, borderRadius: 40, padding: 4 }}
      >
        <View
          className="flex-1 rounded-full border-4 bg-light-surface"
          style={{ borderColor: 'rgba(11,11,15,0.2)', opacity: disabled ? 0.85 : 1 }}
        />
      </LinearGradient>
    </PressableScale>
  );
}

/** Tap-to-type caption in white Nunito with a soft shadow, one line, 60 characters. */
function CaptionField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const count = visibleLength(value);
  const caption = typography['caption-photo'];
  const label = typography['label-sm'];

  return (
    <View className="items-center">
      <TextInput
        value={value}
        onChangeText={(text) => onChange(clampVisible(oneLine(text), CAPTION_MAX))}
        placeholder="add a line..."
        placeholderTextColor="rgba(255,255,255,0.7)"
        accessibilityLabel="Photo caption"
        // One line: return closes the keyboard and adds nothing (CAM-12).
        returnKeyType="done"
        submitBehavior="blurAndSubmit"
        autoCapitalize="none"
        selectionColor={dark.primary}
        className="w-full text-center text-light-surface"
        style={[
          {
            fontFamily: resolveFontFamily(caption.family, caption.fontWeight),
            fontSize: caption.fontSize,
            lineHeight: caption.lineHeight,
            minHeight: 44,
            textShadowColor: 'rgba(0,0,0,0.45)',
            textShadowOffset: { width: 0, height: 1 },
            textShadowRadius: 6,
          },
          { outlineStyle: 'none' } as object,
        ]}
      />
      <Text
        variant="label-sm"
        tone="none"
        tabular
        className="mt-xs text-light-surface/80"
        style={{ fontFamily: resolveFontFamily(label.family, label.fontWeight) }}
        accessibilityLiveRegion="polite"
      >
        {count >= CAPTION_COUNT_FROM ? `${count}/${CAPTION_MAX}` : 'tap to edit caption'}
      </Text>
    </View>
  );
}

/** "to Riya ♥". Opens the chat list only when there's more than one chat (CAM-16). */
function RecipientChip({
  chats,
  chat,
  onChange,
}: {
  chats: ChatSummary[];
  chat: ChatSummary | undefined;
  onChange: (chatId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  if (!chat) {
    return (
      <Glass
        scheme="dark"
        fillClassName="bg-dark-surface/75"
        className="min-h-[44px] flex-row items-center rounded-pill px-lg py-sm"
      >
        <Text variant="headline" tone="none" className="text-dark-on-surface-muted">
          loading...
        </Text>
      </Glass>
    );
  }
  const title = chatTitle(chat);
  const label = chat.type === 'direct' ? `to ${title} ♥` : `to ${title}`;
  const canChange = chats.length > 1;

  const chip = (
    <Glass
      scheme="dark"
      fillClassName="bg-dark-surface/75"
      className="min-h-[44px] flex-row items-center gap-sm rounded-pill px-lg py-sm"
    >
      <Avatar name={title} size={24} />
      <Text
        variant="headline"
        tone="none"
        numberOfLines={1}
        className="shrink text-dark-on-surface"
      >
        {label}
      </Text>
      {canChange ? <Icon name="expand-more" size={18} color={dark.onSurface} /> : null}
    </Glass>
  );

  if (!canChange) {
    return (
      <View
        className="shrink rounded-pill shadow-sm"
        accessible
        accessibilityLabel={`Sending ${label}`}
      >
        {chip}
      </View>
    );
  }

  return (
    <>
      <PressableScale
        scaleTo={0.97}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Sending ${label}. Change`}
        className="rounded-pill shadow-sm"
        wrapperStyle={{ flexShrink: 1 }}
      >
        {chip}
      </PressableScale>
      <RecipientSheet
        visible={open}
        chats={chats}
        selectedId={chat.id}
        onSelect={(id) => {
          onChange(id);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

/** Gradient "Send" pill that pulses once when tapped, like a shutter. */
function SendPill({ onPress, busy, done }: { onPress: () => void; busy: boolean; done: boolean }) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  const style = useAnimatedStyle(() =>
    reduceMotion ? { opacity: pulse.value } : { transform: [{ scale: pulse.value }] },
  );

  const press = () => {
    pulse.set(
      withSequence(
        withTiming(reduceMotion ? 0.6 : 0.9, { duration: 120 }),
        withTiming(1, { duration: 200 }),
      ),
    );
    onPress();
  };

  return (
    <Animated.View style={style}>
      <Button
        label="Send"
        icon="arrow-upward"
        size="md"
        onPress={press}
        loading={busy && !done}
        disabled={done}
      />
    </Animated.View>
  );
}

/** Glass pill at the top: "sent ✓" with a green check, or a short notice. */
function Toast({
  top,
  label,
  icon,
  success,
}: {
  top: number;
  label: string;
  icon: IconName;
  success?: boolean;
}) {
  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(200)}
      pointerEvents="none"
      className="absolute left-0 right-0 items-center"
      style={{ top }}
      accessibilityLiveRegion="polite"
    >
      <Glass
        scheme="dark"
        fillClassName="bg-dark-surface/85"
        className="flex-row items-center gap-xs rounded-pill px-lg py-sm shadow-md"
      >
        <Icon name={icon} size={18} color={success ? dark.success : dark.onSurface} />
        <Text variant="footnote" weight={600} tone="none" className="text-dark-on-surface">
          {label}
        </Text>
      </Glass>
    </Animated.View>
  );
}

/**
 * A state shown instead of the camera: loading, no chats, permission. These follow the
 * phone's light or dark setting like the rest of the app, with a way out at the top.
 */
function CameraNotice({ footer, ...props }: StateViewProps & { footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-1 items-center bg-light-background dark:bg-dark-background"
      style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom }}
    >
      <StatusBar style="auto" />
      <View className="w-full flex-1 px-page-margin" style={{ maxWidth: maxContentWidth }}>
        <Button
          variant="icon"
          icon="close"
          iconSize={22}
          accessibilityLabel="Close camera"
          onPress={close}
        />
        <StateView {...props} />
        {footer ? <View className="items-center pb-2xl">{footer}</View> : null}
      </View>
    </View>
  );
}
