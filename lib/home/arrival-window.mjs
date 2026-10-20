const KST_OFFSET = 9 * 60 * 60 * 1000;

function kstParts(nowMs) {
  const date = new Date(nowMs + KST_OFFSET);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth(), day: date.getUTCDate(), weekday: (date.getUTCDay() + 6) % 7 };
}

/** Monday 00:00 through next Monday 00:00 in Asia/Seoul, returned as UTC milliseconds. */
export function currentKstWeekWindow(nowMs = Date.now()) {
  const { year, month, day, weekday } = kstParts(nowMs);
  const mondayUtc = Date.UTC(year, month, day - weekday) - KST_OFFSET;
  return { start: mondayUtc, end: mondayUtc + 7 * 24 * 60 * 60 * 1000 };
}

export function timestampMillis(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const numeric = Number(value);
    if (Number.isFinite(numeric) && numeric > 0) return numeric;
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function isWithinWindow(value, { start, end }) {
  const at = timestampMillis(value);
  return at !== null && at >= start && at < end;
}
