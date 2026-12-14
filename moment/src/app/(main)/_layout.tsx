import { Stack } from 'expo-router';

import { useAuth } from '@/features/auth/AuthProvider';
import { useConnectionsRealtime } from '@/features/connections/realtime';
import { colors } from '@/theme/tokens';
import { useScheme } from '@/theme/use-scheme';

/**
 * Signed-in area. The tabs (Chats, Profile) sit in `(tabs)`; search, requests and
 * chats are pushed on top of them, without the tab bar.
 */
export default function MainLayout() {
  const scheme = useScheme();
  const { session } = useAuth();
  useConnectionsRealtime(session?.user.id);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors[scheme].background },
      }}
    />
  );
}
