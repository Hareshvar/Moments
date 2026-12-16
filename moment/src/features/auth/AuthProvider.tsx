import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { clearOutbox } from '@/features/messages/outbox';
import { clearSeen } from '@/features/messages/seen';
import { supabase } from '@/lib/supabase';

import { getMyProfile, type Profile } from './api';

/**
 * - `loading`: reading the stored session or the profile
 * - `signed-out`: no session
 * - `needs-username`: signed in, no profile yet (AUTH-11)
 * - `ready`: signed in with a profile
 * - `error`: signed in, but the profile couldn't be loaded (offline, server down)
 */
export type AuthStatus = 'loading' | 'signed-out' | 'needs-username' | 'ready' | 'error';

type AuthContextValue = {
  status: AuthStatus;
  session: Session | null;
  profile: Profile | null;
  /** Retries loading the profile after an error. */
  retry: () => void;
  /** Why the profile didn't load, when `status` is `error`. */
  error: unknown;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export const profileQueryKey = (userId: string | undefined) => ['profile', userId] as const;

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);

  useEffect(() => {
    // getSession refreshes an expired session from storage if it can (AUTH-13).
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionLoaded(true);
    });
    // Keep this callback synchronous: awaiting Supabase calls inside it can deadlock.
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      setSessionLoaded(true);
      if (event === 'SIGNED_OUT') {
        queryClient.clear();
        clearOutbox();
        clearSeen();
        // Photos stay private on a shared phone after signing out (AUTH-16).
        void Image.clearMemoryCache();
        void Image.clearDiskCache();
      }
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  const userId = session?.user.id;
  const profileQuery = useQuery({
    queryKey: profileQueryKey(userId),
    queryFn: () => getMyProfile(userId as string),
    enabled: !!userId,
    staleTime: Infinity,
    retry: 1,
  });

  const value = useMemo<AuthContextValue>(() => {
    let status: AuthStatus;
    if (!sessionLoaded) status = 'loading';
    else if (!session) status = 'signed-out';
    else if (profileQuery.isPending) status = 'loading';
    else if (profileQuery.isError) status = 'error';
    else status = profileQuery.data ? 'ready' : 'needs-username';

    return {
      status,
      session,
      profile: profileQuery.data ?? null,
      retry: () => void profileQuery.refetch(),
      error: profileQuery.error,
    };
  }, [sessionLoaded, session, profileQuery]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
