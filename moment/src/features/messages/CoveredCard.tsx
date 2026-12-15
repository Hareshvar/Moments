import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';

import { ScratchHint } from '@/components/ScratchHint';
import { useSignedUrl } from '@/features/photos/signed-urls';

import { usePhotoCardWidth } from './PhotoCard';

type Props = {
  /** The `blur` image only: the clear photo never loads while covered (PRIV-01). */
  blurPath: string | null;
  /** "2m ago". */
  time: string;
  /** "Riya", for VoiceOver. */
  from: string;
  onPress: () => void;
};

/**
 * A photo from your partner you haven't revealed yet, with privacy on (Implementation
 * 4.6, `chat_riya` `#scratch-card`). Tapping opens it in the viewer to scratch.
 */
export function CoveredCard({ blurPath, time, from, onPress }: Props) {
  const width = usePhotoCardWidth();
  const height = Math.round((width * 5) / 4);
  const { url } = useSignedUrl(blurPath);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Scratch to reveal private moment from ${from}`}
      accessibilityHint="Opens the photo to reveal it"
      className="self-start overflow-hidden rounded-photo bg-light-surface-container shadow-sm dark:bg-dark-surface-container"
      style={{ width, height }}
    >
      {url ? (
        <Image
          source={{ uri: url }}
          contentFit="cover"
          accessible={false}
          style={{ position: 'absolute', width, height }}
        />
      ) : null}
      <View className="absolute inset-0 items-center justify-center bg-light-surface/80 dark:bg-dark-surface/80">
        <ScratchHint subtitle={`private moment · ${time}`} scheme="auto" />
      </View>
    </Pressable>
  );
}
