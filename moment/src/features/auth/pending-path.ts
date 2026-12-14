/**
 * Where someone was going when sign-in got in the way, e.g. `/view` from the
 * widget (Edge_Case AUTH-14). Kept in memory: the sign-in flow never reloads
 * the page, and a cold start from the widget re-opens the same address anyway.
 */
// Invite links too, so one opened while signed out still connects after sign-up (CONN-14).
const RESUMABLE = /^\/(view|camera|invite)(\/|$|\?)/;

let pending: string | null = null;

export function rememberPath(path: string): void {
  if (RESUMABLE.test(path)) pending = path;
}

/** Returns the remembered path once, then forgets it. */
export function takePendingPath(): string | null {
  const path = pending;
  pending = null;
  return path;
}
