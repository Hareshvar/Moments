import { View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { colors } from '@/theme/tokens';
import { usePalette } from '@/theme/use-scheme';

/**
 * "scratch to reveal" over a covered photo, from `chat_riya` `#scratch-card`: gesture
 * icon in a circle, the line, and "private moment · 2m ago". `dark` for the always-dark
 * viewer; `auto` follows the phone, as the card in the chat does.
 */
export function ScratchHint({
  subtitle,
  scheme = 'dark',
}: {
  subtitle: string;
  scheme?: 'dark' | 'auto';
}) {
  const palette = usePalette();
  const dark = scheme === 'dark';
  const text = dark ? 'text-dark-on-surface' : 'text-light-on-surface dark:text-dark-on-surface';

  return (
    <View className="items-center p-xl" pointerEvents="none">
      <View
        className={[
          'mb-md h-12 w-12 items-center justify-center rounded-pill',
          dark
            ? 'bg-dark-surface-container'
            : 'bg-light-surface-container dark:bg-dark-surface-container',
        ].join(' ')}
      >
        <Icon name="gesture" size={24} color={dark ? colors.dark.onSurface : palette.onSurface} />
      </View>
      <Text variant="headline" tone="none" className={`mb-xs text-center ${text}`}>
        scratch to reveal
      </Text>
      <Text variant="footnote" tone="none" className={`text-center ${text}`}>
        {subtitle}
      </Text>
    </View>
  );
}
