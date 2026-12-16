import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, View, useWindowDimensions, Platform } from 'react-native';

import { Glass, Icon, Text } from '@/components/ui';
import { useSignedUrl } from '@/features/photos/signed-urls';
import { colors, maxContentWidth, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-scheme';

import { ProgressRing } from './ProgressRing';

/** Below this width (iPhone SE) photo cards take 90% instead of 80% (A11Y-02). */
const NARROW_SCREEN = 380;

const scrim = ['rgba(11,11,15,0)', 'rgba(11,11,15,0.75)', 'rgba(11,11,15,0.95)'] as const;

export type PendingState = {
  status: 'sending' | 'waiting' | 'failed';
  progress: number;
  error: string | null;
  onRetry: () => void;
};

type Props = {
  /** Storage path of the `full` image. */
  path: string | null;
  /** A local copy, used first when there is one (your own photos this session). */
  localUri?: string | null;
  caption: string | null;
  time: string;
  mine: boolean;
  /** For VoiceOver: "photo from Riya" or "your photo" (A11Y-04). */
  who: string;
  pending?: PendingState;
  /** Opens the photo in the viewer. */
  onPress?: () => void;
  onLongPress?: () => void;
};

/** The card's width: 80% of the chat column, 90% on small phones. */
export function usePhotoCardWidth(): number {
  const { width } = useWindowDimensions();
  const column = Math.min(width, maxContentWidth) - spacing.pageMargin * 2;
  return Math.round(column * (width < NARROW_SCREEN ? 0.9 : 0.8));
}

/**
 * A photo in the chat (`chat_riya` `card-elevated`): 4:5, 20 pt corners, caption in
 * Nunito and the time on a dark scrim, so text over bright photos stays readable (A11Y-05).
 */
export function PhotoCard({
  path,
  localUri,
  caption,
  time,
  mine,
  who,
  pending,
  onPress,
  onLongPress,
}: Props) {
  const width = usePhotoCardWidth();
  const height = Math.round((width * 5) / 4);
  const label = [who, caption, time, pending ? pendingLabel(pending) : null]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      disabled={!onPress && !onLongPress}
      accessible
      accessibilityRole={onPress ? 'imagebutton' : 'image'}
      accessibilityLabel={label}
      accessibilityHint={onPress ? 'Opens the photo' : undefined}
      accessibilityActions={onLongPress ? [{ name: 'longpress', label: 'Delete' }] : undefined}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'longpress') onLongPress?.();
      }}
      className={[
        'overflow-hidden rounded-photo bg-light-surface-container shadow-sm dark:bg-dark-surface-container',
        mine ? 'self-end' : 'self-start',
      ].join(' ')}
      style={{ width, height }}
    >
      <PhotoImage path={path} localUri={localUri ?? null} />

      {caption || time ? (
        <LinearGradient
          colors={scrim}
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            padding: spacing.lg,
            paddingTop: 40,
          }}
        >
          {caption ? (
            <Text variant="caption-photo" tone="on-photo">
              {caption}
            </Text>
          ) : null}
          <Text variant="label-sm" tone="on-photo" tabular>
            {time}
          </Text>
        </LinearGradient>
      ) : null}

      {pending ? <PendingBadge pending={pending} /> : null}
    </Pressable>
  );
}

function pendingLabel(p: PendingState): string {
  if (p.status === 'sending') return 'sending';
  if (p.status === 'waiting') return 'waiting for connection';
  return p.error ?? "couldn't send";
}

/** Loads the signed address, fetches a new one once if it fails (CHAT-09), then offers a retry (CHAT-10). */
export function PhotoImage({ path, localUri }: { path: string | null; localUri: string | null }) {
  const palette = usePalette();
  const [localFailed, setLocalFailed] = useState(false);
  const [failures, setFailures] = useState(0);

  const useLocal = !!localUri && !localFailed;
  const { url, isError, refresh } = useSignedUrl(useLocal ? null : path);
  const source = useLocal ? localUri : url;
  const failed = !useLocal && (failures >= 2 || isError);

  if (failed) {
    return (
      <Pressable
        onPress={() => {
          setFailures(0);
          refresh();
        }}
        accessibilityRole="button"
        accessibilityLabel="Photo didn't load. Tap to retry"
        className="flex-1 items-center justify-center gap-sm"
      >
        <Icon name="image-not-supported" size={28} color={palette.onSurfaceMuted} />
        <Text variant="footnote" tone="muted">
          tap to retry
        </Text>
      </Pressable>
    );
  }

  if (!source) return null;

  return (
    <Image
      source={{ uri: source }}
      contentFit="cover"
      transition={200}
      recyclingKey={path ?? localUri ?? undefined}
      accessible={false}
      style={{ flex: 1 }}
      onError={() => {
        if (useLocal) {
          setLocalFailed(true);
          return;
        }
        // The first failure is usually an expired address: get a fresh one quietly.
        setFailures((n) => n + 1);
        refresh();
      }}
    />
  );
}

/** Upload state over your own photo: ring, "waiting for connection", or Retry. */
function PendingBadge({ pending }: { pending: PendingState }) {
  const onPhoto = colors.light.surface;
  return (
    <View className="absolute left-0 right-0 top-0 items-center p-md" pointerEvents="box-none">
      <Glass
        scheme="dark"
        intensity={30}
        fillClassName="bg-dark-surface/80"
        className="flex-row items-center gap-sm rounded-pill px-md py-xs"
      >
        {pending.status === 'sending' ? (
          <>
            <ProgressRing progress={pending.progress} size={18} stroke={2} />
            <Text variant="label-sm" tone="none" className="text-dark-on-surface">
              sending
            </Text>
          </>
        ) : (
          <>
            <Icon
              name={pending.status === 'waiting' ? 'wifi-off' : 'error-outline'}
              size={16}
              color={onPhoto}
            />
            <Text variant="label-sm" tone="none" className="text-dark-on-surface">
              {pendingLabel(pending)}
            </Text>
            <Pressable
              onPress={pending.onRetry}
              accessibilityRole="button"
              accessibilityLabel="Retry sending"
              hitSlop={12}
              className="min-h-[28px] justify-center"
            >
              <Text variant="label-sm" weight={700} tone="none" className="text-dark-primary">
                Retry
              </Text>
            </Pressable>
          </>
        )}
      </Glass>
    </View>
  );
}

/** Keeps long words and links inside the bubble on web (CHAT-05). Native wraps them already. */
export const webWrap =
  Platform.OS === 'web' ? ({ wordBreak: 'break-word', overflowWrap: 'anywhere' } as object) : null;
