"use client";
import { useEffect, useState } from "react";
import { CalendarDots } from "@phosphor-icons/react/ssr";
import { thirtyDaysApi } from "./thirty-days-data";
import { addDays } from "@/lib/personal-os/model.mjs";

/**
 * 일정과 습관 (N3, 2026-11-26, owner-approved idea in docs/contracts/thirty-days-day30-and-project-progress.md): does a
 * full calendar day pull the record down? Closed days of the challenge are split by their timed events in the synced
 * Google Calendar copy (GET /api/calendar/events, ≤ 92 days, `to` exclusive): busy = 4 or more, usual = 1–3. Days with no
 * events are left out, because an unsynced window also reads as empty (Codex's note) — so nothing is claimed about
 * light days. Shown only while the calendar is connected or cached and each side has at least 3 days. Counts only.
 */
type Daily = { date: string; rate: number | null };
type CalEvent = { allDay?: boolean; start?: string };
const BUSY = 4, MIN_DAYS = 3;
const kstDay = (iso: string) => iso.length === 10 ? iso : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date(iso));
const mean = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);

export function CalendarDensityPanel({ projectId, startDate, endDate, today, refreshKey }: { projectId: string; startDate: string; endDate: string; today: string; refreshKey?: number }) {
  const to = today < addDays(endDate, 1) ? today : addDays(endDate, 1); // today is not scored yet
  const from = startDate > addDays(to, -92) ? startDate : addDays(to, -92);
  // The result names the window it was counted for, so a changed or empty window never shows an older count.
  const key = `${projectId}|${from}|${to}|${refreshKey ?? 0}`;
  const [loaded, setLoaded] = useState<{ key: string; busy: number[]; usual: number[] } | null>(null);
  const result = from < to && loaded?.key === key ? loaded : null;
  useEffect(() => {
    if (from >= to) return;
    let alive = true;
    const setResult = (value: { busy: number[]; usual: number[] } | null) => setLoaded(value && { key, ...value });
    Promise.all([
      thirtyDaysApi.insights(projectId),
      fetch(`/api/calendar/events?from=${from}&to=${to}`, { credentials: "same-origin", cache: "no-store" }).then(r => r.ok ? r.json() as Promise<{ connection?: { state?: string }; events?: CalEvent[] }> : null),
    ]).then(([ins, cal]) => {
      if (!alive) return;
      if (!ins?.daily || !cal?.events || !["connected", "cached"].includes(cal.connection?.state ?? "")) { setResult(null); return; }
      const perDay = new Map<string, number>();
      for (const e of cal.events) if (!e.allDay && e.start) { const d = kstDay(e.start); perDay.set(d, (perDay.get(d) ?? 0) + 1); }
      const busy: number[] = [], usual: number[] = [];
      for (const d of ins.daily) {
        if (d.rate === null || d.date < from || d.date >= to) continue;
        const n = perDay.get(d.date) ?? 0;
        if (n >= BUSY) busy.push(d.rate); else if (n >= 1) usual.push(d.rate);
      }
      setResult({ busy, usual });
    }, () => { if (alive) setResult(null); });
    return () => { alive = false; };
  }, [projectId, from, to, key]);

  if (!result || result.busy.length < MIN_DAYS || result.usual.length < MIN_DAYS) return null;
  const b = mean(result.busy), u = mean(result.usual), gap = b - u;
  return <section className="v2-panel v2-30d-panel" aria-labelledby="ins-calendar">
    <div className="v2-30d-section-head"><h2 id="ins-calendar" className="v2-30d-h2"><span className="v2-30d-ico" data-tone="blue" aria-hidden="true"><CalendarDots size={15} weight="duotone" /></span>일정과 습관</h2></div>
    <ul className="v2-30d-density">
      <li><span>바쁜 날 <small className="v2-num">일정 {BUSY}개 이상 · {result.busy.length}일</small></span><span className="v2-30d-report-bar" aria-hidden="true"><i style={{ width: `${b}%` }} /></span><b className="v2-num">{b}%</b></li>
      <li><span>보통 날 <small className="v2-num">일정 1–{BUSY - 1}개 · {result.usual.length}일</small></span><span className="v2-30d-report-bar" aria-hidden="true"><i style={{ width: `${u}%` }} /></span><b className="v2-num">{u}%</b></li>
    </ul>
    <p className="v2-30d-density-line">{Math.abs(gap) < 5 ? "일정이 많은 날에도 비슷하게 지켰어요." : gap < 0 ? `일정이 많은 날 달성률이 ${-gap}%p 낮아요.` : `일정이 많은 날 오히려 ${gap}%p 높아요.`}</p>
  </section>;
}
