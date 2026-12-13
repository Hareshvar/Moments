import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Glass } from './Glass';
import { Text } from './Text';

export type GlassPillProps = {
  /** e.g. "Riya · 2m" or "sent ✓". */
  label?: string;
  /** Extra content before the label, such as an icon. */
  children?: ReactNode;
  /** Pills over photos follow the phone; pass `dark` on the always-dark camera. */
  scheme?: 'light' | 'dark';
  className?: string;
};

/** Small glass pill for text over photos: surface at 80% with blur, `label-sm` type. */
export function GlassPill({ label, children, scheme, className }: GlassPillProps) {
  const fill =
    scheme === 'dark'
      ? 'bg-dark-surface/80'
      : scheme === 'light'
        ? 'bg-light-surface/80'
        : 'bg-light-surface/80 dark:bg-dark-surface/80';

  return (
    <View className={['self-start', className].filter(Boolean).join(' ')}>
      <Glass
        intensity={30}
        scheme={scheme}
        fillClassName={fill}
        className="flex-row items-center gap-xs rounded-pill px-sm py-xs"
      >
        {children}
        {label ? (
          <Text
            variant="label-sm"
            tone="none"
            tabular
            className={
              scheme === 'dark'
                ? 'text-dark-on-surface'
                : scheme === 'light'
                  ? 'text-light-on-surface'
                  : 'text-light-on-surface dark:text-dark-on-surface'
            }
          >
            {label}
          </Text>
        ) : null}
      </Glass>
    </View>
  );
}
