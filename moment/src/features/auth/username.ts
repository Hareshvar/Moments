/** Same rule as the database check `profiles_username_format`. */
export const USERNAME_PATTERN = /^[a-z][a-z0-9_.]{2,19}$/;
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;

/** Names shown as taken (USER-06). Keep in step with the migration. */
export const RESERVED_USERNAMES = ['moment', 'moments', 'admin', 'support', 'help'];

export type SanitizeResult = {
  /** What the field should now show (without the "@" prefix). */
  value: string;
  /** True if characters were dropped, so the screen can show the "letters, numbers…" hint. */
  removedInvalid: boolean;
};

/**
 * Cleans what was typed: lowercases (USER-01), drops a leading "@" (USER-02),
 * removes anything other than a–z, 0–9, "_" and "." (USER-03), and caps the length.
 */
export function sanitizeUsername(raw: string): SanitizeResult {
  const lowered = raw.toLowerCase().replace(/^@+/, '');
  const cleaned = lowered.replace(/[^a-z0-9_.]/g, '');
  return {
    value: cleaned.slice(0, USERNAME_MAX),
    removedInvalid: cleaned.length !== lowered.length,
  };
}

/** The first rule a name breaks, as a short hint, or null when the format is fine. */
export function usernameProblem(name: string): string | null {
  if (name.length === 0) return null;
  if (!/^[a-z]/.test(name)) return 'start with a letter';
  if (name.length < USERNAME_MIN) return `at least ${USERNAME_MIN} characters`;
  if (name.length > USERNAME_MAX) return `${USERNAME_MAX} characters at most`;
  if (!USERNAME_PATTERN.test(name)) return 'letters, numbers, _ and . only';
  return null;
}

export function isReservedUsername(name: string): boolean {
  return RESERVED_USERNAMES.includes(name);
}
