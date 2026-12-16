import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Glass, Icon, PressableScale, Text, type IconName } from '@/components/ui';
import { usePalette } from '@/theme/use-scheme';

/** An iOS grouped-list section: small caps title, glass card, footnote under it. */
export function Section({
  title,
  footer,
  footerTone = 'muted',
  children,
}: {
  title?: string;
  footer?: string;
  footerTone?: 'muted' | 'error' | 'success';
  children: ReactNode;
}) {
  return (
    <View className="gap-sm">
      {title ? (
        <Text variant="footnote" weight={600} tone="muted" className="px-lg uppercase">
          {title}
        </Text>
      ) : null}
      <View className="rounded-card shadow-sm">
        <Glass className="rounded-card">{children}</Glass>
      </View>
      {footer ? (
        <Text
          variant="footnote"
          tone={footerTone}
          className="px-lg"
          accessibilityLiveRegion={footerTone === 'muted' ? undefined : 'polite'}
        >
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

export function Divider() {
  return <View className="ml-lg h-px bg-light-surface-container dark:bg-dark-surface-container" />;
}

export function Row({
  label,
  tone = 'default',
  children,
}: {
  label: string;
  tone?: 'default' | 'error' | 'muted' | 'primary';
  children?: ReactNode;
}) {
  return (
    <View className="min-h-[52px] flex-row items-center justify-between gap-md px-lg py-sm">
      <Text tone={tone} className="flex-1">
        {label}
      </Text>
      {children}
    </View>
  );
}

/** A tappable row with a trailing icon (chevron by default). */
export function ActionRow({
  label,
  onPress,
  icon = 'chevron-right',
  tone = 'default',
  disabled,
  accessibilityLabel,
  trailing,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName | null;
  tone?: 'default' | 'error' | 'primary';
  disabled?: boolean;
  accessibilityLabel?: string;
  trailing?: ReactNode;
}) {
  const palette = usePalette();
  const iconColor =
    tone === 'error'
      ? palette.error
      : tone === 'primary'
        ? palette.primary
        : palette.onSurfaceMuted;
  return (
    <PressableScale
      scaleTo={0.99}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      className={disabled ? 'opacity-50' : undefined}
    >
      <Row label={label} tone={tone}>
        {trailing ?? (icon ? <Icon name={icon} size={20} color={iconColor} /> : null)}
      </Row>
    </PressableScale>
  );
}
