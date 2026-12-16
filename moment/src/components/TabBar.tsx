import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass, Icon, PressableScale, Text, type IconName } from '@/components/ui';
import { brandGradient, colors } from '@/theme/tokens';
import { usePalette } from '@/theme/use-scheme';

/** Bar height plus its bottom gap, without the safe area. */
const TAB_BAR_SPACE = 96;

/** Bottom padding a tab screen needs so its last item clears the floating bar. */
export function useTabBarClearance(): number {
  return useSafeAreaInsets().bottom + TAB_BAR_SPACE;
}

const TABS: Record<string, { label: string; icon: IconName; activeIcon: IconName }> = {
  chats: { label: 'Chats', icon: 'chat-bubble-outline', activeIcon: 'chat-bubble' },
  settings: { label: 'Profile', icon: 'person-outline', activeIcon: 'person' },
};

/**
 * Floating glass tab bar from Stitch `chats_list`: Chats, a raised 56 pt gradient
 * camera circle in the centre, and Profile.
 */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const palette = usePalette();

  const tab = (routeName: string) => {
    const index = state.routes.findIndex((r) => r.name === routeName);
    const route = state.routes[index];
    const info = TABS[routeName];
    if (!route || !info) return null;
    const focused = state.index === index;
    const color = focused ? palette.primary : palette.onSurfaceMuted;

    const onPress = () => {
      const event = emitter.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });
      if (!focused && !event.defaultPrevented) navigateToTab(route.key);
    };

    return (
      <Pressable
        key={route.key}
        onPress={onPress}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={info.label}
        className="min-h-[44px] min-w-[64px] items-center justify-center gap-xs"
      >
        <Icon name={focused ? info.activeIcon : info.icon} size={24} color={color} />
        {/* The bar has to fit at every text size (A11Y-01). */}
        <Text variant="label-sm" tone={focused ? 'primary' : 'muted'} maxFontSizeMultiplier={1.2}>
          {info.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      pointerEvents="box-none"
      className="absolute bottom-0 left-0 right-0 px-page-margin pt-sm"
      style={{ paddingBottom: insets.bottom + 12 }}
    >
      <View accessibilityRole="tablist" className="rounded-card shadow-sm">
        {/* Glass sits behind the row, so it doesn't clip the raised camera circle. */}
        <Glass className="absolute inset-0 rounded-card" />
        <View className="flex-row items-center justify-around px-xl py-sm">
          {tab('chats')}

          <PressableScale
            scaleTo={0.95}
            onPress={() => router.push('/camera')}
            accessibilityRole="button"
            accessibilityLabel="Open camera"
            className="-my-3 rounded-full shadow-md"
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
              <Icon name="photo-camera" size={28} color={colors.light.onAccent} />
            </LinearGradient>
          </PressableScale>

          {tab('settings')}
        </View>
      </View>
    </View>
  );
}
