/**
 * Copied from the `tailwind-config` block in the Stitch exports
 * (`code.html` in each `stitch_moment_ios_app_design` folder), so Stitch class names such as
 * `bg-light-background dark:bg-dark-background` and `rounded-photo` carry over.
 * Same values as `src/theme/tokens.ts`; keep the two in step.
 *
 * Two changes from Stitch, both for React Native:
 * - `darkMode` is 'class', but nothing sets it by hand: phones follow the system
 *   setting, and on web `src/theme/use-web-color-scheme.ts` sets the class from it.
 * - On iOS and Android a font weight is its own family, so each `font-*` class
 *   points at the loaded weight that Stitch uses it with, and the `fontWeight`
 *   is left out of `fontSize`. Use the `Text` component, or a `font-jakarta-*`
 *   / `font-nunito-*` class, to pick another weight.
 */

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'brand-coral': '#FF6B6B',
        'brand-peach': '#FFB38A',
        'light-background': '#FAF8F6',
        'light-on-background': '#111114',
        'light-surface': '#FFFFFF',
        'light-surface-container': '#F2EFEA',
        'light-on-surface': '#111114',
        'light-on-surface-muted': '#6E6E73',
        'light-primary': '#D63B41',
        'light-on-primary': '#FFFFFF',
        'light-accent': '#B79CFF',
        'light-on-accent': '#111114',
        'light-success': '#34C759',
        'light-on-success': '#111114',
        'light-error': '#FF3B30',
        'light-on-error': '#111114',
        'dark-background': '#0B0B0F',
        'dark-on-background': '#F5F5F7',
        'dark-surface': '#1C1C22',
        'dark-surface-container': '#26262E',
        'dark-on-surface': '#F5F5F7',
        'dark-on-surface-muted': '#A1A1A6',
        'dark-primary': '#FF6B6B',
        'dark-on-primary': '#111114',
        'dark-accent': '#C7B3FF',
        'dark-on-accent': '#111114',
        'dark-success': '#30D158',
        'dark-on-success': '#111114',
        'dark-error': '#FF453A',
        'dark-on-error': '#111114',
      },
      borderRadius: {
        sm: '8px',
        md: '12px',
        photo: '20px',
        card: '24px',
        pill: '9999px',
        full: '9999px',
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '12px',
        lg: '16px',
        xl: '24px',
        '2xl': '32px',
        'page-margin': '16px',
        'page-margin-wide': '24px',
      },
      fontFamily: {
        display: ['Nunito_800ExtraBold'],
        title: ['PlusJakartaSans_700Bold'],
        headline: ['PlusJakartaSans_600SemiBold'],
        body: ['PlusJakartaSans_400Regular'],
        footnote: ['PlusJakartaSans_400Regular'],
        caption: ['Nunito_700Bold'],
        label: ['PlusJakartaSans_600SemiBold'],
        'jakarta-400': ['PlusJakartaSans_400Regular'],
        'jakarta-500': ['PlusJakartaSans_500Medium'],
        'jakarta-600': ['PlusJakartaSans_600SemiBold'],
        'jakarta-700': ['PlusJakartaSans_700Bold'],
        'nunito-600': ['Nunito_600SemiBold'],
        'nunito-700': ['Nunito_700Bold'],
        'nunito-800': ['Nunito_800ExtraBold'],
      },
      fontSize: {
        'display-brand': ['32px', { lineHeight: '38px', letterSpacing: '-0.5px' }],
        'large-title': ['34px', { lineHeight: '41px', letterSpacing: '-0.4px' }],
        'large-title-mobile': ['30px', { lineHeight: '36px', letterSpacing: '-0.3px' }],
        'title-2': ['22px', { lineHeight: '28px', letterSpacing: '-0.2px' }],
        headline: ['17px', { lineHeight: '22px', letterSpacing: '-0.1px' }],
        body: ['17px', { lineHeight: '24px', letterSpacing: '0px' }],
        footnote: ['13px', { lineHeight: '18px', letterSpacing: '0px' }],
        'caption-photo': ['20px', { lineHeight: '26px', letterSpacing: '0px' }],
        'label-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.1px' }],
      },
      transitionDuration: {
        'tap-feedback': '150ms',
        'photo-arrive': '320ms',
        'sheet-enter': '380ms',
      },
      transitionDelay: {
        'tap-feedback': '0ms',
        'photo-arrive': '0ms',
        'sheet-enter': '0ms',
      },
      transitionTimingFunction: {
        'tap-feedback': 'ease-out',
        'photo-arrive': 'cubic-bezier(0.22, 1, 0.36, 1)',
        'sheet-enter': 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
