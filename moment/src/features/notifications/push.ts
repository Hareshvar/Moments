import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

/**
 * Web push for the Home Screen web app (Architecture 9, Implementation 7a).
 *
 * - `unsupported`: Expo Go or a browser without push. Expo Go can't receive remote push.
 * - `not-configured`: no VAPID public key in this build.
 * - `needs-home-screen`: iPhone Safari only allows push from a web app on the Home
 *   Screen (NOTI-01).
 * - `denied`: turned off for Moment in iOS Settings (NOTI-02).
 * - `off`, `on`: this browser's state.
 */
export type PushState =
  'unsupported' | 'not-configured' | 'needs-home-screen' | 'denied' | 'off' | 'on';

const VAPID_PUBLIC_KEY = process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? '';

function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iP(hone|ad|od)/.test(navigator.userAgent) ||
    // iPadOS reports itself as a Mac.
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function pushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration('/');
  return (await reg?.pushManager.getSubscription()) ?? null;
}

async function save(sub: PushSubscription): Promise<void> {
  const json = sub.toJSON();
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!json.endpoint || !p256dh || !auth) throw new Error('subscription missing keys');
  const { error } = await supabase.rpc('save_push_subscription', {
    sub_endpoint: json.endpoint,
    sub_p256dh: p256dh,
    sub_auth: auth,
  });
  if (error) throw error;
}

export async function getPushState(): Promise<PushState> {
  if (Platform.OS !== 'web') return 'unsupported';
  if (!VAPID_PUBLIC_KEY) return 'not-configured';
  if (isIOS() && !isStandalone()) return 'needs-home-screen';
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'off';
  return (await currentSubscription()) ? 'on' : 'off';
}

/**
 * Asks for permission and subscribes this browser. Must run straight from a tap: iOS
 * only shows the permission prompt for a user gesture, so the prompt comes first.
 */
export async function turnOnPush(): Promise<PushState> {
  const permission = await Notification.requestPermission();
  if (permission === 'denied') return 'denied';
  if (permission !== 'granted') return 'off';

  const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(VAPID_PUBLIC_KEY),
    }));
  await save(sub);
  return 'on';
}

/** Stops notifications on this browser. */
export async function turnOffPush(): Promise<PushState> {
  const sub = await currentSubscription();
  if (sub) {
    await supabase.rpc('delete_push_subscription', { sub_endpoint: sub.endpoint });
    await sub.unsubscribe();
  }
  return 'off';
}

/**
 * Keeps this browser's subscription filed under whoever is signed in now, so a shared
 * browser never notifies the wrong person. Called when Settings opens.
 */
export async function resyncPush(): Promise<void> {
  if ((await getPushState()) !== 'on') return;
  const sub = await currentSubscription();
  if (sub) await save(sub);
}

/** On sign out: this browser stops getting this account's notifications. */
export async function forgetPushOnSignOut(): Promise<void> {
  if (Platform.OS !== 'web' || !pushSupported()) return;
  try {
    const sub = await currentSubscription();
    if (sub) {
      await supabase.rpc('delete_push_subscription', { sub_endpoint: sub.endpoint });
      await sub.unsubscribe();
    }
  } catch {
    // Signing out still goes ahead.
  }
}

/**
 * Asks the server to notify everyone else in the chat about a message you just sent.
 * Fire and forget: a missed notification never blocks or fails a send.
 */
export function notifyNewMessage(messageId: string): void {
  void supabase.functions.invoke('notify', { body: { messageId } }).catch(() => {});
}
