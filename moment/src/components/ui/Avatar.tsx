import { Image } from 'expo-image';
import { View } from 'react-native';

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

/** `avatar-image`: round photo, falling back to initials on surface-container. */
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
        'items-center justify-center bg-light-surface-container dark:bg-dark-surface-container',
        ringClass,
      ].join(' ')}
      style={shape}
    >
      <Text
        variant={size >= 48 ? 'headline' : 'label-sm'}
        tone="muted"
        style={size < 32 ? { fontSize: Math.max(10, size * 0.4) } : undefined}
      >
        {initials(name)}
      </Text>
    </View>
  );
}
