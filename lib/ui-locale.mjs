// Date language (2026-11-23, friends' build): with English dominant off (the friends' default), dates read in Korean
// (11월 24일 화요일); otherwise in English as before. Reads the same device preference as Settings (yj-prefs).
import './app-edition.mjs';

export function englishFirst() {
  const fallback = __APP_EDITION__ !== 'friends';
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const value = JSON.parse(localStorage.getItem('yj-prefs') || '{}')?.englishFirst;
    return typeof value === 'boolean' ? value : fallback;
  } catch { return fallback; }
}
/** Locale for Intl.DateTimeFormat month/weekday names. Numeric times keep their own "en-GB" 24-hour format. */
export function dateLocale() { return englishFirst() ? 'en-US' : 'ko-KR'; }
