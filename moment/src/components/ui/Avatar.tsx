import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import { brand } from '@/theme/tokens';

import { Text } from './Text';

export type AvatarProps = {
  /** Display name or username; used for the label and the initials fallback. */
  name: string;
  /** Image address. Without it the avatar shows initials. */
  uri?: string | null;
  /** Diameter in points: 52 in the chats list, 40 in the chat header. */
  size?: number;
  /** Adds a ring in the background colour, for stacked group avatars. */
  ring?: boolean;
};

function initials(name: string): string {
  const parts = name
    .replace(/^@/, '')
    .trim()
    .split(/[\s._]+/)
    .filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] ?? '?').slice(0, 2);
  return letters.toUpperCase();
}

/** Soft coral-to-peach wash behind initials (Edge_Case CHAT-11). */
const SOFT_GRADIENT = [`${brand.coral}40`, `${brand.peach}66`] as const;

/** `avatar-image`: round photo, falling back to initials on a soft gradient. */
export function Avatar({ name, uri, size = 52, ring }: AvatarProps) {
  const shape = { width: size, height: size, borderRadius: size / 2 };
  const ringClass = ring ? 'border-2 border-light-background dark:border-dark-background' : '';

  if (uri) {
    return (
      <Image
        source={{ uri }}
        accessibilityLabel={name}
        contentFit="cover"
        transition={200}
        className={ringClass}
        style={shape}
      />
    );
  }

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={name}
      className={[
        'overflow-hidden bg-light-surface-container dark:bg-dark-surface-container',
        ringClass,
      ].join(' ')}
      style={shape}
    >
      <LinearGradient
        colors={SOFT_GRADIENT}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
      >
        <Text
          variant={size >= 48 ? 'headline' : 'label-sm'}
          style={size < 32 ? { fontSize: Math.max(10, size * 0.4) } : undefined}
        >
          {initials(name)}
        </Text>
      </LinearGradient>
    </View>
  );
}
