import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { motion, pressedScale } from '@/theme/tokens';

export type PressableScaleProps = Omit<PressableProps, 'children' | 'style'> & {
  children: ReactNode;
  className?: string;
  /** Scale while held. Stitch buttons use 0.97; list cards use 0.98. */
  scaleTo?: number;
  /** Style for the outer animated wrapper, e.g. `{ alignSelf: 'stretch' }`. */
  wrapperStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
};

const easing = Easing.bezier(...motion.tapFeedback.bezier);

/**
 * Pressable that shrinks slightly while held (tap-feedback: 150 ms ease-out).
 * With Reduce Motion on, it dims instead of scaling.
 */
export function PressableScale({
  children,
  className,
  scaleTo = pressedScale,
  wrapperStyle,
  style,
  disabled,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const reduceMotion = useReducedMotion();
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: 1 - pressed.value * 0.25 }
      : { transform: [{ scale: 1 - pressed.value * (1 - scaleTo) }] },
  );

  const animateTo = (value: number) => {
    pressed.value = withTiming(value, { duration: motion.tapFeedback.duration, easing });
  };

  return (
    <Animated.View style={[animatedStyle, wrapperStyle]}>
      <Pressable
        className={className}
        style={style}
        disabled={disabled}
        onPressIn={(e) => {
          animateTo(1);
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          animateTo(0);
          onPressOut?.(e);
        }}
        {...rest}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
