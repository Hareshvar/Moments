import { View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass, Icon, Text } from '@/components/ui';
import { useIsOnline } from '@/lib/online';
import { usePalette } from '@/theme/use-scheme';

/**
 * "you're offline" pill over every screen while there's no connection (NET-01). Saved
 * chats stay on screen underneath; anything that needs the network says so itself.
 */
export function OfflineBanner() {
  const online = useIsOnline();
  const insets = useSafeAreaInsets();
  const palette = usePalette();
  if (online) return null;

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(200)}
      pointerEvents="none"
      className="absolute left-0 right-0 items-center"
      style={{ top: insets.top + 4 }}
    >
      <View className="rounded-pill shadow-md" accessibilityLiveRegion="polite" accessible>
        <Glass
          fillClassName="bg-light-surface/95 dark:bg-dark-surface/95"
          className="flex-row items-center gap-xs rounded-pill px-md py-xs"
        >
          <Icon name="wifi-off" size={14} color={palette.onSurfaceMuted} />
          <Text variant="label-sm" tone="muted">
            you&apos;re offline · showing saved moments
          </Text>
        </Glass>
      </View>
    </Animated.View>
  );
}
