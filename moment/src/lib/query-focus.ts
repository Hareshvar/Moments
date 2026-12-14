import { focusManager } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

/**
 * Refetch stale data when the app comes back to the foreground, so anything
 * Realtime missed while the phone slept shows up (Edge_Case SEND-10, SEND-11).
 * Browsers already tell TanStack Query about focus; on device, AppState does.
 */
if (Platform.OS !== 'web') {
  focusManager.setEventListener((handleFocus) => {
    const sub = AppState.addEventListener('change', (state) => handleFocus(state === 'active'));
    return () => sub.remove();
  });
}
