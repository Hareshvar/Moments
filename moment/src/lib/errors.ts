/** True when a request failed because the phone couldn't reach Supabase at all. */
export function isNetworkError(error: unknown): boolean {
  // Supabase hands back plain `{ message }` objects as well as Error instances.
  if (!error || typeof error !== 'object' || !('message' in error)) return false;
  return /network request failed|failed to fetch|load failed|networkerror|fetch failed|network connection was lost|internet connection appears to be offline/i.test(
    String((error as { message: unknown }).message),
  );
}

/** The `raise exception '<code>'` text from a database function, if there is one. */
export function databaseErrorCode(error: unknown): string | null {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = String((error as { message: unknown }).message);
    return /^[a-z_]+$/.test(message) ? message : null;
  }
  return null;
}

/**
 * True when Supabase answered but couldn't serve the request: most often a free project
 * paused after a quiet week, which returns a server error page instead of data (NET-02).
 */
export function isServiceAsleep(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const e = error as { message?: unknown; status?: unknown; code?: unknown };
  const status = typeof e.status === 'number' ? e.status : Number(e.code);
  if (status >= 500 && status < 600) return true;
  const message = String(e.message ?? '');
  return /paused|project is not active|unexpected token|<html|json at position|bad gateway|service unavailable|gateway timeout/i.test(
    message,
  );
}

export type LoadErrorState = {
  kind: 'offline' | 'error';
  title?: string;
  message?: string;
  icon?: 'wifi-off' | 'bedtime' | 'error-outline';
};

/** What to show when a screen's data didn't load: offline, waking up, or something else. */
export function loadErrorState(error: unknown): LoadErrorState {
  if (isNetworkError(error)) {
    return {
      kind: 'offline',
      title: "can't reach Moment",
      message: 'check your connection, then try again',
    };
  }
  if (isServiceAsleep(error)) {
    return {
      kind: 'error',
      title: 'Moment is waking up',
      message: 'try again in a minute',
      icon: 'bedtime',
    };
  }
  return { kind: 'error' };
}
