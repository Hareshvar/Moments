import '../../global.css';

import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '@/lib/query-focus';
import '@/lib/online';
import '@/lib/stale-build';

import { OfflineBanner } from '@/components/OfflineBanner';
import { AppFrame } from '@/components/ui';
import { AuthErrorOverlay, useAuthGate } from '@/features/auth/AuthGate';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { usePresence } from '@/features/auth/presence';
import { bindOutbox } from '@/features/messages/outbox';
import { bindSeen } from '@/features/messages/seen';
import { createQueryClient, persistOptions } from '@/lib/query-cache';
import { useMomentFonts } from '@/theme/fonts';
import { colors } from '@/theme/tokens';
import { useScheme } from '@/theme/use-scheme';
import { useWebColorScheme } from '@/theme/use-web-color-scheme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { loaded, error } = useMomentFonts();
  const [queryClient] = useState(() => {
    const client = createQueryClient();
    bindOutbox(client);
    bindSeen(client);
    return client;
  });

  // On a font error, carry on with system fonts rather than leaving the splash up.
  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {/* Restores saved chats first, so the app opens with them even offline (NET-01). */}
        <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
          <AuthProvider>
            <StatusBar style="auto" />
            <AppFrame>
              <RootNavigator />
            </AppFrame>
          </AuthProvider>
        </PersistQueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const scheme = useScheme();
  const { status, session } = useAuth();
  useAuthGate();
  usePresence(status === 'ready' ? session?.user.id : undefined);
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
      <OfflineBanner />
    </>
  );
}
