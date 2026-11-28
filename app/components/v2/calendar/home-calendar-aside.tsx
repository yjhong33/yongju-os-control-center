"use client";
import { holidayOn } from "@/lib/calendar-holidays";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CaretLeft, CaretRight, ClockCountdown } from "@phosphor-icons/react/ssr";
import { addDays } from "@/lib/integrations/calendar.mjs";
import type { GoogleEvent } from "./calendar-view";
import { dateLocale } from "../../../../lib/ui-locale.mjs";
import { usePrefs, useT } from "../settings/preferences";

/**
 * Desktop Home, right column under Today (user request 2026-11-12: the column was mostly empty).
 * A month at a glance with event dots, and the next seven days. Read-only, from the same cached Google Calendar copy
 * (GET /api/calendar/events?from&to, `to` exclusive, at most 92 days). Mounted only at ≥1024px so phones don't fetch it.
 */
type Read = { events: GoogleEvent[]; connected: boolean } | null;
const WEEK_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], WEEK_KO = ["월", "화", "수", "목", "금", "토", "일"];
const dow = (iso: string) => (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0; weekends are 5 and 6
const firstCol = (iso: string, sun: boolean) => sun ? new Date(`${iso}T00:00:00Z`).getUTCDay() : dow(iso);
const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`;
const shiftMonth = (first: string, by: number) => { const d = new Date(`${first}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + by); return d.toISOString().slice(0, 10); };
const monthName = (first: string) => new Intl.DateTimeFormat(dateLocale(), { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${first}T00:00:00Z`));
const dayLabel = (iso: string) => new Intl.DateTimeFormat(dateLocale(), { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).format(new Date(`${iso}T00:00:00Z`));
const hhmm = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
const kstDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date(iso));
/** Days (YYYY-MM-DD, Asia/Seoul) an event covers; all-day ends are exclusive. */
function daysOf(e: GoogleEvent): string[] {
  const first = e.allDay ? e.start.slice(0, 10) : kstDay(e.start);
  const last = e.allDay ? addDays(e.end.slice(0, 10), -1) : kstDay(new Date(Date.parse(e.end) - 1).toISOString());
  const out: string[] = [];
  for (let d = first; d <= last && out.length < 62; d = addDays(d, 1)) out.push(d);
  return out;
}

function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(mq.matches);
    on(); mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}
function useEvents(from: string, to: string, enabled: boolean) {
  const [read, setRead] = useState<Read>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/calendar/events?from=${from}&to=${to}`, { credentials: "same-origin", cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      const body = await r.json() as { connection?: { state?: string }; events?: GoogleEvent[] };
      setRead({ events: body.events ?? [], connected: ["connected", "cached"].includes(body.connection?.state ?? "") }); setFailed(false);
    } catch { setFailed(true); }
  }, [from, to]);
  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(() => { void load(); }, 0);
    const refresh = () => { void load(); };
    window.addEventListener("yongju-calendar-refresh", refresh); window.addEventListener("yongju-private-refresh", refresh);
    return () => { window.clearTimeout(timer); window.removeEventListener("yongju-calendar-refresh", refresh); window.removeEventListener("yongju-private-refresh", refresh); };
  }, [enabled, load]);
  return { read, failed };
}

export default function HomeCalendarAside({ today }: { today: string }) {
  const wide = useWide();
  if (!wide) return null;
  return <div className="v2-cal-aside"><MonthGlance today={today} /><ComingUp today={today} /></div>;
}

