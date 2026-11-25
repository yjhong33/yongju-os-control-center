"use client";

/**
 * The mentor's voice (2026-11-25, user: "weave the quotes in, in different situations and ways — like a mentor who
 * watches over you"). One place for every line the app says to encourage: what it says depends on the moment (day 1,
 * a milestone, all kept, a missed day, a late evening) and, on ordinary days, changes once a day so it never repeats
 * within the same day. Quotes carry their source; lines from research say which study they lean on.
 *
 * Sources (see the research note in the conversation of 2026-11-25):
 * - Lally et al. 2010, European Journal of Social Psychology (habits: about 66 days on average; a missed day does not
 *   undo the habit); Singh et al. 2024, Healthcare (median 59–66 days).
 * - Dai, Milkman & Riis 2014, Management Science (fresh start effect).
 * - Gollwitzer & Sheeran 2006 (implementation intentions: when and where).
 * - Wood, Quinn & Kashy 2002 (about 43% of daily behaviour is habit).
 * - James Clear, Atomic Habits; Will Durant, The Story of Philosophy (on Aristotle); Matt Cutts, TED 2011.
 */
export type Line = { en: string; ko: string; by?: string };

const CLEAR = "James Clear", DURANT = "Will Durant", CUTTS = "Matt Cutts", LALLY = "Lally et al., 2010";

/** Ordinary days: one of these, chosen by the date. */
export const DAILY: Line[] = [
  { en: "Every action you take is a vote for the person you wish to become.", ko: "모든 행동은 되고 싶은 나에게 던지는 한 표예요.", by: CLEAR },
  { en: "We are what we repeatedly do. Excellence is not an act, but a habit.", ko: "우리는 반복하는 것의 결과예요. 탁월함은 행동이 아니라 습관이에요.", by: DURANT },
  { en: "Try something new for 30 days.", ko: "30일 동안, 새로운 나를 시도해 보세요.", by: CUTTS },
  { en: "Ten fresh starts make a month.", ko: "작심삼일도 열 번이면 한 달이에요." },
  { en: "Decide when and where — starting gets easier.", ko: "‘언제, 어디서’를 정해 두면 시작이 쉬워져요.", by: "Gollwitzer & Sheeran, 2006" },
  { en: "Nearly half of a day is made of habits.", ko: "하루의 절반 가까이는 습관이 만들어요.", by: "Wood et al., 2002" },
  { en: "Steady beats perfect.", ko: "완벽보다 꾸준함이에요." },
  { en: "Small, but every day.", ko: "작게, 그러나 매일." },
  { en: "Today's one box builds the thirty.", ko: "오늘의 한 칸이 30일을 만들어요." },
  { en: "You don't need to be great to start. You need to start.", ko: "잘해서 시작하는 게 아니라, 시작해서 잘하게 돼요." },
];

const MILESTONES: Record<number, Line> = {
  1: { en: "Day 1 — a fresh start. Beginnings carry extra strength.", ko: "Day 1, 새로운 시작이에요. 시작에는 특별한 힘이 있어요.", by: "Dai et al., 2014" },
  3: { en: "Three days in. You've passed the point where most plans stop.", ko: "3일째예요. 작심삼일의 고비를 넘고 있어요." },
  7: { en: "One week kept. A rhythm is starting to form.", ko: "일주일을 지켜냈어요. 이제 리듬이 생기기 시작해요." },
  14: { en: "Two weeks. This is where it wobbles most — just one box today.", ko: "2주째예요. 가장 흔들리는 때예요. 오늘도 한 칸만." },
  21: { en: "21 days. Habits take about two months on average — you're right on the way.", ko: "21일이 지났어요. 습관은 평균 두 달쯤 걸린대요. 지금 아주 잘 가고 있어요.", by: LALLY },
};

