import { isAuthApiError, isAuthRetryableFetchError, type AuthError } from '@supabase/supabase-js';

export type AuthErrorKind = 'invalid' | 'expired' | 'rate-limited' | 'network' | 'unknown';

export type FriendlyAuthError = { kind: AuthErrorKind; message: string };

/** Reads "after 37 seconds" out of Supabase's rate-limit message, if present. */
function waitSeconds(message: string): number | null {
  const match = /(\d+)\s*seconds?/i.exec(message);
  return match ? Number(match[1]) : null;
}

function rateLimitMessage(raw: string): string {
  const seconds = waitSeconds(raw);
  if (seconds && seconds > 1 && seconds < 60)
    return `too many tries, try again in ${seconds} seconds`;
  return 'too many tries, try again in a minute';
}

const NETWORK: FriendlyAuthError = {
  kind: 'network',
  message: 'no connection. check your internet and try again',
};

/**
 * Turns a Supabase auth error into Moment's words (Edge_Case AUTH-05 to AUTH-07).
 *
 * Supabase answers a wrong code and an expired code with the same error
 * (`otp_expired`), so `codeAgeMs` decides which message to show: a code older
 * than its lifetime is "expired", anything else "didn't work".
 */
export function friendlyAuthError(
  error: AuthError | Error | unknown,
  codeAgeMs?: number,
  codeLifetimeMs = 60 * 60 * 1000,
): FriendlyAuthError {
  if (isAuthRetryableFetchError(error)) {
    // 502–504: Supabase was reached but timed out, usually while sending the email.
    // That isn't the phone's connection, so don't blame it.
    if (error.status >= 502 && error.status <= 504) {
      return {
        kind: 'unknown',
        message: 'sending took too long. check your inbox, or try again in a minute',
      };
    }
    return NETWORK;
  }
  if (error instanceof TypeError && /fetch|network/i.test(error.message)) return NETWORK;

  if (isAuthApiError(error)) {
    const code = error.code ?? '';
    if (error.status === 429 || code.startsWith('over_')) {
      return { kind: 'rate-limited', message: rateLimitMessage(error.message) };
    }
    if (code === 'otp_expired' || code === 'invalid_credentials' || /token/i.test(error.message)) {
      if (codeAgeMs !== undefined && codeAgeMs > codeLifetimeMs) {
        return { kind: 'expired', message: 'this code has expired' };
      }
      return { kind: 'invalid', message: "that code didn't work" };
    }
    if (code === 'email_address_invalid' || code === 'validation_failed') {
      return { kind: 'invalid', message: "that email doesn't look right" };
    }
    if (code === 'signup_disabled') {
      return { kind: 'unknown', message: 'sign ups are closed right now' };
    }
  }

  return { kind: 'unknown', message: 'something went wrong. give it another go' };
}
