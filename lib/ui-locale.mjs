// Date language (2026-11-23): with English dominant off (the default in both apps since 2026-11-24), dates read in Korean
// (11월 24일 화요일); otherwise in English as before. Reads the same device preference as Settings (yj-prefs).

export function englishFirst() {
  // Korean by default in both apps (2026-11-24). Without a browser (server, node tests) dates stay English.
  const fallback = false;
  try {
    if (typeof localStorage === 'undefined') return true;
    const value = JSON.parse(localStorage.getItem('yj-prefs') || '{}')?.englishFirst;
    return typeof value === 'boolean' ? value : fallback;
  } catch { return fallback; }
}
/** Locale for Intl.DateTimeFormat month/weekday names. Numeric times keep their own "en-GB" 24-hour format. */
export function dateLocale() { return englishFirst() ? 'en-US' : 'ko-KR'; }
