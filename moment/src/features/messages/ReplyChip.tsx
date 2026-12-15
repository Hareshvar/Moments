import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';

import { Glass, Icon, Text } from '@/components/ui';
import { useSignedUrl } from '@/features/photos/signed-urls';
import { colors } from '@/theme/tokens';
import { usePalette } from '@/theme/use-scheme';

import { useMessage } from './api';

type Props = {
  /** The photo this one answers. */
  replyTo: string;
  myId: string;
  /** Your privacy mode for the chat: a covered original stays blurred here too (REP-06). */
  privacy: boolean;
  /** Line it up with the reply: right for yours, left for theirs. */
  align?: 'start' | 'end' | 'center';
  /** The viewer and camera are always dark. */
  scheme?: 'dark' | 'auto';
  /** Scroll to, or show, the original. */
  onPress?: () => void;
};

/**
 * "Replying to" with a small thumbnail of the original photo (Architecture 7.3, one at
 * a time). Shows "deleted" if the original was deleted (DEL-05).
 */
export function ReplyChip({
  replyTo,
  myId,
  privacy,
  align = 'start',
  scheme = 'auto',
  onPress,
}: Props) {
  const palette = usePalette();
  const original = useMessage(replyTo, myId);
  const message = original.data;
  const deleted = original.isFetched && (!message || !!message.deletedAt);
  const covered =
    !!message && privacy && message.senderId !== myId && !message.seenByMe && !deleted;
  const { url } = useSignedUrl(
    deleted || !message ? null : covered ? message.blurPath : message.thumbPath,
  );

  const dark = scheme === 'dark';
  const muted = dark ? colors.dark.onSurfaceMuted : palette.onSurfaceMuted;
  const alignClass =
    align === 'end' ? 'self-end' : align === 'center' ? 'self-center' : 'self-start';

  const label = deleted ? 'Replying to a deleted moment' : 'Replying to a moment. Show it';

  return (
    <Pressable
      onPress={deleted ? undefined : onPress}
      disabled={deleted || !onPress}
      accessibilityRole={onPress && !deleted ? 'button' : 'text'}
      accessibilityLabel={label}
      hitSlop={8}
      className={`${alignClass} rounded-pill`}
    >
      <Glass
        scheme={dark ? 'dark' : undefined}
        intensity={30}
        className="flex-row items-center gap-sm rounded-pill py-xs pl-xs pr-md"
      >
        <View
          className={[
            'h-7 w-7 items-center justify-center overflow-hidden rounded-sm',
            dark
              ? 'bg-dark-surface-container'
              : 'bg-light-surface-container dark:bg-dark-surface-container',
          ].join(' ')}
        >
          {deleted ? (
            <Icon name="hide-image" size={16} color={muted} />
          ) : url ? (
            <Image
              source={{ uri: url }}
              contentFit="cover"
              accessible={false}
              style={{ width: 28, height: 28 }}
            />
          ) : null}
        </View>
        <Text
          variant="label-sm"
          tone="none"
          className={
            dark
              ? 'text-dark-on-surface-muted'
              : 'text-light-on-surface-muted dark:text-dark-on-surface-muted'
          }
        >
          {deleted ? 'Replying to · deleted' : 'Replying to'}
        </Text>
      </Glass>
    </Pressable>
  );
}
