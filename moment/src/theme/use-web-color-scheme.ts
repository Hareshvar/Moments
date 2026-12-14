import { colorScheme } from 'nativewind';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useScheme } from './use-scheme';

/**
 * Web only: keeps NativeWind's `dark` class on <html> in step with the
 * system appearance, so `dark:` classes follow the phone or computer setting.
 *
 * Tailwind uses `darkMode: 'class'` because NativeWind's `media` mode throws in
 * the web dev server. On iOS and Android NativeWind follows the system by
 * itself, so this does nothing there.
 */
export function useWebColorScheme(): void {
  const scheme = useScheme();
  useEffect(() => {
    if (Platform.OS === 'web') colorScheme.set(scheme);
  }, [scheme]);
}
