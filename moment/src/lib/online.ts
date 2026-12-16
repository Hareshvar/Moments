import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/**
 * Tells TanStack Query when the phone goes on- or offline. Offline, queries pause
 * instead of failing, and everything refetches the moment the connection returns
 * (NET-01, SEND-11). Browsers already report this themselves.
 */
if (Platform.OS !== 'web') {
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => {
      // `isInternetReachable` is null while unknown; only a definite "no" counts.
      setOnline(state.isConnected !== false && state.isInternetReachable !== false);
    }),
  );
}

/** True while the phone has a connection. */
export function useIsOnline(): boolean {
  return useSyncExternalStore(
    (onChange) => onlineManager.subscribe(onChange),
    () => onlineManager.isOnline(),
    () => true,
  );
}
