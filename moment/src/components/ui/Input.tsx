import { useState, type ComponentRef, type Ref } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { typography, resolveFontFamily } from '@/theme/tokens';
import { usePalette } from '@/theme/use-scheme';

import { Glass } from './Glass';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type InputProps = TextInputProps & {
  /** Read by VoiceOver; Stitch keeps it as a visually hidden label ("Email address", "Message"). */
  label: string;
  /** Leading icon: `input-field-icon`. Without it: `input-field-text`. */
  icon?: IconName;
  /** Leading text, e.g. "@" on the username screen. */
  prefix?: string;
  /** 52 pt (sign-in) or 44 pt (chat bar). */
  size?: 'lg' | 'md';
  className?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

/** Pill-shaped glass text field. Coral ring while focused. */
export function Input({
  label,
  icon,
  prefix,
  size = 'md',
  className,
  onFocus,
  onBlur,
  style,
  ref,
  ...rest
}: InputProps) {
  const palette = usePalette();
  const [focused, setFocused] = useState(false);
  const body = typography.body;

  return (
    <Glass
      className={[
        'flex-row items-center rounded-pill border-2 shadow-sm',
        focused ? 'border-light-primary dark:border-dark-primary' : 'border-transparent',
        size === 'lg' ? 'min-h-[52px]' : 'min-h-[44px]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {icon ? (
        <View className="pl-lg">
          <Icon name={icon} size={20} color={palette.onSurfaceMuted} />
        </View>
      ) : null}
      {prefix ? (
        <Text tone="muted" className={icon ? 'pl-sm' : 'pl-lg'}>
          {prefix}
        </Text>
      ) : null}
      <TextInput
        ref={ref}
        maxFontSizeMultiplier={1.8}
        accessibilityLabel={label}
        placeholderTextColor={palette.onSurfaceMuted}
        selectionColor={palette.primary}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        className={[
          'flex-1 py-sm pr-lg text-light-on-surface dark:text-dark-on-surface',
          icon || prefix ? 'pl-sm' : 'pl-lg',
        ].join(' ')}
        style={[
          {
            fontFamily: resolveFontFamily(body.family, body.fontWeight),
            fontSize: body.fontSize,
            minHeight: size === 'lg' ? 48 : 40,
          },
          // Hides the browser's focus outline; the coral ring replaces it.
          { outlineStyle: 'none' } as object,
          style,
        ]}
        {...rest}
      />
    </Glass>
  );
}
