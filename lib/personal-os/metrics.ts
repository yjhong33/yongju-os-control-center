export type HabitState = "success" | "failure" | "not_applicable" | "unknown";
export type HabitLogs = Readonly<Record<string, Readonly<Record<string, HabitState>>>>;
export type MetricWindow = 7 | 30;

export const MIN_RECORDED_DAYS: Readonly<Record<MetricWindow, number>> = Object.freeze({ 7: 3, 30: 10 });

export type HabitMetrics = {
  days: number;
  recordedDays: number;
  successCount: number;
  failureCount: number;
  notApplicableCount: number;
  unknownCount: number;
  rateSampleCount: number;
  successRate: number | null;
  recordRate: number | null;
  ready: boolean;
  stateByDate: ReadonlyArray<{ date: string; state: HabitState }>;
};

function validState(value: unknown): HabitState {
  return value === "success" || value === "failure" || value === "not_applicable" ? value : "unknown";
}

/**
 * Builds the requested calendar window in chronological order. Missing logs are unknown,
 * never failure. Success rate excludes N/A and unknown; record rate counts N/A as recorded.
 */
export function habitMetrics(logs: HabitLogs, habitId: string, dates: ReadonlyArray<string>, window: MetricWindow): HabitMetrics {
  if (window !== 7 && window !== 30) throw new RangeError("Metric window must be 7 or 30 days");
  const uniqueDates = [...new Set(dates)].sort();
  const states = uniqueDates.map((date) => ({ date, state: validState(logs[habitId]?.[date]) }));
  const successCount = states.filter(({ state }) => state === "success").length;
  const failureCount = states.filter(({ state }) => state === "failure").length;
  const notApplicableCount = states.filter(({ state }) => state === "not_applicable").length;
  const unknownCount = states.length - successCount - failureCount - notApplicableCount;
  const recordedDays = successCount + failureCount + notApplicableCount;
  const rateSampleCount = successCount + failureCount;
  const ready = recordedDays >= MIN_RECORDED_DAYS[window];
  return {
    days: states.length,
    recordedDays,
    successCount,
    failureCount,
    notApplicableCount,
    unknownCount,
    rateSampleCount,
    successRate: ready && rateSampleCount > 0 ? successCount / rateSampleCount : null,
    recordRate: ready && states.length > 0 ? recordedDays / states.length : null,
    ready,
    stateByDate: states,
  };
}

/** Most recent uninterrupted run of successes ending on the supplied date. */
export function successStreak(logs: HabitLogs, habitId: string, dates: ReadonlyArray<string>): number {
  const ordered = [...new Set(dates)].sort().reverse();
  let streak = 0;
  for (const date of ordered) {
    if (validState(logs[habitId]?.[date]) !== "success") break;
    streak += 1;
  }
  return streak;
}
