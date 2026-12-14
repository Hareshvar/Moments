/** True when a request failed because the phone couldn't reach Supabase at all. */
export function isNetworkError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return /network request failed|failed to fetch|load failed|networkerror|fetch failed/i.test(
    error.message,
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
