import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Screen, StateView, Text } from '@/components/ui';
import { signOut } from '@/features/auth/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { devKitEnabled } from '@/lib/flags';

/**
 * Phase 1 stand-in for the chats list, so sign-in has somewhere to land.
 * Phase 2 builds the real `chats_list` screen; sign out moves to Settings in Phase 4.
 */
export default function Chats() {
  const { profile } = useAuth();

  return (
    <Screen className="pt-md">
      <Text variant="large-title" accessibilityRole="header">
        Chats
      </Text>
      <Text tone="muted" className="pt-xs">
        signed in as @{profile?.username}
      </Text>

      <StateView
        kind="empty"
        title="no chats yet"
        message="find your person"
        icon="favorite-border"
      />

      <View className="gap-sm pb-2xl">
        {devKitEnabled ? (
          <Button variant="text" label="Open UI kit" onPress={() => router.push('/dev/kit')} />
        ) : null}
        <Button variant="text" label="Sign out" onPress={() => signOut().catch(() => {})} />
      </View>
    </Screen>
  );
}
