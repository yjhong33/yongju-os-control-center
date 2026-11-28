/**
 * Whether a connected Google account (Calendar, Gmail) may serve the signed-in person.
 * Google sign-in: only the same address. Kakao sign-in (friends' build, 2026-11-28) has no Google address to compare,
 * so the Google account the person connects through Google's own consent screen is theirs.
 * @param {{ userId?: string, email?: string } | null | undefined} user
 * @param {unknown} email the address Google reports for the connected account
 */
export function googleAccountMatches(user, email) {
  if (typeof email !== 'string' || !email) return false;
  if (String(user?.userId ?? '').startsWith('kakao:')) return true;
  return typeof user?.email === 'string' && user.email !== '' && email.toLowerCase() === user.email.toLowerCase();
}
