import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '@/theme/tokens';

const easing = Easing.bezier(...motion.photoArrive.bezier);

/**
 * The design system's "photo arrive": a soft fade and scale-in for something that
 * just arrived. With Reduce Motion, a plain fade. Without `animate`, it shows as is.
 */
export function Arrival({
  animate,
  children,
  style,
}: {
  animate: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const reduceMotion = useReducedMotion();
  const shown = useSharedValue(animate ? 0 : 1);

  useEffect(() => {
    if (animate) shown.set(withTiming(1, { duration: motion.photoArrive.duration, easing }));
    // Run once, when the item first mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const animated = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: shown.value }
      : { opacity: shown.value, transform: [{ scale: 0.96 + shown.value * 0.04 }] },
  );

  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}
