export const PERSONAL_OS_EXPERIMENT = Object.freeze({
  startDate: "2026-11-06",
  endDate: "2026-12-05",
  length: 30,
  timeZone: "Asia/Seoul",
});

const DAY_MS = 86_400_000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** Returns a calendar date in Asia/Seoul, independent of the device locale. */
export function kstDateKey(value: Date | number = Date.now()): string {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new RangeError("Invalid date");
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PERSONAL_OS_EXPERIMENT.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function kstHour(value: Date | number = Date.now()): number {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new RangeError("Invalid date");
  return Number(new Intl.DateTimeFormat("en-US", {
    timeZone: PERSONAL_OS_EXPERIMENT.timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).format(date));
}

export function addCalendarDays(date: string, amount: number): string {
  if (!isIsoDate(date) || !Number.isInteger(amount)) throw new RangeError("Invalid calendar date or day offset");
  const result = new Date(`${date}T00:00:00.000Z`);
  result.setUTCDate(result.getUTCDate() + amount);
  return result.toISOString().slice(0, 10);
}

export function calendarDayDifference(left: string, right: string): number {
  if (!isIsoDate(left) || !isIsoDate(right)) throw new RangeError("Invalid calendar date");
  return (Date.parse(`${left}T00:00:00.000Z`) - Date.parse(`${right}T00:00:00.000Z`)) / DAY_MS;
}

export type ExperimentDay =
  | { phase: "before"; dayN: null; daysUntil: number }
  | { phase: "active"; dayN: number }
  | { phase: "ended"; dayN: null; daysAfter: number };

export function experimentDay(date: string, startDate = PERSONAL_OS_EXPERIMENT.startDate, length = PERSONAL_OS_EXPERIMENT.length): ExperimentDay {
  if (!isIsoDate(date) || !isIsoDate(startDate) || !Number.isInteger(length) || length < 1) throw new RangeError("Invalid experiment date range");
  const n = calendarDayDifference(date, startDate) + 1;
  if (n < 1) return { phase: "before", dayN: null, daysUntil: 1 - n };
  if (n > length) return { phase: "ended", dayN: null, daysAfter: n - length };
  return { phase: "active", dayN: n };
}

export function experimentRangeEnd(startDate = PERSONAL_OS_EXPERIMENT.startDate, length = PERSONAL_OS_EXPERIMENT.length): string {
  if (!Number.isInteger(length) || length < 1) throw new RangeError("Invalid experiment length");
  return addCalendarDays(startDate, length - 1);
}

export type TodayMode = "morning" | "evening";

/** Automatic Today presentation switches at 17:00 KST; an explicit choice wins for the current view. */
export function todayMode(now: Date | number = Date.now(), override?: TodayMode | null): TodayMode {
  if (override) return override;
  return kstHour(now) >= 17 ? "evening" : "morning";
}

/** Past experiment dates open in evening review mode; future dates open in planning mode. */
export function modeForDate(date: string, today: string, now: Date | number = Date.now(), override?: TodayMode | null): TodayMode {
  if (!isIsoDate(date) || !isIsoDate(today)) throw new RangeError("Invalid date");
  if (override) return override;
  if (date < today) return "evening";
  if (date > today) return "morning";
  return todayMode(now);
}
