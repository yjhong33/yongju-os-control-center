// Personal OS — pure domain rules for the "10년 계획 · 첫 30일 실험" screens.
// No I/O here: date math (Asia/Seoul), habit/task state rules and Insights metrics.
// Spec: docs/personal-os/PERSONAL_OS_FLOWS_v1.1.md
import "../app-edition.mjs"; // defines __APP_EDITION__ outside Vite (node:test)

export const EXPERIMENT = Object.freeze({
  id: "first-30-days",
  title: __APP_EDITION__ === "friends" ? "30일 습관 만들기" : "첫 30일 실험",
  goalTitle: __APP_EDITION__ === "friends" ? "나의 습관" : "10년 계획",
  start: "2026-11-06",
  end: "2026-12-05",
  length: 30,
  timeZone: "Asia/Seoul",
});

// Friends' build: no preset habits; each person adds their own when they start (onboarding or 30 Days).
export const HABITS = Object.freeze(__APP_EDITION__ === "friends" ? [] : [
  { id: "wake", name: "06:35 기상", short: "기상", slot: "morning" },
  { id: "water", name: "기상 직후 물 마시기", short: "물", slot: "morning" },
  { id: "nails", name: "손톱 물어뜯지 않기", short: "손톱", slot: "allday" },
  { id: "no-lying", name: "퇴근 후 바로 눕지 않기", short: "눕지 않기", slot: "evening" },
  { id: "exercise", name: "매일 운동하기", short: "운동", slot: "evening" },
]);

export const HABIT_STATES = Object.freeze(["success", "failure", "not_applicable", "unknown"]);
export const TASK_STATUSES = Object.freeze(["open", "completed", "on_hold"]);
export const FAILURE_CAUSES = Object.freeze(["피곤", "스트레스", "지루함", "일정 변화", "환경"]);

export const REFLECTION_QUESTIONS = Object.freeze([
  "오늘 앞으로 나아갔는가?",
  "무엇을 느꼈는가?",
  "무엇이 불편했는가?",
  "무엇을 회피했는가?",
  "무엇을 실패했고 이유는 무엇인가?",
  "내일 무엇을 바꿀 것인가?",
]);
export const AVOIDANCE_QUESTION_INDEX = 3;
export const FAILURE_QUESTION_INDEX = 4;
export const TOMORROW_QUESTION_INDEX = 5;

export const DECISION_FIELDS = Object.freeze([
  { key: "options", label: "선택지", placeholder: __APP_EDITION__ === "friends" ? "예: A안 / B안 / 그 외" : "예: 삼성디스플레이 잔류 / Lam Research FPE / 그 외" },
  { key: "hard", label: "결정이 어려웠던 이유", placeholder: "무엇이 망설이게 했나요?" },
  { key: "gaveUp", label: "포기한 것", placeholder: "선택으로 내려놓은 것" },
  { key: "criteria", label: "중요한 판단 기준", placeholder: "결국 무엇을 기준으로 골랐나요?" },
  { key: "process", label: "실행 과정", placeholder: "결정 이후 실제로 한 일" },
  { key: "learned", label: "현재까지의 배움", placeholder: "지금 돌아보면" },
]);

/** Minimum data before a pattern is shown. */
export const MIN_RECORDED_DAYS = 3;
export const MIN_RATE_SAMPLES = 3;
export const MIN_FAILURES_FOR_CAUSES = 3;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

