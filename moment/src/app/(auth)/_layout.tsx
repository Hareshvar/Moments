import { Stack } from 'expo-router';

import { colors } from '@/theme/tokens';
import { useScheme } from '@/theme/use-scheme';

export default function AuthLayout() {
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