const LAST_DAY: Line = { en: "The last day. Thirty days of votes have changed you.", ko: "마지막 날이에요. 30일 동안 던진 한 표들이 당신을 바꿨어요.", by: CLEAR };
const ALL_DONE: Line[] = [
  { en: "All kept today. Days like this become who you are.", ko: "오늘 다 지켰어요. 이렇게 쌓인 하루가 내가 돼요." },
  { en: "Everything kept. We are what we repeatedly do.", ko: "전부 지켰어요. 우리는 반복하는 것의 결과예요.", by: DURANT },
  { en: "A full day. Quietly proud of you.", ko: "꽉 찬 하루예요. 조용히 박수 보내요." },
];
const MISSED: Line[] = [
  { en: "Missing a day doesn't undo a habit. Pick it up again today.", ko: "하루 놓쳐도 괜찮아요. 한 번 빠진 건 습관을 무너뜨리지 않아요.", by: LALLY },
  { en: "Yesterday is done. Today is a fresh box.", ko: "어제는 어제예요. 오늘은 새 칸이 기다려요." },
];
const EVENING: Line[] = [
  { en: "There's still time. One more?", ko: "아직 시간 있어요. 하나만 더 지켜 볼까요?" },
  { en: "Even one box tonight counts.", ko: "오늘 밤 한 칸도 충분히 의미 있어요." },
];

/** After the experiment's last day: an invitation to keep going (most habits need more than 30 days). */
export const COMPLETED: Line = { en: "First 30 days done! Habits settle in around 66 days on average — shall we keep going?", ko: "첫 30일 완주! 습관이 자리 잡는 데는 평균 66일이 걸려요. 이어서 가 볼까요?", by: LALLY };

/** The toast when the day's last box is checked. */
export const allDoneLine = (date: string) => daily(ALL_DONE, date, 1);

/** Toasts when checking items: the first box of the day, and the last. */
export const FIRST_CHECK: Line[] = [
  { en: "Today's first vote ✓", ko: "오늘의 첫 한 표예요 ✓", by: CLEAR },
  { en: "Started. That's the hardest part ✓", ko: "시작했어요. 그게 제일 어려운 부분이에요 ✓" },
];

/** Reflection prompts, one a day. */
export const REFLECT: Line[] = [
  { en: "What did you do, what got in the way, what will you change tomorrow?", ko: "오늘 무엇을 했고, 무엇이 막혔고, 내일은 무엇을 바꿀까요?" },
  { en: "What kept you on track today?", ko: "오늘 나를 지켜준 건 무엇이었나요?" },
  { en: "If you changed one thing tomorrow, what would it be?", ko: "내일 한 가지만 바꾼다면 무엇일까요?" },
  { en: "When did you feel most like yourself today?", ko: "오늘 가장 나다웠던 순간은 언제였나요?" },
  { en: "What made today's boxes easy, or hard?", ko: "오늘의 칸을 쉽게, 혹은 어렵게 만든 건 무엇이었나요?" },
];

/** Same pick all day, a new one the next (and different per pool). */
export function daily<T>(pool: T[], date: string, salt = 0): T {
  let h = salt; for (const c of date) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return pool[h % pool.length];
}

export type DayState = { date: string; dayNumber: number; totalDays: number; done: number; total: number; hour: number; yesterdayMissed: boolean };

/** What the mentor says on Home for today. */
export function lineFor(s: DayState): Line | null {
  if (!s.total) return null;
  if (s.done === s.total) return daily(ALL_DONE, s.date, 1);
  if (s.dayNumber >= s.totalDays) return LAST_DAY;
  if (MILESTONES[s.dayNumber]) return MILESTONES[s.dayNumber];
  if (s.yesterdayMissed && s.done === 0 && s.hour < 17) return daily(MISSED, s.date, 2);
  if (s.hour >= 20) return daily(EVENING, s.date, 3);
  return daily(DAILY, s.date);
}

/** What the mentor says on the 30 Days screen (by the experiment's day). */
export function lineForDay(date: string, dayNumber: number, totalDays: number): Line {
  if (dayNumber > totalDays) return COMPLETED;
  if (dayNumber === totalDays) return LAST_DAY;
  return MILESTONES[dayNumber] ?? daily(DAILY, date, 7);
}

/** Once a day per kind (first check, all done), so the mentor never nags. */
export function onceToday(kind: string, date: string): boolean {
  const key = `yj-mentor-${kind}`;
  try { if (localStorage.getItem(key) === date) return false; localStorage.setItem(key, date); } catch { /* still fine to say it */ }
  return true;
}
