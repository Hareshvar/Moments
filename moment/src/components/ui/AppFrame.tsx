import type { ReactNode } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';

import { maxContentWidth } from '@/theme/tokens';

/**
 * On a wide web window, keeps the whole app in a centred phone-width column
 * (Implementation 6.4), so backgrounds and overlays stay inside it. On phones,
 * and on native, it renders the app as is.
 */
export function AppFrame({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  if (Platform.OS !== 'web' || width <= maxContentWidth) return <>{children}</>;

  return (
    <View className="flex-1 items-center bg-light-surface-container dark:bg-black">
      <View
        className="w-full flex-1 overflow-hidden bg-light-background shadow-xl dark:bg-dark-background"
        style={{ maxWidth: maxContentWidth }}
      >
        {children}
      </View>
    </View>
  );
}
