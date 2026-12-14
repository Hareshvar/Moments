import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Icon, Screen, Text } from '@/components/ui';
import { AmbientBackground, WelcomeCards } from '@/features/auth/WelcomeCollage';
import { brandGradient, colors } from '@/theme/tokens';

/** Stitch `welcome_sign_in` → `#step-welcome`. */
export default function Welcome() {
  return (
    <View className="flex-1 bg-light-background dark:bg-dark-background">
      <AmbientBackground />
      <Screen transparent className="justify-between pb-2xl pt-xl">
        <View className="flex-1 items-center justify-center py-lg">
          <WelcomeCards />
        </View>

        <View className="items-center gap-lg">
          <View className="items-center gap-sm">
            <LinearGradient
              colors={brandGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              className="mb-xs h-12 w-12 items-center justify-center rounded-card shadow-sm"
            >
              <Icon name="photo-camera" size={26} color={colors.light.onAccent} />
            </LinearGradient>
            <Text
              variant="display-brand"
              tone="none"
              accessibilityRole="header"
              className="text-light-on-background dark:text-dark-on-background"
            >
              Moment
            </Text>
            <Text tone="muted" className="max-w-[280px] text-center">
              share the moment you&apos;re in, with the people you love
            </Text>
          </View>

          <Button label="Get started" fullWidth onPress={() => router.push('/email')} />
        </View>
      </Screen>
    </View>
  );
}
