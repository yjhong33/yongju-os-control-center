// Date helpers that take the viewer's time zone instead of a fixed Asia/Seoul.

/** @param {string} timeZone */
export function isValidTimeZone(timeZone) {
  if (typeof timeZone !== "string" || !timeZone || timeZone.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(0);
    return true;
  } catch {
    return false;
  }
}

/** Calendar date (YYYY-MM-DD) of an instant in a time zone. */
export function dateInZone(date, timeZone) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** Format a calendar date string (YYYY-MM-DD) without shifting it across zones. */
export function formatCalendarDate(isoDate, options, locale = "ko-KR") {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(new Date(`${isoDate}T12:00:00Z`));
}

/** Format an instant (ISO timestamp) in a time zone. */
export function formatInstant(value, timeZone, options, locale = "ko-KR") {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(new Date(value));
}
