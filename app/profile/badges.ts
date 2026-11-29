import { THIRTY_DAYS_NAME } from "@/lib/app-edition.mjs";
import type { Progress } from "./profile-data";

/** Badges, shared by My page (avatar pin, shelf, 배지 tab) and Home's profile photo (2026-11-29). */
export type Badge = { id: string; label: string; hint: string; on: boolean; mark: string };
/** The badges (also shown on the profile card: the highest earned one on the avatar, all earned ones under the name). */
export function badgeList(progress: Progress | undefined, weekTitle: string | null | undefined, calendarOn: boolean): Badge[] | null {
  if (!progress) return null;
  const { view, reflections } = progress;
  const stamps = view.calendar.filter(cell => cell.rate === 100).length;
  const streak = view.summary.longestStreak;
  return [
    { id: "start", label: "첫 걸음", hint: `${THIRTY_DAYS_NAME} 시작`, on: true, mark: "🌱" },
    { id: "s3", label: "3일 연속", hint: "3일 내리 다 지키기", on: streak >= 3, mark: "🔥" },
    { id: "s7", label: "일주일", hint: "7일 내리 다 지키기", on: streak >= 7, mark: "🌿" },
    { id: "s14", label: "보름", hint: "14일 내리 다 지키기", on: streak >= 14, mark: "🌳" },
    { id: "done", label: "30일 완주", hint: "30일 모두 다 지키기", on: stamps >= view.experiment.totalDays, mark: "🏅" },
    { id: "note", label: "첫 회고", hint: "하루 회고 한 줄 쓰기", on: reflections > 0, mark: "✍️" },
    { id: "week", label: "이번 주 컨셉", hint: "이번 주 컨셉 정하기", on: Boolean(weekTitle), mark: "🧭" },
    { id: "cal", label: "캘린더 연결", hint: "Google 캘린더 잇기", on: calendarOn, mark: "📅" },
  ];
}
/** The avatar's emblem: the highest streak / completion badge earned. */
const TIERS = ["done", "s14", "s7", "s3", "start"];
export const topBadge = (badges: Badge[]) => TIERS.map(id => badges.find(b => b.id === id && b.on)).find(Boolean) ?? null;
