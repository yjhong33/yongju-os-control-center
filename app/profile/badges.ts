import { THIRTY_DAYS_NAME } from "@/lib/app-edition.mjs";
import type { Progress } from "./profile-data";

/** Badges, shared by My page (avatar pin, shelf, 배지 tab) and Home's profile photo (2026-11-29). */
export type Badge = { id: string; label: string; hint: string; on: boolean; mark: string };
/** The badges (also shown on the profile card: the highest earned one on the avatar, all earned ones under the name). */
export function badgeList(progress: Progress | undefined, weekTitle: string | null | undefined, calendarOn: boolean): Badge[] | null {
  if (!progress) return null;
  const { view, reflections } = progress;
  const cells = view.calendar.filter(cell => !cell.isFuture);
  const full = (cell?: { rate: number | null }) => cell?.rate === 100;
  const stamps = cells.filter(full).length;
  const streak = view.summary.longestStreak;
  // A full day right after a day with little or nothing kept (2026-11-30): bouncing back is worth a badge of its own.
  const comeback = cells.some((cell, i) => i > 0 && full(cell) && (cells[i - 1].rate ?? 0) < 50);
  // Both days of one weekend fully kept.
  const weekend = cells.some((cell, i) => i > 0 && full(cell) && full(cells[i - 1]) && new Date(`${cell.date}T00:00:00Z`).getUTCDay() === 0);
  const total = view.experiment.totalDays, day = view.experiment.dayNumber;
  return [
    { id: "start", label: "첫 걸음", hint: `${THIRTY_DAYS_NAME} 시작`, on: true, mark: "🌱" },
    { id: "s3", label: "3일 연속", hint: "3일 내리 다 지키기", on: streak >= 3, mark: "🔥" },
    { id: "s7", label: "일주일", hint: "7일 내리 다 지키기", on: streak >= 7, mark: "🌿" },
    { id: "s14", label: "보름", hint: "14일 내리 다 지키기", on: streak >= 14, mark: "🌳" },
    { id: "s21", label: "3주", hint: "21일 내리 다 지키기", on: streak >= 21, mark: "🏔️" },
    { id: "done", label: "완주", hint: `${total}일 모두 다 지키기`, on: stamps >= total, mark: "🏅" },
    { id: "stamp1", label: "첫 스탬프", hint: "하루를 모두 지키기", on: stamps >= 1, mark: "⭐" },
    { id: "stamp7", label: "스탬프 7개", hint: "다 지킨 날 7일", on: stamps >= 7, mark: "🌟" },
    { id: "stamp15", label: "스탬프 15개", hint: "다 지킨 날 15일", on: stamps >= 15, mark: "💫" },
    { id: "comeback", label: "다시 일어서기", hint: "놓친 다음 날 다 지키기", on: comeback, mark: "🌈" },
    { id: "weekend", label: "주말도 그대로", hint: "토·일 모두 다 지키기", on: weekend, mark: "🛋️" },
    { id: "half", label: "반환점", hint: "기간의 절반 지나기", on: day >= Math.ceil(total / 2), mark: "🚩" },
    { id: "rate80", label: "80% 클럽", hint: "7일 넘게 달성률 80% 이상", on: day > 7 && view.summary.cumulativeRate >= 80, mark: "🎯" },
    { id: "note", label: "첫 회고", hint: "하루 회고 한 줄 쓰기", on: reflections > 0, mark: "✍️" },
    { id: "note7", label: "회고 7번", hint: "회고 7번 쓰기", on: reflections >= 7, mark: "📖" },
    { id: "week", label: "이번 주 컨셉", hint: "이번 주 컨셉 정하기", on: Boolean(weekTitle), mark: "🧭" },
    { id: "cal", label: "캘린더 연결", hint: "Google 캘린더 잇기", on: calendarOn, mark: "📅" },
  ];
}
/** The avatar's emblem: the highest streak / completion badge earned (user, 2026-11-30: keep it this way). */
const TIERS = ["done", "s21", "s14", "s7", "s3", "start"];
export const topBadge = (badges: Badge[]) => TIERS.map(id => badges.find(b => b.id === id && b.on)).find(Boolean) ?? null;

/**
 * Once earned, always earned (2026-11-30, user: "a badge received once shouldn't be received again — 캘린더 연결 came back
 * every time it reconnected"). Every badge ever earned on this device is kept in "yj-badges-seen" (only added to, never
 * replaced), and a badge in that list stays on even when its condition lapses (a calendar briefly not connected, a new
 * challenge with no stamps yet). Kept on this device only; losing it just replays the first-time pop.
 */
export const SEEN_KEY = "yj-badges-seen";
export function seenBadges(): string[] | null {
  try { const raw = localStorage.getItem(SEEN_KEY); return raw ? (JSON.parse(raw) as string[]).filter(x => typeof x === "string" && x) : null; } catch { return null; }
}
export function rememberBadges(ids: string[]) {
  const all = new Set([...(seenBadges() ?? []), ...ids]);
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...all])); } catch { /* private mode */ }
}
export function keepEarned(badges: Badge[] | null): Badge[] | null {
  if (!badges) return badges;
  const seen = new Set(typeof window === "undefined" ? [] : seenBadges() ?? []);
  return badges.map(b => (b.on || !seen.has(b.id) ? b : { ...b, on: true }));
}
