"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Info, Lightbulb, RefreshCw } from "lucide-react";
import { computeThirtyDayInsights, coverageDates, mergeDayViews, LOW_CONFIDENCE_DAYS, TARGET_RATE, WEEKDAY_MIN_DAYS } from "@/lib/personal-os/thirty-days-insights.mjs";
import { thirtyDaysApi, type ThirtyDayView } from "./thirty-days-data";

type Period = "all" | "week" | "d7";
type Merged = ReturnType<typeof mergeDayViews>;
type LoadState = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; record: Merged };

const PERIODS: { id: Period; label: string }[] = [{ id: "all", label: "All" }, { id: "week", label: "This week" }, { id: "d7", label: "Last 7 days" }];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const short = (date: string) => `${Number(date.slice(5, 7))}.${Number(date.slice(8, 10))}`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Insights tab. Reads only the existing day endpoint (one request per 4 days elapsed) and computes with the shared module. */
export default function ThirtyDaysInsights({ view, today, onEditItems }: { view: ThirtyDayView; today: string; onEditItems: () => void }) {
  const { experiment } = view;
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [period, setPeriod] = useState<Period>("all");
  const [baseItemId, setBaseItemId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const dates = coverageDates({ startDate: experiment.startDate, endDate: experiment.endDate, today });
      const views = await Promise.all(dates.map(date => thirtyDaysApi.day(experiment.id, date)));
      setState({ kind: "ready", record: mergeDayViews(views) });
    } catch (error) {
      setState({ kind: "error", message: error instanceof Error ? error.message : "Could not load insights." });
    }
  }, [experiment.id, experiment.startDate, experiment.endDate, today]);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);

  const record = state.kind === "ready" ? state.record : null;
  const activeIds = useMemo(() => view.items.map(item => item.id), [view.items]);
  const base = baseItemId ?? view.items[0]?.id ?? record?.items[0]?.itemId ?? null;
  const insights = useMemo(() => record ? computeThirtyDayInsights({ startDate: experiment.startDate, endDate: experiment.endDate, today }, record, { period, baseItemId: base, activeItemIds: activeIds }) : null, [record, experiment.startDate, experiment.endDate, today, period, base, activeIds]);

  if (state.kind === "loading") return <div className="v2-30d-stack" aria-busy="true"><p className="v2-meta" role="status">Loading insights…</p><div className="v2-panel v2-30d-panel"><span className="v2-skel v2-30d-skel-line" /><span className="v2-skel v2-30d-skel-block" /></div></div>;
  if (state.kind === "error" || !insights || !record) return <section className="v2-panel v2-30d-panel"><h2 className="v2-h2">Insights</h2><p className="v2-meta" role="alert">Couldn’t load insights · {state.kind === "error" ? state.message : ""}</p><button type="button" className="v2-btn" onClick={() => void load()}><RefreshCw size={16} aria-hidden="true" />Try again</button></section>;

  const { summary, daily, items, keystone, streaks, slipping, weekday, weeks, suggestion } = insights;
  const chartLabel = daily.map(d => `Day ${d.day} ${d.state === "today" ? "in progress" : d.state === "future" ? "upcoming" : d.rate === null ? "no items" : `${d.rate}%`}`).join(", ");
  const baseOptions = record.items.filter(item => activeIds.includes(item.itemId) || Object.values(item.byDate).some(s => s === "done" || s === "missed"));

  return <div className="v2-30d-stack">
    <div className="v2-30d-chips" role="group" aria-label="Period">
      {PERIODS.map(p => <button key={p.id} type="button" className="v2-30d-chip" aria-pressed={period === p.id} onClick={() => setPeriod(p.id)}>{p.label}</button>)}
    </div>

    <section className="v2-panel v2-30d-panel" aria-label="Summary">
      <div className="v2-30d-stats">
        <div><span className="v2-meta">Average completion</span><strong className="v2-num">{summary.rate ?? "–"}<small>{summary.rate === null ? "" : "%"}</small></strong></div>
        <div><span className="v2-meta">Done / total</span><strong className="v2-num">{summary.done}<small> / {summary.eligible}</small></strong></div>
        <div><span className="v2-meta">Days recorded</span><strong className="v2-num">{summary.recordedDays}<small> {summary.recordedDays === 1 ? "day" : "days"}</small></strong></div>
      </div>
      {summary.lowest ? <p className="v2-30d-callout"><Lightbulb size={18} aria-hidden="true" /><span>Lowest day: <b>{short(summary.lowest.date)}</b> ({summary.lowest.rate}%).{summary.lowest.missed.length > 0 && <> Missed: <span lang="ko">{summary.lowest.missed.join(", ")}</span>.</>}</span></p>
        : <p className="v2-meta">No finished days in this period yet. Today is counted once it’s over.</p>}
    </section>

    <section className="v2-panel v2-30d-panel" aria-labelledby="ins-trend">
      <div className="v2-30d-section-head"><h2 id="ins-trend" className="v2-h2">Daily completion</h2><span className="v2-meta">Target {TARGET_RATE}%</span></div>
      <div className="v2-30d-bars" role="img" aria-label={chartLabel} style={{ ["--n" as string]: daily.length }}>
        <span className="v2-30d-target" style={{ bottom: `${TARGET_RATE}%` }} aria-hidden="true"><i>{TARGET_RATE}%</i></span>
        {daily.map((d, index) => <span key={d.date} className="v2-30d-bar" data-state={d.state} data-level={d.rate === null ? undefined : d.rate >= TARGET_RATE ? "high" : "low"} style={{ ["--h" as string]: d.rate === null ? undefined : `${Math.max(d.rate, 3)}%`, animationDelay: `${index * 12}ms` }}>{daily.length <= 10 && d.rate !== null && <em>{d.rate}</em>}</span>)}
      </div>
      <div className="v2-30d-axis v2-num" aria-hidden="true">{daily.length > 10 ? <><span>Day 1</span><span>10</span><span>20</span><span>{daily.length}</span></> : daily.map(d => <span key={d.date}>{short(d.date)}</span>)}</div>
    </section>

    <section className="v2-panel v2-30d-panel" aria-labelledby="ins-items">
      <div className="v2-30d-section-head"><h2 id="ins-items" className="v2-h2">Completion by item</h2><span className="v2-meta">Highest first</span></div>
      {items.length === 0 ? <p className="v2-meta">Nothing recorded for this period yet.</p> : <ul className="v2-30d-meters">{items.map((item, index) => <li key={item.itemId}>
        <div className="v2-30d-meter-head"><span lang="ko">{item.label}{item.itemId === insights.lowestItem && <b className="v2-30d-badge">Lowest</b>}</span><span className="v2-num"><b>{item.rate}%</b> <span className="v2-meta">· {item.done}/{item.eligible}</span></span></div>
        <span className="v2-30d-meter" aria-hidden="true"><i data-level={(item.rate ?? 0) < 50 ? "low" : "high"} style={{ width: `${item.rate}%`, animationDelay: `${120 + index * 40}ms` }} /></span>
      </li>)}</ul>}
    </section>

    {baseOptions.length > 1 && keystone && <section className="v2-panel v2-30d-panel" aria-labelledby="ins-ripple">
      <h2 id="ins-ripple" className="v2-h2">Ripple effect</h2>
      <label className="v2-30d-select"><span>Base item</span><select value={keystone.baseItemId} onChange={event => setBaseItemId(event.target.value)}>{baseOptions.map(item => <option key={item.itemId} value={item.itemId}>{item.label}</option>)}</select></label>
      <p className="v2-meta">Completion of the other items on days the base item was kept vs. missed.</p>
      <div className="v2-30d-compare">
        <span>Kept <span className="v2-meta">({plural(keystone.kept.days, "day")})</span></span><span className="v2-30d-meter v2-30d-meter-lg" aria-hidden="true"><i data-level="high" style={{ width: `${keystone.kept.rate ?? 0}%` }} /></span><b className="v2-num">{keystone.kept.rate === null ? "–" : `${keystone.kept.rate}%`}</b>
        <span>Missed <span className="v2-meta">({plural(keystone.missed.days, "day")})</span></span><span className="v2-30d-meter v2-30d-meter-lg" aria-hidden="true"><i data-level="low" style={{ width: `${keystone.missed.rate ?? 0}%`, animationDelay: "80ms" }} /></span><b className="v2-num">{keystone.missed.rate === null ? "–" : `${keystone.missed.rate}%`}</b>
      </div>
      <p className="v2-30d-caveat"><Info size={16} aria-hidden="true" /><span>{keystone.lowConfidence ? `Small sample: fewer than ${LOW_CONFIDENCE_DAYS} kept or missed days. ` : ""}This shows correlation, not cause.</span></p>
    </section>}

    <section className="v2-panel v2-30d-panel" aria-labelledby="ins-streak">
      <h2 id="ins-streak" className="v2-h2">Streaks</h2>
      {streaks.length === 0 && slipping.length === 0 && <p className="v2-meta">No streaks of two days or more yet.</p>}
      {streaks.length > 0 && <ul className="v2-30d-streaks">{streaks.slice(0, 4).map(s => <li key={s.itemId}><span className="v2-30d-streak-k">Going</span><span lang="ko" className="v2-30d-streak-name">{s.label}</span><strong className="v2-num">{s.days}<small> days in a row</small></strong></li>)}</ul>}
      {slipping.map(s => <p key={s.itemId} className="v2-30d-slip"><span><b lang="ko">{s.label}</b> missed {plural(s.days, "day")} in a row</span><span>{s.doneToday ? "Back on track today" : "Doing it today restarts it"}</span></p>)}
    </section>

    <section className="v2-panel v2-30d-panel" aria-labelledby="ins-weekday">
      <div className="v2-30d-section-head"><h2 id="ins-weekday" className="v2-h2">By weekday</h2>{!weekday && <span className="v2-meta v2-num">{Math.min(insights.weekdayDays, WEEKDAY_MIN_DAYS)} / {WEEKDAY_MIN_DAYS} days</span>}</div>
      <div className="v2-30d-weekday" data-empty={!weekday || undefined} role={weekday ? "img" : undefined} aria-label={weekday ? weekday.map(w => `${WEEKDAYS[w.weekday]} ${w.rate === null ? "no data" : `${w.rate}%`}`).join(", ") : undefined} aria-hidden={weekday ? undefined : true}>
        {(weekday ?? WEEKDAYS.map((_, index) => ({ weekday: index, rate: [40, 65, 50, 80, 55, 35, 60][index], days: 0 }))).map(w => <span key={w.weekday} style={{ ["--h" as string]: `${Math.max(w.rate ?? 0, 4)}%` }} data-level={weekday && w.rate !== null ? (w.rate >= TARGET_RATE ? "high" : "low") : undefined} />)}
      </div>
      <div className="v2-30d-weekday-axis" aria-hidden="true">{WEEKDAYS.map(day => <span key={day}>{day.slice(0, 2)}</span>)}</div>
      {!weekday && <p className="v2-meta">After two weeks of records this shows which days of the week tend to slip.</p>}
    </section>

    <section className="v2-panel v2-30d-panel" aria-labelledby="ins-tidy">
      <div className="v2-30d-section-head"><h2 id="ins-tidy" className="v2-h2">Tidy space</h2><span className="v2-meta">Checked weekly</span></div>
      <ol className="v2-30d-weeks">{weeks.map((week, index) => <li key={week.weekStart} data-state={week.state} data-kept={week.kept === null ? "none" : String(week.kept)} aria-label={`Week ${index + 1} (${short(week.weekStart)}): ${week.state === "future" ? "upcoming" : week.kept === null ? "not checked" : week.kept ? "kept" : "not kept"}`}><span aria-hidden="true">{week.kept === true ? "✓" : week.kept === false ? "✕" : ""}</span><small>{week.state === "current" ? "This week" : `Wk ${index + 1}`}</small></li>)}</ol>
    </section>

    {suggestion && <section className="v2-30d-next" aria-labelledby="ins-next">
      <span className="v2-30d-next-k">Next experiment</span>
      <h2 id="ins-next" className="v2-h2">Turn “<span lang="ko">{suggestion.label}</span>” into an action with a set time and place</h2>
      <p>It was done on {suggestion.rate}% of days so far. For example, “20 squats right after getting home.” Tying it to another item can help keep both.</p>
      <button type="button" className="v2-btn v2-btn-primary" onClick={onEditItems}>Edit To Do items</button>
    </section>}
  </div>;
}
