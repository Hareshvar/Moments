/**
 * Moment design tokens, copied from the Stitch export
 * (`stitch_moment_ios_app_design/moment_design_system.md`).
 *
 * `tailwind.config.js` holds the same values for classes. Use this file for
 * code that can't use classes: gradients, canvas, icon colours, the widget script.
 * Keep the two in step.
 */

export const brand = {
  coral: '#FF6B6B',
  peach: '#FFB38A',
} as const;

/** Coral → peach. Reserved for primary actions, the shutter ring and the camera tab. */
export const brandGradient = [brand.coral, brand.peach] as const;

export const colors = {
  light: {
    background: '#FAF8F6',
    onBackground: '#111114',
    surface: '#FFFFFF',
    surfaceContainer: '#F2EFEA',
    onSurface: '#111114',
    onSurfaceMuted: '#6E6E73',
    primary: '#D63B41',
    onPrimary: '#FFFFFF',
    accent: '#B79CFF',
    onAccent: '#111114',
    success: '#34C759',
    onSuccess: '#111114',
    error: '#FF3B30',
    onError: '#111114',
  },
  dark: {
    background: '#0B0B0F',
    onBackground: '#F5F5F7',
    surface: '#1C1C22',
    surfaceContainer: '#26262E',
    onSurface: '#F5F5F7',
    onSurfaceMuted: '#A1A1A6',
    primary: '#FF6B6B',
    onPrimary: '#111114',
    accent: '#C7B3FF',
    onAccent: '#111114',
    success: '#30D158',
    onSuccess: '#111114',
    error: '#FF453A',
    onError: '#111114',
  },
} as const;

export type Scheme = keyof typeof colors;
export type Palette = (typeof colors)[Scheme];

export const radius = {
  sm: 8,
  md: 12,
  photo: 20,
  card: 24,
  pill: 9999,
  full: 9999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  pageMargin: 16,
  pageMarginWide: 24,
} as const;

/** Phone layouts stop growing at this width (iPhone Pro Max). */
export const maxContentWidth = 440;

/** Smallest tap target, in points. */
export const minTapTarget = 44;

/**
 * Font family names as registered by `useFonts` in `src/theme/fonts.ts`.
 * React Native picks a weight by family name, not by `fontWeight`, so every
 * weight is its own family.
 */
export const fontFamily = {
  jakarta: {
    400: 'PlusJakartaSans_400Regular',
    500: 'PlusJakartaSans_500Medium',
    600: 'PlusJakartaSans_600SemiBold',
    700: 'PlusJakartaSans_700Bold',
  },
  nunito: {
    600: 'Nunito_600SemiBold',
    700: 'Nunito_700Bold',
    800: 'Nunito_800ExtraBold',
  },
} as const;

export type FontWeight = 400 | 500 | 600 | 700 | 800;

type TypeStyle = {
  family: 'jakarta' | 'nunito';
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  fontWeight: FontWeight;
};

export const typography = {
  'display-brand': {
    family: 'nunito',
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.5,
    fontWeight: 800,
  },
  'large-title': {
    family: 'jakarta',
    fontSize: 34,
    lineHeight: 41,
    letterSpacing: -0.4,
    fontWeight: 700,
  },
  'large-title-mobile': {
    family: 'jakarta',
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.3,
    fontWeight: 700,
  },
  'title-2': {
    family: 'jakarta',
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.2,
    fontWeight: 600,
  },
  headline: {
    family: 'jakarta',
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.1,
    fontWeight: 600,
  },
  body: { family: 'jakarta', fontSize: 17, lineHeight: 24, letterSpacing: 0, fontWeight: 400 },
  footnote: { family: 'jakarta', fontSize: 13, lineHeight: 18, letterSpacing: 0, fontWeight: 400 },
  'caption-photo': {
    family: 'nunito',
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: 0,
    fontWeight: 700,
  },
  'label-sm': {
    family: 'jakarta',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.1,
    fontWeight: 600,
  },
} as const satisfies Record<string, TypeStyle>;

export type TypographyToken = keyof typeof typography;

/** Returns the loaded family for a family and weight, falling back to the nearest loaded weight. */
export function resolveFontFamily(family: 'jakarta' | 'nunito', weight: FontWeight): string {
  if (family === 'nunito') {
    if (weight >= 800) return fontFamily.nunito[800];
    if (weight >= 700) return fontFamily.nunito[700];
    return fontFamily.nunito[600];
  }
  if (weight >= 700) return fontFamily.jakarta[700];
  if (weight >= 600) return fontFamily.jakarta[600];
  if (weight >= 500) return fontFamily.jakarta[500];
  return fontFamily.jakarta[400];
}

/** Motion timings in milliseconds, with cubic-bezier control points for Reanimated's `Easing.bezier`. */
export const motion = {
  tapFeedback: { duration: 150, bezier: [0, 0, 0.58, 1] as const }, // ease-out
  photoArrive: { duration: 320, bezier: [0.22, 1, 0.36, 1] as const },
  sheetEnter: { duration: 380, bezier: [0.22, 1, 0.36, 1] as const },
} as const;

/** Scale applied while a button is held down. */
export const pressedScale = 0.97;
