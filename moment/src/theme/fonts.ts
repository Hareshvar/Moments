import { Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { useFonts } from 'expo-font';

import { fontFamily } from './tokens';

/** Loads Plus Jakarta Sans (400–700) and Nunito (600–800) under the names in `tokens.fontFamily`. */
export function useMomentFonts(): { loaded: boolean; error: Error | null } {
  const [loaded, error] = useFonts({
    [fontFamily.jakarta[400]]: PlusJakartaSans_400Regular,
    [fontFamily.jakarta[500]]: PlusJakartaSans_500Medium,
    [fontFamily.jakarta[600]]: PlusJakartaSans_600SemiBold,
    [fontFamily.jakarta[700]]: PlusJakartaSans_700Bold,
    [fontFamily.nunito[600]]: Nunito_600SemiBold,
    [fontFamily.nunito[700]]: Nunito_700Bold,
    [fontFamily.nunito[800]]: Nunito_800ExtraBold,
  });
  return { loaded, error };
}
