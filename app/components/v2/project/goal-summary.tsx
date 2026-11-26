"use client";
import { useCallback, useEffect, useState } from "react";
import { Star } from "@phosphor-icons/react/ssr";
import { useT } from "../settings/preferences";
import MentorNote from "../mentor/mentor-note";
import { gridShape } from "../home/thirty-days-home-card";
import "./goal-summary.css";

/**
 * Goal project summary (2026-11-25, design "습관 챌린지와 목표 프로젝트, 두 갈래로 나누기" › 목표 프로젝트 상세): what a
 * project lead's assistant would keep in view — the deadline (D-day), how much is done, whether the current pace makes
 * the deadline, the one next action, the last six weeks of finished tasks, and a nudge when nothing has moved for a week.
 * Everything is worked out here from the project's own tasks (GET /api/projects/:id/steps, `doneAt`, `dueOn`, `isNext`)
 * and its `targetDate`; nothing new is stored.
 */
type Step = { id: string; title: string; status: string; isNext: boolean; dueOn: string | null; doneAt: string | null; archivedAt: string | null };
type Detail = { item?: { periodStart?: string | null; targetDate?: string | null }; steps?: Step[] };
const DAY = 86_400_000;
const kstToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
const dayMs = (iso: string) => Date.parse(`${iso}T00:00:00+09:00`);
const md = (iso: string) => `${Number(iso.slice(5, 7))}.${Number(iso.slice(8, 10))}`;

export default function GoalSummary({ projectId, targetDate }: { projectId: string; targetDate: string | null }) {
  const t = useT();
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [periodStart, setPeriodStart] = useState<string | null>(null);
  // The project detail read carries the tasks and (since 2026-11-26) the period start for the progress cells.
  const load = useCallback(() => {
    fetch(`/api/projects/${encodeURIComponent(projectId)}`, { credentials: "same-origin", cache: "no-store" })
      .then(r => r.ok ? r.json() as Promise<Detail> : null)
      .then(d => { setSteps(d?.steps ?? []); setPeriodStart(d?.item?.periodStart ?? null); }, () => setSteps([]));
  }, [projectId]);
  useEffect(() => {
    load();
    // Any write to this project's tasks (save-feedback announces each API write) refreshes the summary.
    const onWrite = (e: Event) => { const d = (e as CustomEvent<{ phase?: string; ok?: boolean; path?: string }>).detail; if (d?.phase === "end" && d.ok && (d.path ?? "").includes(`/api/projects/${encodeURIComponent(projectId)}`)) load(); };
    window.addEventListener("yj-api-write", onWrite);
    return () => window.removeEventListener("yj-api-write", onWrite);
  }, [load, projectId]);
  if (!steps) return <div className="v2-goal v2-goal-loading" aria-busy="true" />;

  const live = steps.filter(s => !s.archivedAt);
  const done = live.filter(s => s.status === "done");
  const total = live.length, remaining = total - done.length;
  if (!total && !targetDate) return null;
  const today = kstToday(), now = dayMs(today);
  const pct = total ? Math.round((done.length / total) * 100) : 0;
  const daysLeft = targetDate ? Math.round((dayMs(targetDate) - now) / DAY) : null;
  const next = live.find(s => s.isNext && s.status !== "done") ?? live.find(s => s.status !== "done") ?? null;

  // The last six weeks of finished tasks (oldest first), and the pace from the last four.
  const doneDays = done.map(s => s.doneAt ? Date.parse(s.doneAt) : null).filter((v): v is number => v !== null);
  const weeks = Array.from({ length: 6 }, (_, i) => { const end = now + DAY - (5 - i) * 7 * DAY, start = end - 7 * DAY; return doneDays.filter(d => d >= start && d < end).length; });
  const perWeek = weeks.slice(2).reduce((a, b) => a + b, 0) / 4;
  const lastDone = doneDays.length ? Math.max(...doneDays) : null;
  const stalled = remaining > 0 && lastDone !== null && now - lastDone > 7 * DAY;

  // With progress cells (start ≤ deadline) the cells' label says ahead/behind; the line then only says what the deadline
  // needs, so the two never disagree (2026-11-26: "8일 늦어요" beside "6칸 앞서는 중" read as a contradiction).
  const cells = Boolean(targetDate && periodStart && periodStart <= targetDate);
  let pace: string | null = null;
  if (daysLeft !== null && remaining > 0 && cells && daysLeft >= 0) {
    pace = t(`${remaining} to go · about ${Math.ceil(remaining / Math.max(1, daysLeft / 7))} a week meets the deadline`, `남은 할 일 ${remaining}개 · 주 ${Math.ceil(remaining / Math.max(1, daysLeft / 7))}개면 마감에 맞춰요`);
  } else if (daysLeft !== null && remaining > 0) {
    if (daysLeft < 0) pace = t(`${-daysLeft} days past the deadline · ${remaining} left`, `마감이 ${-daysLeft}일 지났어요 · 남은 할 일 ${remaining}개`);
    else if (perWeek <= 0) pace = t(`${remaining} to go · about ${Math.ceil(remaining / Math.max(1, daysLeft / 7))} a week needed`, `남은 할 일 ${remaining}개 · 주 ${Math.ceil(remaining / Math.max(1, daysLeft / 7))}개면 마감에 맞춰요`);
    else {
      const finishIn = Math.ceil((remaining / perWeek) * 7), slack = daysLeft - finishIn;
      pace = slack >= 0 ? t(`At this pace, done ${slack} days early`, `이 속도면 마감 ${slack}일 전에 끝나요`)
        : t(`At this pace, ${-slack} days late · about ${Math.ceil(remaining / Math.max(1, daysLeft / 7))} a week needed`, `이 속도면 ${-slack}일 늦어요 · 주 ${Math.ceil(remaining / Math.max(1, daysLeft / 7))}개가 필요해요`);
    }
  } else if (total && remaining === 0) pace = t("Every task is done.", "할 일을 모두 끝냈어요.");

  const max = Math.max(1, ...weeks);
  return <section className="v2-goal" aria-label={t("Project progress", "프로젝트 진행")}>
    <div className="v2-goal-top">
      <div className="v2-goal-ring" style={{ ["--p" as string]: `${pct}%` }} role="img" aria-label={t(`${pct}% done`, `${pct}% 완료`)}><span className="v2-num">{pct}%</span></div>
      <div className="v2-goal-facts">
        <p className="v2-goal-line"><b className="v2-num">{done.length}/{total}</b> {t("tasks done", "할 일 완료")}
          {daysLeft !== null && <span className="v2-goal-dday v2-num" data-late={daysLeft < 0 || undefined}>{daysLeft > 0 ? `D-${daysLeft}` : daysLeft === 0 ? "D-day" : `D+${-daysLeft}`} · {md(targetDate!)}</span>}</p>
        {pace && <p className="v2-goal-pace">{pace}</p>}
      </div>
      <div className="v2-goal-bars" role="img" aria-label={t(`Tasks finished per week, last 6 weeks: ${weeks.join(", ")}`, `최근 6주 주간 완료: ${weeks.join(", ")}`)}>
        {weeks.map((n, i) => <i key={i} style={{ height: `${Math.max(8, (n / max) * 100)}%` }} data-zero={n === 0 || undefined} />)}
      </div>
    </div>
    {cells && <GoalCells start={periodStart!} end={targetDate!} today={today} done={done.length} total={total} />}
    {next && <p className="v2-goal-next"><Star size={14} weight="fill" aria-hidden="true" /><span className="v2-goal-next-label">{t("Next", "다음 행동")}</span><span className="v2-goal-next-title">{next.title}</span>{next.dueOn && <span className="v2-goal-next-due v2-num">{md(next.dueOn)}</span>}</p>}
    {stalled && <MentorNote line={{ en: "Nothing has moved for a week. Pick one 10-minute task to restart?", ko: "일주일째 멈춰 있어요. 10분이면 끝낼 일 하나로 다시 시작해 볼까요?" }} />}
  </section>;
}

