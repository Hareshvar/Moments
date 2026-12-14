/** Trims and lowercases, so " Riya@Mail.com " and "riya@mail.com" are the same account (AUTH-01). */
export function normalizeEmail(input: string): string {
  return input.trim().toLowerCase();
}

/** A practical check: something@something.tld, no spaces. The real check is the code arriving. */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}
