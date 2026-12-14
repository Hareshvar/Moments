import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui';
import { colors } from '@/theme/tokens';
import { useScheme } from '@/theme/use-scheme';

/**
 * Warm gradients stand in for photos. Stitch's sample photos are hosted by Google
 * and must not be linked (Architecture 10.3); replace these with your own pictures
 * in `assets/samples/` when you have them.
 */
const WARM_A = ['#8A5A44', '#E39B6B', '#F6C9A0'] as const;
const WARM_B = ['#5B4B8A', '#C98BB9', '#FFB38A'] as const;

function PhotoCard({
  gradient,
  style,
  className,
  children,
}: {
  gradient: readonly [string, string, ...string[]];
  style: ViewStyle;
  className: string;
  children?: ReactNode;
}) {
  return (
    <View
      className={`absolute overflow-hidden rounded-photo border-4 border-light-surface/80 dark:border-dark-surface/80 ${className}`}
      style={style}
    >
      <LinearGradient
        colors={gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ flex: 1 }}
      >
        {children}
      </LinearGradient>
    </View>
  );
}

/** The two tilted "polaroid" cards on the welcome screen. */
export function WelcomeCards() {
  return (
    <View
      className="relative h-72 w-64"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <PhotoCard
        gradient={WARM_A}
        className="left-0 top-4 h-56 w-44 shadow-md"
        style={{ transform: [{ rotate: '-6deg' }] }}
      />
      <PhotoCard
        gradient={WARM_B}
        className="bottom-2 right-0 h-56 w-44 shadow-lg"
        style={{ transform: [{ rotate: '5deg' }] }}
      >
        <View className="flex-1 justify-end">
          <LinearGradient
            colors={['transparent', 'rgba(11,11,15,0.55)', 'rgba(11,11,15,0.9)']}
            className="p-md"
          >
            <Text variant="label-sm" tone="on-photo">
              Riya · 2m
            </Text>
          </LinearGradient>
        </View>
      </PhotoCard>
    </View>
  );
}

/** Soft blurred collage behind the whole welcome screen, fading into the background. */
export function AmbientBackground() {
  const scheme = useScheme();
  const bg = colors[scheme].background;
  const opacity = scheme === 'dark' ? 0.35 : 0.45;

  return (
    <View
      pointerEvents="none"
      className="absolute inset-0 overflow-hidden"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <View
        className="absolute -left-10 -top-12 h-80 w-64 overflow-hidden rounded-card"
        style={{ opacity, transform: [{ rotate: '-8deg' }] }}
      >
        <LinearGradient
          colors={WARM_A}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ flex: 1 }}
        />
      </View>
      <View
        className="absolute -right-10 top-28 h-72 w-60 overflow-hidden rounded-card"
        style={{ opacity, transform: [{ rotate: '10deg' }] }}
      >
        <LinearGradient
          colors={WARM_B}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ flex: 1 }}
        />
      </View>
      <LinearGradient
        colors={[
          `${bg}${scheme === 'dark' ? '8C' : '80'}`,
          `${bg}${scheme === 'dark' ? 'CC' : 'BF'}`,
          bg,
        ]}
        locations={[0, 0.5, 1]}
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
      />
    </View>
  );
}
