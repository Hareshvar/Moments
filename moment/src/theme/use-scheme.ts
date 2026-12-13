import { useColorScheme } from 'react-native';

import { colors, type Palette, type Scheme } from './tokens';

/** The phone's light or dark setting, never null. Matches what NativeWind's `dark:` classes use. */
export function useScheme(): Scheme {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}

/** Token colours for the current scheme, for props that take a colour rather than a class. */
export function usePalette(): Palette {
  return colors[useScheme()];
}
