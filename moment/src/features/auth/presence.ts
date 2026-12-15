import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

/** At most once a minute, so switching apps back and forth doesn't flood the server. */
const MIN_GAP_MS = 60_000;

/**
 * Keeps `profiles.last_active_at` fresh for the partner's "active 2m ago": when the app
 * opens and whenever it comes back to the front. Sending a message also counts (in the
 * database trigger).
 */
export function usePresence(userId: string | undefined): void {
  useEffect(() => {
    if (!userId) return;
    let last = 0;

    const touch = () => {
      const now = Date.now();
      if (now - last < MIN_GAP_MS) return;
      last = now;
      supabase.rpc('touch_last_active').then(
        ({ error }) => {
          if (error) last = 0;
        },
        () => {
          last = 0;
        },
      );
    };

    touch();

    if (Platform.OS === 'web') {
      if (typeof document === 'undefined') return;
      const onVisible = () => {
        if (document.visibilityState === 'visible') touch();
      };
      document.addEventListener('visibilitychange', onVisible);
      return () => document.removeEventListener('visibilitychange', onVisible);
    }

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') touch();
    });
    return () => sub.remove();
  }, [userId]);
}
