"use client";
import { useT } from "../settings/preferences";
import { gridShape } from "../home/thirty-days-home-card";
import "./goal-summary.css";

/**
 * Progress cells for a goal project (2026-11-26, owner decision ③ in docs/contracts/project-delete-and-period.md): the
 * same rows as a habit challenge (gridShape: one cell a day up to 90 days, then 180 shared cells). Tint = time gone
 * (today's cell outlined), solid = work done (done ÷ tasks of the cells, from the left). The label compares the two.
 * `goalPace` is shared by the detail summary, the Projects cards and Home (behind projects first, N4).
 */
const DAY = 86_400_000;
const dayMs = (iso: string) => Date.parse(`${iso}T00:00:00+09:00`);
export const kstToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());

export type Pace = { days: number; count: number; cols: number; day: number; elapsed: number; filled: number; gap: number; total: number };
export function goalPace({ start, end, today, done, total }: { start: string; end: string; today: string; done: number; total: number }): Pace | null {
  if (!start || !end || start > end) return null;
  const days = Math.round((dayMs(end) - dayMs(start)) / DAY) + 1;
  const { count, cols } = gridShape(days), per = days / count;
  const day = Math.round((dayMs(today) - dayMs(start)) / DAY) + 1; // 1 = the start day
  const elapsed = Math.max(0, Math.min(count, (day - 1) / per)); // cells fully gone before today
  const filled = total ? Math.round((done / total) * count) : 0;
  const gap = total ? filled - Math.ceil(elapsed) : 0;
  return { days, count, cols, day, elapsed, filled, gap, total };
}
/** Pace of a project-list item (GET /api/projects: periodStart, targetDate, progress), or null when it has no period. */
export function paceOf(item: { kind?: string; periodStart?: string | null; targetDate?: string | null; progress?: { done: number; total: number } | null } | undefined, today = kstToday()) {
  if (!item || (item.kind ?? "goal") !== "goal" || !item.periodStart || !item.targetDate || !item.progress) return null;
  return goalPace({ start: item.periodStart, end: item.targetDate, today, done: item.progress.done, total: item.progress.total });
}
/** Cells behind (positive) while the period runs and there are tasks; 0 otherwise. */
export const behindBy = (p: Pace | null) => p && p.total && p.gap < 0 && p.day >= 1 && p.day <= p.days ? -p.gap : 0;

export function GoalCells({ pace, compact = false }: { pace: Pace; compact?: boolean }) {
  const t = useT();
  const { count, cols, day, days, elapsed, filled, gap, total } = pace;
  const behind = behindBy(pace);
  const label = day < 1 ? t(`Starts in ${1 - day} days`, `${1 - day}일 후 시작`) : !total ? null
    : gap > 0 ? t(`${gap} ahead`, `${gap}칸 앞서는 중`) : behind ? t(`${behind} behind`, `${behind}칸 늦음`) : gap === 0 ? t("On pace", "제 속도") : null;
  // Compact (cards): only "N칸 늦음" is worth the space; ahead/on pace stays quiet.
  const shown = compact ? (behind ? label : null) : label;
  const timePct = Math.min(100, Math.round((elapsed / count) * 100)), workPct = total ? Math.round((filled / count) * 100) : 0;
  return <span className="v2-goal-cells-row" data-compact={compact || undefined}>
    <span className="v2-goal-cells" role="img" style={{ gridTemplateColumns: `repeat(${compact ? Math.min(cols, 30) : cols}, minmax(1px, 1fr))` }}
      aria-label={t(`Time ${timePct}%, work ${workPct}%`, `시간 ${timePct}% · 완료 ${workPct}%`)}>
      {Array.from({ length: count }, (_, i) => {
        const time = i + 1 <= elapsed ? "past" : i < elapsed + 1 && day >= 1 && day <= days ? "today" : "future";
        return <i key={i} data-time={time} data-done={i < filled || undefined} />;
      })}
    </span>
    {shown && <span className="v2-goal-cells-label v2-num" data-behind={behind > 0 || undefined}>{shown}</span>}
  </span>;
}
