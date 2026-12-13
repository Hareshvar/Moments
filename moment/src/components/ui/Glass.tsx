import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { useScheme } from '@/theme/use-scheme';

export type GlassProps = {
  children?: ReactNode;
  /** Tailwind classes for shape and layout. Fill defaults to surface at 70%. */
  className?: string;
  /** Replace the default `surface/70` fill, e.g. `bg-light-surface/80 dark:bg-dark-surface/80`. */
  fillClassName?: string;
  /** Blur strength, 0–100. `backdrop-blur-xl` ≈ 50, `backdrop-blur-md` ≈ 30. */
  intensity?: number;
  /** Force a look regardless of the phone, e.g. `dark` over photos on the always-dark camera. */
  scheme?: 'light' | 'dark';
  style?: StyleProp<ViewStyle>;
};

const DEFAULT_FILL = 'bg-light-surface/70 dark:bg-dark-surface/70';

/**
 * Frosted glass: the Stitch `surface/70 + backdrop-blur-xl` material.
 * Used by cards, the tab bar, pills over photos and icon buttons.
 */
export function Glass({
  children,
  className,
  fillClassName,
  intensity = 50,
  scheme,
  style,
}: GlassProps) {
  const phoneScheme = useScheme();
  const tint = (scheme ?? phoneScheme) === 'dark' ? 'dark' : 'light';
  const fill =
    fillClassName ??
    (scheme === 'dark'
      ? 'bg-dark-surface/70'
      : scheme === 'light'
        ? 'bg-light-surface/70'
        : DEFAULT_FILL);

  return (
    <BlurView
      intensity={intensity}
      tint={tint}
      className={['overflow-hidden', fill, className].filter(Boolean).join(' ')}
      style={style}
    >
      {children}
    </BlurView>
  );
}