/**
 * Progress cells for a goal project (2026-11-26, owner decision ③ in docs/contracts/project-delete-and-period.md): the
 * same rows as a habit challenge (gridShape: one cell a day up to 90 days, then 180 shared cells). Tint = time gone
 * (today's cell partly), solid = work done (done ÷ tasks of the cells, from the left). The label compares the two.
 */
function GoalCells({ start, end, today, done, total }: { start: string; end: string; today: string; done: number; total: number }) {
  const t = useT();
  const days = Math.round((dayMs(end) - dayMs(start)) / DAY) + 1;
  const { count, cols } = gridShape(days), per = days / count;
  const day = Math.round((dayMs(today) - dayMs(start)) / DAY) + 1; // 1 = the start day
  const elapsed = Math.max(0, Math.min(count, (day - 1) / per)); // cells fully gone before today
  const filled = total ? Math.round((done / total) * count) : 0;
  const gap = total ? filled - Math.ceil(elapsed) : 0;
  const label = day < 1 ? t(`Starts in ${1 - day} days`, `${1 - day}일 후 시작`) : !total ? null
    : gap > 0 ? t(`${gap} ahead`, `${gap}칸 앞서는 중`) : gap < 0 && day <= days ? t(`${-gap} behind`, `${-gap}칸 늦음`) : gap === 0 ? t("On pace", "제 속도") : null;
  return <div className="v2-goal-cells-row">
    <span className="v2-goal-cells" role="img" style={{ gridTemplateColumns: `repeat(${cols}, minmax(1px, 1fr))` }}
      aria-label={t(`Time ${Math.min(100, Math.round((elapsed / count) * 100))}%, work ${total ? Math.round((done / total) * 100) : 0}%`, `시간 ${Math.min(100, Math.round((elapsed / count) * 100))}% · 완료 ${total ? Math.round((done / total) * 100) : 0}%`)}>
      {Array.from({ length: count }, (_, i) => {
        const time = i + 1 <= elapsed ? "past" : i < elapsed + 1 && day >= 1 && day <= days ? "today" : "future";
        return <i key={i} data-time={time} data-done={i < filled || undefined} />;
      })}
    </span>
    {label && <span className="v2-goal-cells-label v2-num" data-behind={gap < 0 || undefined}>{label}</span>}
  </div>;
}
