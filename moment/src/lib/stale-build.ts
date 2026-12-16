import { Platform } from 'react-native';

/**
 * Web only. After a new Vercel deploy, a page that's already open can ask for a code
 * chunk from the old build that no longer exists. When that happens, reload once to get
 * the new version, instead of showing a broken screen (NET-09). A short guard stops a
 * reload loop if something else is wrong.
 */
const GUARD_KEY = 'moment-stale-build-reload';
const GUARD_MS = 30_000;
const CHUNK_ERROR =
  /loading chunk|chunkloaderror|failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module/i;

function reloadOnce(message: string): void {
  if (!CHUNK_ERROR.test(message)) return;
  try {
    const last = Number(window.sessionStorage.getItem(GUARD_KEY) ?? 0);
    if (Date.now() - last < GUARD_MS) return;
    window.sessionStorage.setItem(GUARD_KEY, String(Date.now()));
  } catch {
    // Storage blocked: still reload; the browser will stop a tight loop itself.
  }
  window.location.reload();
}

if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('error', (event) => reloadOnce(String(event.message ?? '')));
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason as { message?: unknown } | undefined;
    reloadOnce(String(reason?.message ?? reason ?? ''));
  });
}
