import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { ActivityIndicator, View, type PressableProps } from 'react-native';

import { brandGradient, colors } from '@/theme/tokens';
import { usePalette } from '@/theme/use-scheme';

import { Glass } from './Glass';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

/**
 * Stitch ids:
 * - `primary`: `button-primary` (gradient pill, optional trailing icon = `button-with-icon`)
 * - `icon`: `button-icon` (44 pt glass circle)
 * - `icon-gradient`: `button-icon-gradient` (44 pt gradient circle, e.g. "Send a moment")
 * - `text`: plain text action, e.g. "Decline" or "Resend code"
 */
export type ButtonVariant = 'primary' | 'icon' | 'icon-gradient' | 'text';

type BaseProps = Omit<PressableProps, 'children' | 'style'> & {
  variant?: ButtonVariant;
  loading?: boolean;
  className?: string;
};

type LabelledProps = BaseProps & {
  variant?: 'primary' | 'text';
  label: string;
  /** Trailing icon, e.g. `arrow-upward` on "Send". */
  icon?: IconName;
  /** Stretch to the container's width, as on the sign-in screens. */
  fullWidth?: boolean;
  /** 52 pt (sign-in), 48 pt (camera "Send") or 36 pt (row actions such as "Add", tap area padded to 44). */
  size?: 'lg' | 'md' | 'sm';
};

type IconOnlyProps = BaseProps & {
  variant: 'icon' | 'icon-gradient';
  icon: IconName;
  /** Read by VoiceOver. Use the Stitch `aria-label` word for word. */
  accessibilityLabel: string;
  /** Diameter in points; never below 44. */
  diameter?: number;
  iconSize?: number;
};

export type ButtonProps = LabelledProps | IconOnlyProps;

const onAccent = colors.light.onAccent;

export function Button(props: ButtonProps) {
  const palette = usePalette();
  const { loading, disabled, className } = props;
  const isDisabled = disabled || loading;

  if (props.variant === 'icon' || props.variant === 'icon-gradient') {
    const { icon, diameter = 44, iconSize = 24, variant, accessibilityLabel, ...rest } = props;
    const size = Math.max(diameter, 44);
    const content = loading ? (
      <ActivityIndicator color={variant === 'icon' ? palette.onSurface : onAccent} />
    ) : (
      <Icon name={icon} size={iconSize} color={variant === 'icon' ? palette.onSurface : onAccent} />
    );
    const circle = { width: size, height: size, borderRadius: size / 2 };

    return (
      <PressableScale
        {...rest}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
        disabled={isDisabled}
        className={['shadow-sm', isDisabled ? 'opacity-50' : '', className ?? ''].join(' ')}
        style={circle}
      >
        {variant === 'icon' ? (
          <Glass className="items-center justify-center" style={circle}>
            {content}
          </Glass>
        ) : (
          <LinearGradient
            colors={brandGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[circle, { alignItems: 'center', justifyContent: 'center' }]}
          >
            {content}
          </LinearGradient>
        )}
      </PressableScale>
    );
  }

  const {
    label,
    icon,
    fullWidth,
    size = 'lg',
    variant = 'primary',
    ...rest
  } = props as LabelledProps;

  if (variant === 'text') {
    return (
      <PressableScale
        {...rest}
        accessibilityRole="button"
        accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
        disabled={isDisabled}
        className={[
          'min-h-[44px] items-center justify-center px-md',
          isDisabled ? 'opacity-50' : '',
          className ?? '',
        ].join(' ')}
      >
        {loading ? (
          <ActivityIndicator color={palette.primary} />
        ) : (
          <Text variant="headline" tone="primary">
            {label}
          </Text>
        )}
      </PressableScale>
    );
  }

  let inner: ReactNode = (
    <View className="flex-row items-center justify-center gap-xs">
      <Text
        variant={size === 'sm' ? 'footnote' : 'headline'}
        weight={size === 'sm' ? 700 : undefined}
        tone="on-accent"
      >
        {label}
      </Text>
      {icon ? <Icon name={icon} size={20} color={onAccent} /> : null}
    </View>
  );
  if (loading) inner = <ActivityIndicator size="small" color={onAccent} />;

  return (
    <PressableScale
      {...rest}
      accessibilityRole="button"
      accessibilityLabel={rest.accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      hitSlop={size === 'sm' ? 4 : undefined}
      wrapperStyle={fullWidth ? { alignSelf: 'stretch' } : { alignSelf: 'flex-start' }}
      className={[
        'overflow-hidden rounded-pill',
        size === 'md' ? 'shadow-md' : 'shadow-sm',
        isDisabled ? 'opacity-50' : '',
        className ?? '',
      ].join(' ')}
    >
      <LinearGradient
        colors={brandGradient}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        className={[
          'items-center justify-center',
          size === 'sm' ? 'min-h-[36px] px-lg py-xs' : 'px-xl py-md',
          size === 'lg' ? 'min-h-[52px]' : size === 'md' ? 'min-h-[48px]' : '',
        ].join(' ')}
      >
        {inner}
      </LinearGradient>
    </PressableScale>
  );
}
