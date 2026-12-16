import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  FlatList,
  Pressable,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScratchReveal } from '@/components/ScratchReveal';
import {
  Button,
  Glass,
  GlassPill,
  Icon,
  PressableScale,
  StateView,
  Text,
  type StateViewProps,
} from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { pickDefaultChat, useChats, type ChatSummary } from '@/features/chats/api';
import { personName } from '@/features/connections/api';
import { localImageFor } from '@/features/messages/outbox';
import { useChatRealtime } from '@/features/messages/realtime';
import { useMessage, type Message } from '@/features/messages/api';
import { ReplyChip } from '@/features/messages/ReplyChip';
import { markSeen } from '@/features/messages/seen';
import { useViewerSet, type ViewerPhoto } from '@/features/messages/viewer';
import { useSignedUrl } from '@/features/photos/signed-urls';
import { loadErrorState } from '@/lib/errors';
import { agoTime, shortTime } from '@/lib/time';
import { brandGradient, colors, maxContentWidth } from '@/theme/tokens';

/** A clear photo counts as seen after about this long on screen (VIEW-06). */
const SEEN_AFTER_MS = 1000;
/** A photo deleted while open shows "moment deleted" this long, then moves on (DEL-04). */
const DELETED_PAUSE_MS = 1200;

const scrim = ['rgba(11,11,15,0)', 'rgba(11,11,15,0.6)', 'rgba(11,11,15,0.92)'] as const;
const topFade = ['rgba(11,11,15,0.7)', 'rgba(11,11,15,0)'] as const;
const dark = colors.dark;

/**
 * Photo viewer: where a tap on the widget's photo lands, and where a photo in the chat
 * opens (Architecture 7.3). No Stitch screen yet; built from `Moment_Design.md` 5.7.
 */
export default function Viewer() {
  const params = useLocalSearchParams<{ chatId?: string; messageId?: string }>();
  const { session, profile } = useAuth();
  const myId = session?.user.id;
  const chats = useChats(myId);

  // The widget's chat unless another was asked for (VIEW-04).
  const chat = useMemo(
    () => pickDefaultChat(chats.data, params.chatId, profile?.widget_chat_id ?? null),
    [chats.data, params.chatId, profile?.widget_chat_id],
  );

  if (chats.isPending || !myId) return <ViewerNotice kind="loading" />;
  if (chats.isError && !chats.data) {
    return (
      <ViewerNotice
        {...loadErrorState(chats.error)}
        action={{ label: 'Try again', onPress: () => chats.refetch() }}
      />
    );
  }
  if (!chat) {
    // VIEW-01.
    return (
      <ViewerNotice
        kind="empty"
        icon="favorite-border"
        title="connect with your person first"
        message="then their moments show up here"
        action={{ label: 'Find your person', onPress: () => router.replace('/search') }}
      />
    );
  }

  return <PhotoViewer key={chat.id} chat={chat} myId={myId} startAt={params.messageId ?? null} />;
}

function close() {
  // Never a blank page: back if there's somewhere to go, else the chats list (VIEW-12).
  if (router.canGoBack()) router.back();
  else router.replace('/chats');
}

// ---------------------------------------------------------------------------

