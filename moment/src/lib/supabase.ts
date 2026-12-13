import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupportedStorage } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

if (!url || !key) {
  throw new Error(
    'Supabase is not configured. Copy .env.example to .env and set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY, then restart Expo.',
  );
}

/** Browser storage on web, AsyncStorage on device (Architecture 4). */
const storage: SupportedStorage | undefined =
  Platform.OS === 'web'
    ? typeof window !== 'undefined'
      ? window.localStorage
      : undefined
    : AsyncStorage;

// TODO(Phase 2): pass the generated `Database` type from `src/types/database.ts`.
export const supabase = createClient(url, key, {
  auth: {
    storage,
    persistSession: true,
    autoRefreshToken: true,
    // Sign-in uses a 6-digit code, not a magic link, so there's nothing to read from the URL.
    detectSessionInUrl: false,
  },
});

// On device, refresh the session only while the app is in the foreground.
// The browser handles this itself on web.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
