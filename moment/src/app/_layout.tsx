import '../../global.css';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '@/lib/query-focus';

import { AppFrame } from '@/components/ui';
import { AuthErrorOverlay, useAuthGate } from '@/features/auth/AuthGate';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { useMomentFonts } from '@/theme/fonts';
import { colors } from '@/theme/tokens';
import { useScheme } from '@/theme/use-scheme';
import { useWebColorScheme } from '@/theme/use-web-color-scheme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { loaded, error } = useMomentFonts();
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30_000 } } }),
  );

  // On a font error, carry on with system fonts rather than leaving the splash up.
  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <StatusBar style="auto" />
            <AppFrame>
              <RootNavigator />
            </AppFrame>
          </AuthProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const scheme = useScheme();
  const { status } = useAuth();
  useAuthGate();
  useWebColorScheme();

  // Keep the splash up until fonts and the stored session are both ready.
  useEffect(() => {
    if (status !== 'loading') SplashScreen.hideAsync();
  }, [status]);

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors[scheme].background },
        }}
      />
      <AuthErrorOverlay />
    </>
  );
}
