"use client";
import { useT } from "../settings/preferences";
import { compactProgressShape, progressEndIndex } from "@/lib/projects/progress-grid.mjs";
import { gridShape } from "../home/thirty-days-home-card";
import "./goal-summary.css";

/**
 * Progress cells for a goal project (2026-11-26, owner decision ③ in docs/contracts/project-delete-and-period.md): the
 * detail rows retain day-level resolution; compact cards use a consistent 10×3 grid. Tint = time gone,
 * solid = work done (done ÷ tasks from the left). The final filled cell marks current completion, not today's date.
 * `goalPace` is shared by the detail summary, the Projects cards and Home (behind projects first, N4).
 */
const DAY = 86_400_000;
const dayMs = (iso: string) => Date.parse(`${iso}T00:00:00+09:00`);
export const kstToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());

export type Pace = { days: number; count: number; cols: number; day: number; elapsed: number; filled: number; gap: number; done: number; total: number };
export function goalPace({ start, end, today, done, total }: { start: string; end: string; today: string; done: number; total: number }): Pace | null {
  if (!start || !end || start > end) return null;
  const days = Math.round((dayMs(end) - dayMs(start)) / DAY) + 1;
  const { count, cols } = gridShape(days), per = days / count;
  const day = Math.round((dayMs(today) - dayMs(start)) / DAY) + 1; // 1 = the start day
  const elapsed = Math.max(0, Math.min(count, (day - 1) / per)); // cells fully gone before today
  const filled = total ? Math.round((done / total) * count) : 0;
  const gap = total ? filled - Math.ceil(elapsed) : 0;
  return { days, count, cols, day, elapsed, filled, gap, done, total };
}
/** Pace of a project-list item (GET /api/projects: periodStart, targetDate, progress), or null when it has no period. */
export function paceOf(item: { kind?: string; periodStart?: string | null; targetDate?: string | null; progress?: { done: number; total: number } | null } | undefined, today = kstToday()) {
  if (!item || (item.kind ?? "goal") !== "goal" || !item.periodStart || !item.targetDate || !item.progress) return null;
  return goalPace({ start: item.periodStart, end: item.targetDate, today, done: item.progress.done, total: item.progress.total });
}
/** Cells behind (positive) while the period runs and there are tasks; 0 otherwise. */
export const behindBy = (p: Pace | null) => p && p.total && p.gap < 0 && p.day >= 1 && p.day <= p.days ? -p.gap : 0;

// The progress chart alone (2026-11-26, user: "몇 칸 늦음은 필요 없어, 진도표만"): no ahead/behind label.
export function GoalCells({ pace, compact = false }: { pace: Pace; compact?: boolean }) {
  const t = useT();
  const { day, days, total, done } = pace;
  const { count, cols } = compact ? compactProgressShape(days) : pace;
  const elapsed = pace.elapsed / pace.count * count;
  const filled = total ? Math.round(done / total * count) : 0;
  const current = progressEndIndex(filled, count);
  const workPct = total ? Math.round(done / total * 100) : 0;
  return <span className="v2-goal-cells-row" data-compact={compact || undefined}>
    <span className="v2-goal-cells" role="img" style={{ gridTemplateColumns: `repeat(${cols}, minmax(1px, 1fr))` }}
      aria-label={t(`Completed ${workPct}%. The outlined cell marks current progress.`, `완료 ${workPct}%. 테두리 칸은 현재 진척이에요.`)}>
      {Array.from({ length: count }, (_, i) => {
        const time = i + 1 <= elapsed ? "past" : i < elapsed + 1 && day >= 1 && day <= days ? "today" : "future";
        return <i key={i} title={i === current ? t("Current progress", "현재 진척") : undefined} data-progress-current={i === current || undefined} data-time={time} data-done={i < filled || undefined} />;
      })}
    </span>
    {!compact && <span className="v2-goal-progress-key"><i aria-hidden="true" />{t("Current progress", "현재 진척")}</span>}
  </span>;
}
