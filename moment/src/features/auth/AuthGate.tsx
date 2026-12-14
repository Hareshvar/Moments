import { useGlobalSearchParams, usePathname, useRouter, useSegments, type Href } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { Button, Screen, StateView } from '@/components/ui';

import { signOut } from './api';
import { useAuth } from './AuthProvider';
import { rememberPath, takePendingPath } from './pending-path';

function currentPath(
  pathname: string,
  params: Record<string, string | string[] | undefined>,
): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    for (const v of Array.isArray(value) ? value : [value]) query.append(key, v);
  }
  const search = query.toString();
  return search ? `${pathname}?${search}` : pathname;
}

/**
 * Sends each person to the right place (Implementation 1.4):
 *
 * | State | Goes to |
 * | --- | --- |
 * | No session | `/welcome` |
 * | Session, no profile | `/username` |
 * | Session and profile | `/chats`, or the page they were opening (AUTH-14) |
 */
export function useAuthGate(): void {
  const { status } = useAuth();
  const segments = useSegments() as string[];
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const router = useRouter();

  useEffect(() => {
    if (status === 'loading' || status === 'error') return;

    const [group, screen] = segments;
    if (group === 'dev') return; // UI kit gallery: open in any state.

    const inAuth = group === '(auth)';
    const onUsername = inAuth && screen === 'username';
    const path = currentPath(pathname, params);

    if (status === 'signed-out') {
      if (!inAuth || onUsername) {
        rememberPath(path);
        router.replace('/welcome');
      }
    } else if (status === 'needs-username') {
      if (!onUsername) {
        rememberPath(path);
        router.replace('/username');
      }
    } else if (inAuth || segments.length === 0) {
      router.replace((takePendingPath() ?? '/chats') as Href);
    }
  }, [status, segments, pathname, params, router]);
}

/** Shown over everything when you're signed in but your profile can't be loaded. */
export function AuthErrorOverlay() {
  const { status, retry } = useAuth();
  if (status !== 'error') return null;
  return (
    <View className="absolute inset-0">
      <Screen>
        <StateView
          kind="offline"
          title="can't reach Moment"
          message="check your connection, then try again"
          action={{ label: 'Try again', onPress: retry }}
        />
        <View className="pb-2xl">
          <Button variant="text" label="Sign out" onPress={() => signOut().catch(() => {})} />
        </View>
      </Screen>
    </View>
  );
}
