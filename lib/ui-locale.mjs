// Date language (2026-11-23): with English dominant off (the default in both apps since 2026-11-24), dates read in Korean
// (11월 24일 화요일); otherwise in English as before. Reads the same device preference as Settings (yj-prefs).

export function englishFirst() {
  // Korean by default in both apps (2026-11-24). Without a browser (server, node tests) dates stay English.
  const fallback = false;
  try {
    // The Worker renders pages before the browser takes over: it must use the browser's default (Korean), or the first
    // HTML and the browser disagree (React #418 on Calendar, which then redraws the whole page, 2026-11-25). Node tests
    // without a browser keep English.
    if (typeof localStorage === 'undefined') return !/Cloudflare-Workers/.test(globalThis.navigator?.userAgent ?? '');
    const value = JSON.parse(localStorage.getItem('yj-prefs') || '{}')?.english;
    return typeof value === 'boolean' ? value : fallback;
  } catch { return fallback; }
}
/** Locale for Intl.DateTimeFormat month/weekday names. Numeric times keep their own "en-GB" 24-hour format. */
export function dateLocale() { return englishFirst() ? 'en-US' : 'ko-KR'; }