function MonthGlance({ today }: { today: string }) {
  const sun = usePrefs().weekStart === "sun";
  const t = useT();
  const [first, setFirst] = useState(() => monthStart(today));
  const gridStart = addDays(first, -firstCol(first, sun));
  const { read } = useEvents(gridStart, addDays(gridStart, 42), true);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of read?.events ?? []) for (const d of daysOf(e)) m.set(d, (m.get(d) ?? 0) + 1);
    return m;
  }, [read]);
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const rows = days[35].slice(0, 7) === first.slice(0, 7) ? 6 : 5;
  return <section className="v2-cal-month" aria-label={`${monthName(first)} at a glance`}>
    <div className="v2-cal-month-head">
      <b>{monthName(first)}</b>
      <span>
        <button type="button" className="v2-icon-btn" aria-label={t("Previous month", "이전 달")} onClick={() => setFirst(f => shiftMonth(f, -1))}><CaretLeft size={14} weight="bold" aria-hidden="true" /></button>
        {first !== monthStart(today) && <button type="button" className="v2-cal-month-today" onClick={() => setFirst(monthStart(today))}>{t("Today", "오늘")}</button>}
        <button type="button" className="v2-icon-btn" aria-label={t("Next month", "다음 달")} onClick={() => setFirst(f => shiftMonth(f, 1))}><CaretRight size={14} weight="bold" aria-hidden="true" /></button>
      </span>
    </div>
    <div className="v2-cal-month-grid" role="grid" aria-readonly="true">
      {(names => sun ? [names[6], ...names.slice(0, 6)] : names)(dateLocale() === "ko-KR" ? WEEK_KO : WEEK_EN).map(d => <span key={d} className="v2-cal-month-dow" aria-hidden="true">{d.slice(0, 2)}</span>)}
      {days.slice(0, rows * 7).map(d => {
        const n = counts.get(d) ?? 0, outside = d.slice(0, 7) !== first.slice(0, 7);
        return <Link key={d} href={`/calendar?date=${d}&view=day`} className="v2-cal-month-day v2-num" data-today={d === today || undefined} data-outside={outside || undefined} data-weekend={dow(d) >= 5 || undefined} data-tone={holidayOn(d) ? "holiday" : new Date(`${d}T00:00:00Z`).getUTCDay() === 0 ? "sun" : new Date(`${d}T00:00:00Z`).getUTCDay() === 6 ? "sat" : undefined} aria-label={`${dayLabel(d)}${holidayOn(d) ? ` · ${holidayOn(d)}` : ""}${n ? `, ${n} ${n === 1 ? "event" : "events"}` : ""}${d === today ? ", today" : ""}`}>
          {Number(d.slice(8))}
          <span className="v2-cal-month-dots" aria-hidden="true">{Array.from({ length: Math.min(n, 3) }, (_, i) => <i key={i} />)}</span>
        </Link>;
      })}
    </div>
  </section>;
}

function ComingUp({ today }: { today: string }) {
  const from = addDays(today, 1), to = addDays(today, 8);
  const { read, failed } = useEvents(from, to, true);
  const groups = useMemo(() => {
    const byDay = new Map<string, GoogleEvent[]>();
    for (const e of read?.events ?? []) for (const d of daysOf(e)) if (d >= from && d < to) byDay.set(d, [...(byDay.get(d) ?? []), e]);
    // At most 12 events in total, earliest days first.
    const out: (readonly [string, GoogleEvent[]])[] = [];
    let total = 0;
    for (const [d, list] of [...byDay.entries()].sort(([x], [y]) => x.localeCompare(y))) {
      if (total >= 12) break;
      const items = list.sort((x, y) => Number(y.allDay) - Number(x.allDay) || Date.parse(x.start) - Date.parse(y.start)).slice(0, 12 - total);
      total += items.length;
      out.push([d, items] as const);
    }
    return out;
  }, [read, from, to]);
  return <section className="v2-cal-coming" aria-labelledby="coming-h">
    <h3 id="coming-h" className="v2-cal-coming-h"><ClockCountdown size={14} weight="duotone" aria-hidden="true" />Coming up · next 7 days</h3>
    {failed ? <p className="v2-meta">Couldn’t load upcoming events.</p>
      : !read ? <p className="v2-meta" role="status">Loading…</p>
      : !read.connected ? <p className="v2-meta">Calendar not connected.</p>
      : groups.length === 0 ? <p className="v2-meta">Nothing scheduled for the next 7 days.</p>
      : <ol className="v2-cal-coming-days">{groups.map(([d, items]) => {
        return <li key={d}>
          <Link href={`/calendar?date=${d}&view=day`} className="v2-cal-coming-day"><b>{d === from ? "Tomorrow" : dayLabel(d).split(",")[0]}</b><span className="v2-num">{dayLabel(d).split(", ")[1]}</span></Link>
          <ul>{items.map(e => <li key={`${e.calendarId ?? "primary"}:${e.eventId}:${d}`}><Link href={`/calendar?date=${d}&view=day&event=${encodeURIComponent(e.eventId)}`} className="v2-cal-coming-event" data-allday={e.allDay || undefined}>
            <span className="v2-cal-coming-time v2-num">{e.allDay ? "All day" : kstDay(e.start) === d ? hhmm(e.start) : "Cont."}</span>
            <span className="v2-cal-coming-title">{e.title || "(No title)"}</span>
          </Link></li>)}</ul>
        </li>;
      })}</ol>}
    <Link href={`/calendar?date=${from}&view=week`} className="v2-cal-coming-all">Open calendar<CaretRight size={11} weight="bold" aria-hidden="true" /></Link>
  </section>;
}
