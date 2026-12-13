import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Icon, Screen, Text } from '@/components/ui';
import { devKitEnabled } from '@/lib/flags';
import { brandGradient, colors } from '@/theme/tokens';

/**
 * Phase 0 placeholder. Phase 1 replaces this with the auth gate
 * (welcome → email → code → username → chats).
 */
export default function Home() {
  return (
    <Screen>
      <View className="flex-1 items-center justify-center gap-lg">
        <LinearGradient
          colors={brandGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          className="h-16 w-16 items-center justify-center rounded-card shadow-md"
        >
          <Icon name="photo-camera" size={26} color={colors.light.onAccent} />
        </LinearGradient>
        <View className="items-center gap-sm">
          <Text variant="display-brand" accessibilityRole="header">
            Moment
          </Text>
          <Text tone="muted" className="max-w-[280px] text-center">
            share the moment you&apos;re in, with the people you love
          </Text>
        </View>
      </View>
      {devKitEnabled ? (
        <View className="pb-2xl">
          <Button label="Open UI kit" fullWidth onPress={() => router.push('/dev/kit')} />
        </View>
      ) : null}
    </Screen>
  );
}
