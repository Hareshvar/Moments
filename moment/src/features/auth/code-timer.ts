/**
 * When the last code was sent to each email, so the code screen can time the
 * resend wait (AUTH-04) and tell an expired code from a wrong one (AUTH-06).
 */
const sentAt = new Map<string, number>();

/** Supabase's minimum gap between codes, and the wait before "Resend code" unlocks. */
export const RESEND_WAIT_MS = 60_000;
/** After this long without a code, suggest checking spam. */
export const SPAM_HINT_MS = 30_000;
/** Supabase's default email code lifetime (Auth → Providers → Email → OTP expiry). */
export const CODE_LIFETIME_MS = 60 * 60 * 1000;

export function markCodeSent(email: string): void {
  sentAt.set(email, Date.now());
}

export function codeSentAt(email: string): number | undefined {
  return sentAt.get(email);
}
