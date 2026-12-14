import { Stack } from 'expo-router';

import { colors } from '@/theme/tokens';
import { useScheme } from '@/theme/use-scheme';

/** Phase 2 turns this into the floating glass tab bar from `chats_list`. */
export default function MainLayout() {
  const scheme = useScheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors[scheme].background },
      }}
    />
  );
}
