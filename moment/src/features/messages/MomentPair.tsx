import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, View, useWindowDimensions } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { useSignedUrl } from '@/features/photos/signed-urls';
import { agoTime } from '@/lib/time';
import { maxContentWidth, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-scheme';

import type { Message } from './api';
import { localImageFor } from './outbox';
import { PhotoImage } from './PhotoCard';

const scrim = ['rgba(11,11,15,0)', 'rgba(11,11,15,0.8)', 'rgba(11,11,15,0.95)'] as const;

type Props = {
  original: Message;
  reply: Message;
  myId: string;
  /** Your privacy mode for the chat. Each side is covered on its own (PAIR-03). */
  isCovered: (m: Message) => boolean;
  nameOf: (senderId: string) => string;
  onOpen: (messageId: string) => void;
  onLongPress: (m: Message) => void;
};

/**
 * A reply next to the photo it answers, as one moment (`chat_riya` "moment pair",
 * Implementation 7b): two 3:4 cards side by side, about 92% of the column wide.
 */
export function MomentPair({
  original,
  reply,
  myId,
  isCovered,
  nameOf,
  onOpen,
  onLongPress,
}: Props) {
  const { width } = useWindowDimensions();
  const column = Math.min(width, maxContentWidth) - spacing.pageMargin * 2;
  const pairWidth = Math.round(column * 0.92);
  const cardWidth = Math.floor((pairWidth - spacing.sm) / 2);
  const cardHeight = Math.round((cardWidth * 4) / 3);
  const replyIsMine = reply.senderId === myId;

  return (
    <View
      accessibilityLabel="Moment pair"
      className={['gap-xs', replyIsMine ? 'items-end self-end' : 'self-start'].join(' ')}
    >
      <View className="flex-row gap-sm">
        {[original, reply].map((m) => (
          <PairCard
            key={m.id}
            message={m}
            width={cardWidth}
            height={cardHeight}
            covered={isCovered(m)}
            mine={m.senderId === myId}
            from={nameOf(m.senderId)}
            onPress={() => onOpen(m.id)}
            onLongPress={m.senderId === myId ? () => onLongPress(m) : undefined}
          />
        ))}
      </View>
      <Text variant="label-sm" tone="muted" className="px-xs">
        moment pair
      </Text>
    </View>
  );
}

function PairCard({
  message,
  width,
  height,
  covered,
  mine,
  from,
  onPress,
  onLongPress,
}: {
  message: Message;
  width: number;
  height: number;
  covered: boolean;
  mine: boolean;
  from: string;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  const palette = usePalette();
  const time = agoTime(message.createdAt);
  // A covered side only ever loads its blurred image (PRIV-01).
  const blur = useSignedUrl(covered ? message.blurPath : null);
  const who = mine ? 'your photo' : `photo from ${from}`;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      accessibilityRole="imagebutton"
      accessibilityLabel={
        covered
          ? `Scratch to reveal private moment from ${from}`
          : [who, message.body, time].filter(Boolean).join(', ')
      }
      className="overflow-hidden rounded-photo bg-light-surface-container shadow-sm dark:bg-dark-surface-container"
      style={{ width, height }}
    >
      {covered ? (
        <>
          {blur.url ? (
            <Image
              source={{ uri: blur.url }}
              contentFit="cover"
              accessible={false}
              style={{ position: 'absolute', width, height }}
            />
          ) : null}
          <View className="absolute inset-0 items-center justify-center gap-xs bg-light-surface/80 p-md dark:bg-dark-surface/80">
            <View className="h-9 w-9 items-center justify-center rounded-pill bg-light-surface-container dark:bg-dark-surface-container">
              <Icon name="gesture" size={18} color={palette.onSurface} />
            </View>
            <Text variant="label-sm" className="text-center">
              scratch to reveal
            </Text>
          </View>
        </>
      ) : (
        <>
          <PhotoImage path={message.photoPath} localUri={mine ? localImageFor(message.id) : null} />
          <LinearGradient
            colors={scrim}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              padding: spacing.md,
              paddingTop: 28,
            }}
          >
            {message.body ? (
              <Text variant="footnote" tone="on-photo" numberOfLines={2}>
                {message.body}
              </Text>
            ) : null}
            <Text variant="label-sm" tone="on-photo" tabular>
              {time}
            </Text>
          </LinearGradient>
        </>
      )}
    </Pressable>
  );
}