function PhotoViewer({
  chat,
  myId,
  startAt,
}: {
  chat: ChatSummary;
  myId: string;
  startAt: string | null;
}) {
  const insets = useSafeAreaInsets();
  const set = useViewerSet(chat.id, myId, startAt);
  const listRef = useRef<FlatList<ViewerPhoto>>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  const [chosenIndex, setChosenIndex] = useState<number | null>(null);
  /** New photos you jumped to with "1 new", in front of the starting set. */
  const [jumpedTo, setJumpedTo] = useState<ViewerPhoto[]>([]);
  /** New photos from your partner waiting behind the "1 new" pill (VIEW-05). */
  const [incoming, setIncoming] = useState<ViewerPhoto[]>([]);
  const [deleted, setDeleted] = useState<ReadonlySet<string>>(() => new Set());
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(() => new Set());
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set());

  const photos = useMemo(() => [...jumpedTo, ...(set.data?.photos ?? [])], [jumpedTo, set.data]);
  const index = Math.min(chosenIndex ?? set.data?.startIndex ?? 0, Math.max(0, photos.length - 1));
  const current: ViewerPhoto | undefined = photos[index];

  const nameOf = (senderId: string) => {
    if (senderId === myId) return 'you';
    const person = chat.others.find((p) => p.id === senderId);
    return person ? personName(person) : 'them';
  };

  const isDeleted = (p: ViewerPhoto) => !!p.deletedAt || deleted.has(p.id);
  const isSeen = (p: ViewerPhoto) => p.seenByMe || seen.has(p.id) || revealed.has(p.id);
  // Covered: privacy on, your partner's photo, not revealed yet. Yours are always clear (PRIV-03).
  const isCovered = (p: ViewerPhoto) =>
    chat.myPrivacy && p.senderId !== myId && !isSeen(p) && !isDeleted(p);

  const currentCovered = !!current && isCovered(current);
  const currentDeleted = !!current && isDeleted(current);

  useChatRealtime(chat.id, {
    onInsert: (m) => {
      if (m.kind !== 'photo' || m.senderId === myId) return;
      setIncoming((prev) => (prev.some((p) => p.id === m.id) ? prev : [m, ...prev]));
    },
    onUpdate: (m) => {
      if (!m.deletedAt) return;
      setDeleted((prev) => new Set(prev).add(m.id));
      setIncoming((prev) => prev.filter((p) => p.id !== m.id));
    },
  });

  // Seen after about a second on screen, so a quick swipe past doesn't count (VIEW-06).
  const currentId = current?.id;
  const shouldMark =
    !!current &&
    current.senderId !== myId &&
    !currentCovered &&
    !currentDeleted &&
    !isSeen(current);
  useEffect(() => {
    if (!shouldMark || !currentId) return;
    const timer = setTimeout(() => {
      markSeen(chat.id, [currentId]);
      setSeen((prev) => new Set(prev).add(currentId));
    }, SEEN_AFTER_MS);
    return () => clearTimeout(timer);
  }, [shouldMark, currentId, chat.id]);

  const goTo = (next: number, animated = true) => {
    if (next < 0 || next >= photos.length) return;
    setChosenIndex(next);
    listRef.current?.scrollToIndex({ index: next, animated });
  };

  // Deleted while open: say so, then move to the next one (DEL-04).
  useEffect(() => {
    if (!currentDeleted) return;
    const timer = setTimeout(() => {
      if (index < photos.length - 1) {
        setChosenIndex(index + 1);
        listRef.current?.scrollToIndex({ index: index + 1, animated: true });
      }
    }, DELETED_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [currentDeleted, index, photos.length]);

  const reveal = (p: ViewerPhoto) => {
    setRevealed((prev) => new Set(prev).add(p.id));
    markSeen(chat.id, [p.id]);
  };

  const showIncoming = () => {
    setJumpedTo((prev) => [...incoming, ...prev]);
    setIncoming([]);
    setChosenIndex(0);
    requestAnimationFrame(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }));
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (size.width === 0) return;
    const next = Math.round(e.nativeEvent.contentOffset.x / size.width);
    if (next !== index && next >= 0 && next < photos.length) setChosenIndex(next);
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };

  const openCamera = () => router.push(`/camera?chatId=${chat.id}` as Href);
  const reply = (p: ViewerPhoto) =>
    router.push(`/camera?chatId=${chat.id}&replyTo=${p.id}` as Href);

  // --- States ----------------------------------------------------------------

  if (set.isPending) return <ViewerNotice kind="loading" />;
  if (set.isError) {
    return (
      <ViewerNotice
        {...loadErrorState(set.error)}
        action={{ label: 'Try again', onPress: () => set.refetch() }}
      />
    );
  }
  if (photos.length === 0) {
    // VIEW-02.
    return (
      <ViewerNotice
        kind="empty"
        icon="photo-camera"
        title="nothing new yet... go make one"
        message="send a moment and it shows up here"
        action={{ label: 'Send a moment', onPress: openCamera }}
      />
    );
  }

  const canReply = !!current && current.senderId !== myId && !currentCovered && !currentDeleted;
  const showArrows = currentCovered && photos.length > 1;

  return (
    <View className="flex-1 bg-dark-background">
      <StatusBar style="light" />
      {/* While a photo is covered, rubbing near the edge must not go back (PRIV-10). */}
      <Stack.Screen options={{ gestureEnabled: !currentCovered }} />

      <View
        className="w-full flex-1 self-center"
        style={{ maxWidth: maxContentWidth }}
        onLayout={onLayout}
      >
        {size.width > 0 ? (
          <FlatList
            ref={listRef}
            data={photos}
            keyExtractor={(p) => p.id}
            horizontal
            pagingEnabled
            // Covered photos page with the arrows instead, so rubbing never turns the page.
            scrollEnabled={!currentCovered && photos.length > 1}
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={index}
            getItemLayout={(_, i) => ({ length: size.width, offset: size.width * i, index: i })}
            onScroll={onScroll}
            scrollEventThrottle={32}
            windowSize={3}
            initialNumToRender={1}
            renderItem={({ item }) => (
              <Slide
                photo={item}
                width={size.width}
                height={size.height}
                covered={isCovered(item)}
                deleted={isDeleted(item)}
                from={nameOf(item.senderId)}
                onRevealed={() => reveal(item)}
                pairWithId={chat.myReplyLayout === 'side_by_side' ? item.replyTo : null}
                myId={myId}
                topInset={insets.top + 64}
                isPhotoCovered={isCovered}
                nameOf={nameOf}
                onOpenOriginal={(id) => {
                  const target = photos.findIndex((p) => p.id === id);
                  if (target >= 0) goTo(target);
                }}
              />
            )}
          />
        ) : null}

        {/* Top: close, who and when, "1 new", and what it replies to */}
        <LinearGradient
          colors={topFade}
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, right: 0, top: 0, height: insets.top + 120 }}
        />
        <View
          className="absolute left-0 right-0 top-0 px-page-margin"
          style={{ paddingTop: insets.top + 8 }}
          pointerEvents="box-none"
        >
          <View className="flex-row items-center justify-between" pointerEvents="box-none">
            <CircleButton icon="close" label="Close" onPress={close} />
            {current && !currentDeleted ? (
              <GlassPill
                scheme="dark"
                label={`${nameOf(current.senderId)} · ${shortTime(current.createdAt)}`}
              />
            ) : (
              <View />
            )}
            <View className="h-11 w-11" />
          </View>

          <View className="mt-sm items-center gap-sm" pointerEvents="box-none">
            {incoming.length > 0 ? (
              <PressableScale
                onPress={showIncoming}
                accessibilityRole="button"
                accessibilityLabel={
                  incoming.length === 1
                    ? '1 new moment. Show it'
                    : `${incoming.length} new moments. Show them`
                }
                className="rounded-pill shadow-md"
              >
                <View className="flex-row items-center gap-xs rounded-pill bg-dark-accent px-md py-xs">
                  <Text variant="label-sm" tone="on-accent">
                    {incoming.length} new
                  </Text>
                  <Icon name="arrow-forward" size={14} color={dark.onAccent} />
                </View>
              </PressableScale>
            ) : null}
            {/* Side by side shows the original above the photo instead. */}
            {current?.replyTo && !currentDeleted && chat.myReplyLayout !== 'side_by_side' ? (
              <ReplyChip
                replyTo={current.replyTo}
                myId={myId}
                privacy={chat.myPrivacy}
                align="center"
                scheme="dark"
                onPress={() => {
                  const target = photos.findIndex((p) => p.id === current.replyTo);
                  if (target >= 0) goTo(target);
                }}
              />
            ) : null}
          </View>
        </View>

        {/* Arrows while covered (Implementation 4.2) */}
        {showArrows ? (
          <>
            {index > 0 ? (
              <View className="absolute left-sm top-1/2 -mt-[22px]">
                <CircleButton
                  icon="chevron-left"
                  label="Previous photo"
                  onPress={() => goTo(index - 1)}
                />
              </View>
            ) : null}
            {index < photos.length - 1 ? (
              <View className="absolute right-sm top-1/2 -mt-[22px]">
                <CircleButton
                  icon="chevron-right"
                  label="Next photo"
                  onPress={() => goTo(index + 1)}
                />
              </View>
            ) : null}
          </>
        ) : null}

        {/* Bottom: caption, page dots, Reply and camera */}
        <View
          className="absolute bottom-0 left-0 right-0"
          style={{ paddingBottom: insets.bottom + 16 }}
          pointerEvents="box-none"
        >
          <LinearGradient
            colors={scrim}
            pointerEvents="none"
            style={{ position: 'absolute', left: 0, right: 0, top: -40, bottom: 0 }}
          />
          <View className="gap-md px-page-margin" pointerEvents="box-none">
            {current && !currentCovered && !currentDeleted && current.body ? (
              <Text variant="caption-photo" tone="on-photo" className="text-center">
                {current.body}
              </Text>
            ) : null}
            <PageDots count={photos.length} index={index} />
            <View className="flex-row items-center justify-center gap-md" pointerEvents="box-none">
              {canReply ? (
                <View className="flex-1">
                  <Button
                    label="Reply with a photo"
                    icon="photo-camera"
                    size="md"
                    fullWidth
                    onPress={() => current && reply(current)}
                  />
                </View>
              ) : null}
              <PressableScale
                onPress={openCamera}
                accessibilityRole="button"
                accessibilityLabel="Open camera"
                className="rounded-full shadow-md"
              >
                <LinearGradient
                  colors={brandGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 28,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name="photo-camera" size={26} color={colors.light.onAccent} />
                </LinearGradient>
              </PressableScale>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Parts
// ---------------------------------------------------------------------------

function Slide({
  photo,
  width,
  height,
  covered,
  deleted,
  from,
  onRevealed,
  pairWithId,
  myId,
  topInset,
  isPhotoCovered,
  nameOf,
  onOpenOriginal,
}: {
  photo: ViewerPhoto;
  width: number;
  height: number;
  covered: boolean;
  deleted: boolean;
  from: string;
  onRevealed: () => void;
  /** Side by side: the photo this one answers, shown above it as one moment (7b). */
  pairWithId: string | null;
  myId: string;
  topInset: number;
  isPhotoCovered: (p: ViewerPhoto) => boolean;
  nameOf: (senderId: string) => string;
  onOpenOriginal: (messageId: string) => void;
}) {
  // The clear photo loads only once rubbing starts, never behind a thin cover (PRIV-01).
  const [rubbing, setRubbing] = useState(false);
  const local = localImageFor(photo.id);
  const loadClear = !deleted && (!covered || rubbing);
  const clear = useSignedUrl(loadClear && !local ? photo.photoPath : null);
  const cover = useSignedUrl(covered && !deleted ? photo.blurPath : null);
  const source = loadClear ? (local ?? clear.url) : undefined;

  // A deleted or missing original leaves the reply on its own (PAIR-01, PAIR-04).
  const originalQuery = useMessage(deleted ? null : pairWithId, myId);
  const original =
    originalQuery.data && !originalQuery.data.deletedAt && originalQuery.data.kind === 'photo'
      ? originalQuery.data
      : null;

  if (deleted) {
    return (
      <View style={{ width, height }} className="items-center justify-center gap-sm">
        <Icon name="hide-image" size={32} color={dark.onSurfaceMuted} />
        <Text variant="headline" tone="none" className="text-dark-on-surface-muted">
          moment deleted
        </Text>
      </View>
    );
  }

  const peekHeight = original ? Math.round(height * 0.3) : 0;
  const top = original ? topInset : 0;
  const photoHeight = height - top - peekHeight;

  return (
    <View style={{ width, height }}>
      {original ? (
        <OriginalPeek
          original={original}
          width={width}
          height={peekHeight}
          top={top}
          covered={isPhotoCovered(original)}
          from={nameOf(original.senderId)}
          onPress={() => onOpenOriginal(original.id)}
        />
      ) : null}
      <View style={{ width, height: photoHeight }}>
        {source ? (
          <Image
            source={{ uri: source }}
            contentFit="contain"
            transition={200}
            accessible={!covered}
            accessibilityLabel={[
              from === 'you' ? 'your photo' : `photo from ${from}`,
              photo.body,
              agoTime(photo.createdAt),
            ]
              .filter(Boolean)
              .join(', ')}
            style={{ width, height: photoHeight }}
            onError={clear.refresh}
          />
        ) : null}
        {covered ? (
          <ScratchReveal
            coverUri={cover.url}
            width={width}
            height={photoHeight}
            subtitle={`private moment · ${agoTime(photo.createdAt)}`}
            accessibilityLabel={`Private moment from ${from}`}
            onStart={() => setRubbing(true)}
            onRevealed={onRevealed}
          />
        ) : null}
      </View>
    </View>
  );
}

/**
 * The photo a reply answers, above it in the side-by-side layout. Each photo keeps its
 * own privacy: a covered original stays frosted here (PAIR-03); tap it to go to it.
 */
function OriginalPeek({
  original,
  width,
  height,
  top,
  covered,
  from,
  onPress,
}: {
  original: Message;
  width: number;
  height: number;
  top: number;
  covered: boolean;
  from: string;
  onPress: () => void;
}) {
  const clear = useSignedUrl(covered ? null : original.photoPath);
  const blur = useSignedUrl(covered ? original.blurPath : null);
  const uri = covered ? blur.url : clear.url;
  const cardWidth = Math.round(width * 0.62);

  return (
    <View
      style={{ width, height: height + top, paddingTop: top }}
      className="items-center justify-end pb-sm"
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="imagebutton"
        accessibilityLabel={
          covered
            ? `Replying to a private moment from ${from}. Show it`
            : `Replying to ${from === 'you' ? 'your photo' : `a photo from ${from}`}. Show it`
        }
        className="flex-1 overflow-hidden rounded-photo bg-dark-surface-container"
        style={{ width: cardWidth }}
      >
        {uri ? (
          <Image source={{ uri }} contentFit="cover" accessible={false} style={{ flex: 1 }} />
        ) : null}
        {covered ? (
          <View className="absolute inset-0 items-center justify-center gap-xs bg-dark-surface/80">
            <Icon name="lock" size={18} color={dark.onSurface} />
            <Text variant="label-sm" tone="none" className="text-dark-on-surface">
              scratch it first
            </Text>
          </View>
        ) : null}
        <View className="absolute left-sm top-sm">
          <GlassPill scheme="dark" label={`replying to · ${from}`} />
        </View>
      </Pressable>
    </View>
  );
}

/** Up to 7 dots, the end ones smaller when there are more beyond them (VIEW-10, VIEW-11). */
function PageDots({ count, index }: { count: number; index: number }) {
  if (count <= 1) return null;
  const MAX = 7;
  const start = Math.min(Math.max(0, index - Math.floor(MAX / 2)), Math.max(0, count - MAX));
  const shown = Math.min(count, MAX);

  return (
    <View
      className="flex-row items-center justify-center gap-xs"
      accessible
      accessibilityLabel={`Photo ${index + 1} of ${count}`}
    >
      {Array.from({ length: shown }, (_, i) => {
        const n = start + i;
        const edge = (i === 0 && start > 0) || (i === shown - 1 && start + shown < count);
        const size = edge ? 4 : 6;
        return (
          <View
            key={n}
            style={{
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: n === index ? colors.light.surface : 'rgba(255,255,255,0.4)',
            }}
          />
        );
      })}
    </View>
  );
}

function CircleButton({
  icon,
  label,
  onPress,
}: {
  icon: 'close' | 'chevron-left' | 'chevron-right';
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4}>
      <Glass scheme="dark" className="h-11 w-11 items-center justify-center rounded-full">
        <Icon name={icon} size={24} color={dark.onSurface} />
      </Glass>
    </Pressable>
  );
}

/** Loading, empty and error, in the phone's own light or dark, with a way out. */
function ViewerNotice(props: StateViewProps & { footer?: ReactNode }) {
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
          accessibilityLabel="Close"
          onPress={close}
        />
        <StateView {...props} />
      </View>
    </View>
  );
}
