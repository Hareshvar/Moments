import {
  Platform,
  Text as RNText,
  useWindowDimensions,
  type TextProps as RNTextProps,
} from 'react-native';

import {
  resolveFontFamily,
  typography,
  maxContentWidth,
  type FontWeight,
  type TypographyToken,
} from '@/theme/tokens';

/** The `data-design-text-token` values used in the Stitch screens. */
export type TextVariant = Exclude<TypographyToken, 'large-title-mobile'>;

/**
 * Colour roles. Each maps to the Stitch light/dark class pair.
 * `none` leaves colour to `className` (for example text over a photo).
 */
export type TextTone =
  | 'default'
  | 'muted'
  | 'primary'
  | 'accent'
  | 'success'
  | 'error'
  | 'on-accent'
  | 'on-photo'
  | 'none';

const toneClass: Record<TextTone, string> = {
  default: 'text-light-on-surface dark:text-dark-on-surface',
  muted: 'text-light-on-surface-muted dark:text-dark-on-surface-muted',
  primary: 'text-light-primary dark:text-dark-primary',
  accent: 'text-light-accent dark:text-dark-accent',
  success: 'text-light-success dark:text-dark-success',
  error: 'text-light-error dark:text-dark-error',
  'on-accent': 'text-light-on-accent',
  'on-photo': 'text-light-surface',
  none: '',
};

/**
 * How far each style may grow with the iPhone's text size setting (A11Y-01). Reading
 * text grows the most; titles and labels over photos grow less, so they still fit.
 */
const MAX_SCALE: Record<TextVariant, number> = {
  'display-brand': 1.3,
  'large-title': 1.4,
  'title-2': 1.5,
  headline: 1.8,
  body: 2,
  footnote: 2,
  'caption-photo': 1.5,
  'label-sm': 1.6,
};

/** Below Tailwind's `sm` breakpoint Stitch uses the smaller large title. */
const LARGE_TITLE_BREAKPOINT = 640;

export type TextProps = RNTextProps & {
  variant?: TextVariant;
  tone?: TextTone;
  /** Overrides the variant's weight, e.g. a bold `headline` for an unread chat name. */
  weight?: FontWeight;
  /** Digits of equal width, for times such as "2m" and "14m". */
  tabular?: boolean;
  className?: string;
};

/**
 * One text component for every Stitch type token. Size, line height, spacing and
 * font come from `tokens.typography`; colour comes from `tone` classes so it
 * follows light and dark.
 */
export function Text({
  variant = 'body',
  tone = 'default',
  weight,
  tabular,
  className,
  style,
  ...rest
}: TextProps) {
  const { width: windowWidth } = useWindowDimensions();
  // On web the app is framed at phone width (AppFrame), so size titles for that width.
  const width = Platform.OS === 'web' ? Math.min(windowWidth, maxContentWidth) : windowWidth;
  const token =
    variant === 'large-title' && width < LARGE_TITLE_BREAKPOINT
      ? typography['large-title-mobile']
      : typography[variant];

  return (
    <RNText
      maxFontSizeMultiplier={MAX_SCALE[variant]}
      className={[toneClass[tone], className].filter(Boolean).join(' ')}
      style={[
        {
          fontFamily: resolveFontFamily(token.family, weight ?? token.fontWeight),
          fontSize: token.fontSize,
          lineHeight: token.lineHeight,
          letterSpacing: token.letterSpacing,
        },
        tabular && { fontVariant: ['tabular-nums'] },
        style,
      ]}
      {...rest}
    />
  );
}