export function isIsoDate(value) {
  if (typeof value !== "string" || !DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** Calendar date in Asia/Seoul, independent of the client's locale/time zone. */
export function kstToday(now = new Date()) {
  return new Date(now.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/** Shared Asia/Seoul calendar-date helper used by the 30 Days API. */
export const todayKST = kstToday;

export function kstHour(now = new Date()) {
  return new Date(now.getTime() + KST_OFFSET_MS).getUTCHours();
}

export function addDays(date, days) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** a − b in whole days. */
export function diffDays(a, b) {
  return Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000);
}

export function experimentDay(date, experiment = EXPERIMENT) {
  const n = diffDays(date, experiment.start) + 1;
  if (n < 1) return { phase: "before", dayN: null, daysUntil: 1 - n };
  if (n > experiment.length) return { phase: "ended", dayN: null, daysAfter: n - experiment.length };
  return { phase: "active", dayN: n };
}

export function dayLabel(date, experiment = EXPERIMENT) {
  const info = experimentDay(date, experiment);
  if (info.phase === "before") return `D-${info.daysUntil} · 실험 준비`;
  if (info.phase === "ended") return "실험 종료 · 30일 리뷰";
  return `Day ${info.dayN} / ${experiment.length}`;
}

export function formatKoreanDate(date) {
  const value = new Date(`${date}T00:00:00Z`);
  return `${value.getUTCMonth() + 1}월 ${value.getUTCDate()}일 (${WEEKDAYS[value.getUTCDay()]})`;
}

export function formatShortDate(date) {
  const value = new Date(`${date}T00:00:00Z`);
  return `${value.getUTCMonth() + 1}/${value.getUTCDate()}`;
}

export function weekdayLabel(date) {
  return WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
}

/** morning 05–11, day 11–18, evening 18–05 (KST hour). */
export function timeWindow(hour) {
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 11 && hour < 18) return "day";
  return "evening";
}

/** Earliest date the UI lets the user open: a short prep window before Day 1. */
export function firstNavigableDate(experiment = EXPERIMENT) {
  return addDays(experiment.start, -3);
}

export function clampDate(date, min, max) {
  if (date < min) return min;
  if (date > max) return max;
  return date;
}

// ---------- Habits ----------

export function habitLogKey(habitId, date) {
  return `${habitId}:${date}`;
}

/**
 * Missing log means "unknown" — never failure.
 * @returns {{ state: string, causes: string[] }}
 */
export function getHabitLog(logs, habitId, date) {
  return logs[habitLogKey(habitId, date)] ?? { state: "unknown", causes: [] };
}

export function getHabitState(logs, habitId, date) {
  return getHabitLog(logs, habitId, date).state;
}

/** One-tap: success ⇄ unknown; any other state → success. */
export function nextOneTapState(current) {
  return current === "success" ? "unknown" : "success";
}

export function isHabitState(value) {
  return HABIT_STATES.includes(value);
}

/** Consecutive success days strictly before `date`. */
export function streakBefore(logs, habitId, date, firstDate = EXPERIMENT.start) {
  let count = 0;
  for (let day = addDays(date, -1); day >= firstDate; day = addDays(day, -1)) {
    if (getHabitState(logs, habitId, day) !== "success") break;
    count += 1;
  }
  return count;
}

// ---------- Tasks ----------

export function isOverdue(task, today) {
  return task.status === "open" && Boolean(task.dueDate) && task.dueDate < today;
}

export function overdueDays(task, today) {
  return isOverdue(task, today) ? diffDays(today, task.dueDate) : 0;
}

function taskRank(task, today) {
  return (task.status === "completed" ? 100 : 0) + (task.priority ? 0 : 10) + (isOverdue(task, today) ? 0 : 1);
}

/**
 * @template T
 * @param {T[]} tasks
 * @param {string} today
 * @returns {T[]}
 */
export function sortTasks(tasks, today) {
  return [...tasks].sort((a, b) => taskRank(a, today) - taskRank(b, today) || (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
}

/**
 * Today list: open tasks due on/before the date (or flagged priority) + tasks completed that day.
 * @template T
 * @param {T[]} tasks
 * @param {string} date
 * @param {string} today
 * @returns {T[]}
 */
export function tasksForDay(tasks, date, today) {
  return sortTasks(
    tasks.filter((task) =>
      (task.status === "open" && ((task.dueDate && task.dueDate <= date) || task.priority)) ||
      (task.status === "completed" && task.completedOn === date)),
    today,
  );
}

export const TASK_FILTERS = Object.freeze(["open", "overdue", "on_hold", "completed"]);

/**
 * @template T
 * @param {T[]} tasks
 * @param {string} filter
 * @param {string} today
 * @returns {T[]}
 */
export function filterTasks(tasks, filter, today) {
  const match = {
    open: (task) => task.status === "open",
    overdue: (task) => isOverdue(task, today),
    on_hold: (task) => task.status === "on_hold",
    completed: (task) => task.status === "completed",
  }[filter] ?? (() => true);
  return sortTasks(tasks.filter(match), today);
}

export function taskCounts(tasks, today) {
  return Object.fromEntries(TASK_FILTERS.map((filter) => [filter, filterTasks(tasks, filter, today).length]));
}

// ---------- Reflection ----------

export function emptyReflection() {
  return { answers: REFLECTION_QUESTIONS.map(() => ""), freeText: "" };
}

export function normalizeReflection(value) {
  const base = emptyReflection();
  if (!value || typeof value !== "object") return base;
  return {
    answers: base.answers.map((_, index) => (typeof value.answers?.[index] === "string" ? value.answers[index] : "")),
    freeText: typeof value.freeText === "string" ? value.freeText : "",
  };
}

export function reflectionFilledCount(reflection) {
  return normalizeReflection(reflection).answers.filter((answer) => answer.trim()).length;
}

export function isReflectionDirty(draft, saved) {
  return JSON.stringify(normalizeReflection(draft)) !== JSON.stringify(normalizeReflection(saved));
}

export function emptyDecision() {
  return Object.fromEntries(DECISION_FIELDS.map(({ key }) => [key, ""]));
}

// ---------- Insights ----------

/** Dates in the window ending at `endDate`, clipped to the experiment period. */
export function rangeDays(endDate, range, experiment = EXPERIMENT) {
  const end = endDate > experiment.end ? experiment.end : endDate;
  if (end < experiment.start) return [];
  const startCandidate = addDays(end, -(range - 1));
  const start = startCandidate < experiment.start ? experiment.start : startCandidate;
  const days = [];
  for (let day = start; day <= end; day = addDays(day, 1)) days.push(day);
  return days;
}

export function computeHabitStats(habit, logs, days) {
  const counts = { success: 0, failure: 0, not_applicable: 0, unknown: 0 };
  for (const day of days) counts[getHabitState(logs, habit.id, day)] += 1;
  const samples = counts.success + counts.failure;
  return {
    habitId: habit.id,
    name: habit.name,
    short: habit.short,
    ...counts,
    // Success rate excludes unknown and N/A from the denominator.
    rate: samples >= MIN_RATE_SAMPLES ? counts.success / samples : null,
    ratePercent: samples >= MIN_RATE_SAMPLES ? 100 * counts.success / samples : null,
    coveragePercent: days.length ? 100 * (counts.success + counts.failure + counts.not_applicable) / days.length : 0,
    recorded: counts.success + counts.failure + counts.not_applicable,
    days: days.length,
    coverage: days.length ? (counts.success + counts.failure + counts.not_applicable) / days.length : 0,
  };
}

export function bestStreak(habits, logs, days) {
  let best = { length: 0, habitId: null };
  for (const habit of habits) {
    let run = 0;
    for (const day of days) {
      run = getHabitState(logs, habit.id, day) === "success" ? run + 1 : 0;
      if (run > best.length) best = { length: run, habitId: habit.id };
    }
  }
  return best;
}

/**
 * @param {{ habits?: ReadonlyArray<{ id: string, name: string, short: string }>, logs?: Record<string, { state: string, causes?: string[] }>, tasks?: Array<{ status: string, dueDate: string | null }>, reflections?: Record<string, unknown>, endDate: string, range?: number, experiment?: typeof EXPERIMENT }} input
 */
export function computeInsights({ habits = HABITS, logs = {}, tasks = [], reflections = {}, endDate, range = 7, experiment = EXPERIMENT }) {
  const days = rangeDays(endDate, range, experiment);
  const recordedDays = days.filter((day) => habits.some((habit) => getHabitState(logs, habit.id, day) !== "unknown")).length;

  const causeMap = new Map();
  let failures = 0;
  for (const day of days) {
    for (const habit of habits) {
      const log = getHabitLog(logs, habit.id, day);
      if (log.state !== "failure") continue;
      failures += 1;
      for (const cause of log.causes ?? []) {
        const entry = causeMap.get(cause) ?? { cause, count: 0, habits: new Set() };
        entry.count += 1;
        entry.habits.add(habit.short);
        causeMap.set(cause, entry);
      }
    }
  }
  const topCauses = [...causeMap.values()]
    .sort((a, b) => b.count - a.count || a.cause.localeCompare(b.cause))
    .slice(0, 3)
    .map((entry) => ({ cause: entry.cause, count: entry.count, habits: [...entry.habits] }));

  const inRange = (date) => days.length > 0 && date >= days[0] && date <= days[days.length - 1];
  const dueTasks = tasks.filter((task) => task.status !== "on_hold" && task.dueDate && inRange(task.dueDate));

  // Evidence = verbatim, persisted answers only.
  const avoidance = days
    .map((day) => ({ date: day, text: normalizeReflection(reflections[day]).answers[AVOIDANCE_QUESTION_INDEX].trim() }))
    .filter((entry) => entry.text);

  return {
    days,
    recordedDays,
    ready: recordedDays >= MIN_RECORDED_DAYS,
    habits: habits.map((habit) => computeHabitStats(habit, logs, days)),
    tasks: { completed: dueTasks.filter((task) => task.status === "completed").length, total: dueTasks.length },
    bestStreak: bestStreak(habits, logs, days),
    causes: { failures, ready: failures >= MIN_FAILURES_FOR_CAUSES && topCauses.length > 0, top: topCauses },
    avoidance,
    taskRate: dueTasks.length ? dueTasks.filter(task => task.status === "completed").length / dueTasks.length : null,
    reflections: { recorded: days.filter(day => Object.hasOwn(reflections, day)).length, days: days.length },
    checks: days.map(date => ({ date, habits: Object.fromEntries(habits.map(h => [h.id, getHabitState(logs, h.id, date)])), reflectionSaved: Object.hasOwn(reflections, date) })),
    streaks: habits.map(h => ({ habitId: h.id, length: days.length ? streakBefore(logs, h.id, addDays(days[days.length - 1], 1), days[0]) : 0 })),
  };
}


// The original UI vocabulary stays stable; API clients may use the product vocabulary.
export function normalizeHabitState(state) {
  if (typeof state !== "string") return state;
  return ({ completed: "success", failed: "failure", unconfirmed: "unknown" })[state] ?? state;
}
export function canonicalHabitState(state) {
  return ({ success: "completed", failure: "failed", unknown: "unconfirmed" })[state] ?? state;
}

/** ISO weekdays use the JS convention 0=Sunday. Weekly intervals anchor to the start week's Monday. */
export function recurrenceMatches(rule, date) {
  if (!rule.active || !isIsoDate(date) || date < rule.startDate) return false;
  if (rule.frequency === "daily") return diffDays(date, rule.startDate) % rule.interval === 0;
  const startDay = new Date(`${rule.startDate}T00:00:00Z`).getUTCDay();
  const anchor = addDays(rule.startDate, -((startDay + 6) % 7));
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return Math.floor(diffDays(date, anchor) / 7) % rule.interval === 0 && rule.weekdays.includes(weekday);
}
