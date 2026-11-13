"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { CaretLeft, CaretRight, Check, ListChecks } from "@phosphor-icons/react/ssr";
import { addDays } from "@/lib/personal-os/model.mjs";
import { thirtyDaysApi, type ThirtyDayItem } from "../personal-os/thirty-days-data";
import { notifyThirtyDaysChanged } from "./thirty-days-home-card";

// Intended Korean (user request 2026-11-12): the 30 Days to-do on Home uses the same Korean as its record screen.
type Data = { projectId: string; date: string; today: string; startDate: string; dayNumber: number; totalDays: number; items: ThirtyDayItem[] };

// Speed (user report 2026-11-12: 오늘 할 일 appeared noticeably late). Two reads in a row (active → day) used to start only
// after Home's own reads had finished and Home had rendered. Now (1) home-deferred starts them with Home's first reads,
// and (2) today's last known list is shown at once from this device and replaced by the server's answer.
const CACHE = "yj-home-todo";
const PAGE = 6;
const kstToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
async function fetchTodo(): Promise<Data | null> {
  try {
    const active = await thirtyDaysApi.active();
    const { startDate, endDate, id } = active.experiment;
    if (active.date < startDate || active.date > endDate) return null;
    const day = await thirtyDaysApi.day(id, active.date);
    return { projectId: id, date: day.date, today: active.date, startDate, dayNumber: day.experiment.dayNumber, totalDays: day.experiment.totalDays, items: day.items };
  } catch (e) { if ((e as { status?: number }).status === 404) return null; throw e; }
}
let primed: { at: number; promise: Promise<Data | null> } | null = null;
/** Called by home-deferred while Home's code downloads. Used once, and only while fresh. */
export function primeHomeTodo() {
  if (primed) return;
  const promise = fetchTodo(); promise.catch(() => { /* the screen retries and shows the error */ });
  primed = { at: Date.now(), promise };
}
const takePrimed = () => { const p = primed && Date.now() - primed.at < 20_000 ? primed.promise : null; primed = null; return p; };
function readCache(): Data | null {
  try { const d = JSON.parse(localStorage.getItem(CACHE) ?? "null") as Data | null; return d && d.date === kstToday() && d.today === d.date && Array.isArray(d.items) ? d : null; } catch { return null; }
}
function writeCache(d: Data | null) { try { if (d) localStorage.setItem(CACHE, JSON.stringify(d)); else localStorage.removeItem(CACHE); } catch { /* optional */ } }

const dayTitle = (date: string, today: string) => {
  if (date === today) return "오늘 할 일";
  if (date === addDays(today, -1)) return "어제 할 일";
  const [, m, d] = date.split("-").map(Number);
  const wd = "일월화수목금토"[new Date(`${date}T12:00:00+09:00`).getUTCDay()];
  return `${m}월 ${d}일 (${wd})`;
};

/**
 * Home "오늘 할 일" (user requests 2026-11-12): the 30 Days to-do items, checked in one tap without leaving Home.
 * One horizontal gesture runs through pages and days: swipe left for the next page of six, then the next day; swipe right
 * for the previous page, then the previous day (back to the experiment's start; never past today). ‹ › buttons do the
 * same without the gesture. Today and yesterday can be checked (the record screen's rule); older days are read-only.
 */
export default function HomeTodo() {
  const [today, setToday] = useState<Data | null>(readCache);
  const [days, setDays] = useState<Record<string, Data>>({});
  const [view, setView] = useState<string | null>(null); // null = today
  const [page, setPage] = useState(0);
  const [enter, setEnter] = useState<"next" | "prev" | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(0);
  const g = useRef<{ x: number; y: number; lock: "x" | "y" | null } | null>(null);

  const load = useCallback(async () => {
    try {
      const next = await (takePrimed() ?? fetchTodo());
      setToday(next); writeCache(next); setFailed(false);
    } catch { setFailed(true); setToday(null); }
  }, []);
  useEffect(() => { if (today) writeCache(today); }, [today]);
  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    const refresh = () => { void load(); setDays({}); };
    window.addEventListener("yongju-private-refresh", refresh);
    return () => { window.clearTimeout(timer); window.removeEventListener("yongju-private-refresh", refresh); };
  }, [load]);

  const viewDate = view ?? today?.date ?? null;
  const data = !today || !viewDate ? null : viewDate === today.date ? today : days[viewDate] ?? null;
  // Another day is read on demand and kept for this visit.
  useEffect(() => {
    if (!today || !view || view === today.date || days[view]) return;
    let alive = true;
    thirtyDaysApi.day(today.projectId, view).then(day => {
      if (alive) setDays(map => ({ ...map, [view]: { ...today, date: day.date, dayNumber: day.experiment.dayNumber, items: day.items } }));
    }).catch(() => { if (alive) setError("그날 기록을 불러오지 못했어요."); });
    return () => { alive = false; };
  }, [today, view, days]);

  const pages = data ? Math.max(1, Math.ceil(data.items.length / PAGE)) : 1;
  const canPrevDay = Boolean(today && viewDate && viewDate > today.startDate);
  const canNextDay = Boolean(today && viewDate && viewDate < today.today);
  const goDay = (dir: 1 | -1) => {
    if (!today || !viewDate) return;
    const next = addDays(viewDate, dir);
    if ((dir < 0 && !canPrevDay) || (dir > 0 && !canNextDay)) return;
    setError(null); setView(next === today.date ? null : next); setPage(dir > 0 ? 0 : -1); setEnter(dir > 0 ? "next" : "prev");
  };
  const step = (dir: 1 | -1) => {
    const current = page < 0 ? pages - 1 : page;
    if (dir > 0 && current < pages - 1) { setPage(current + 1); setEnter("next"); return; }
    if (dir < 0 && current > 0) { setPage(current - 1); setEnter("prev"); return; }
    goDay(dir);
  };

  const editable = Boolean(today && viewDate && (viewDate === today.today || viewDate === addDays(today.today, -1)));
  const toggle = async (item: ThirtyDayItem) => {
    if (!data || !editable || pending.has(item.id)) return;
    const next = !item.done, date = data.date;
    const flip = (done: boolean) => {
      const apply = (d: Data) => ({ ...d, items: d.items.map(row => row.id === item.id ? { ...row, done } : row) });
      if (today && date === today.date) setToday(d => d ? apply(d) : d); else setDays(map => map[date] ? { ...map, [date]: apply(map[date]) } : map);
    };
    flip(next); setError(null);
    setPending(s => new Set(s).add(item.id));
    try { await thirtyDaysApi.check(item.id, date, next); notifyThirtyDaysChanged(); }
    catch { flip(item.done); setError(`‘${item.label}’을 저장하지 못했어요. 다시 눌러 주세요.`); }
    finally { setPending(s => { const c = new Set(s); c.delete(item.id); return c; }); }
  };

  // Horizontal swipe over the list: pages first, then days. Vertical scrolling stays with the page.
  const down = (event: ReactPointerEvent<HTMLDivElement>) => { if (event.pointerType === "mouse" && event.button !== 0) return; g.current = { x: event.clientX, y: event.clientY, lock: null }; };
  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const s = g.current; if (!s) return;
    const dx = event.clientX - s.x, dy = event.clientY - s.y;
    if (!s.lock) { if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return; s.lock = Math.abs(dx) > Math.abs(dy) * 1.4 ? "x" : "y"; if (s.lock === "x") event.currentTarget.setPointerCapture(event.pointerId); }
    if (s.lock === "x") setDrag(dx * 0.6);
  };
  const up = (event: ReactPointerEvent<HTMLDivElement>) => {
    const s = g.current; g.current = null;
    const dx = s?.lock === "x" ? event.clientX - s.x : 0;
    setDrag(0);
    if (Math.abs(dx) > 48) step(dx < 0 ? 1 : -1);
  };

  if (failed) return <section className="v2-home-sec v2-home-todo" aria-labelledby="todo-h"><div className="v2-home-sec-head"><h2 id="todo-h" className="v2-section-label v2-sec-title">오늘 할 일</h2></div><p className="v2-home-todo-hint" role="alert">할 일을 불러오지 못했어요. <button type="button" className="v2-link-btn" onClick={() => { setFailed(false); void load(); }}>다시 시도</button></p></section>;
  if (!today || today.items.length === 0 || !viewDate) return null;
  const shown = data;
  const items = shown?.items ?? [];
  const done = items.filter(item => item.done).length;
  const current = page < 0 ? pages - 1 : Math.min(page, pages - 1);
  const pageItems = items.slice(current * PAGE, (current + 1) * PAGE);
  const isToday = viewDate === today.today;

  return <section className="v2-home-sec v2-home-todo" aria-labelledby="todo-h" data-past={!isToday || undefined}>
    <div className="v2-home-sec-head">
      <h2 id="todo-h" className="v2-section-label v2-sec-title"><span className="v2-sec-glyph" data-tone="teal" aria-hidden="true"><ListChecks size={16} weight="duotone" /></span>
        <span aria-live="polite">{dayTitle(viewDate, today.today)}</span>{shown && items.length > 0 && <span className="v2-home-todo-count v2-num" aria-label={`${items.length}개 중 ${done}개 완료`}><b>{done}</b>/{items.length}</span>}</h2>
      <span className="v2-home-todo-nav">
        <button type="button" className="v2-home-todo-arrow" aria-label="이전 날" disabled={!canPrevDay && current === 0} onClick={() => step(-1)}><CaretLeft size={14} weight="bold" aria-hidden="true" /></button>
        {!isToday && <button type="button" className="v2-home-todo-today" onClick={() => { setView(null); setPage(0); setEnter("next"); setError(null); }}>오늘</button>}
        <button type="button" className="v2-home-todo-arrow" aria-label="다음 날" disabled={!canNextDay && current >= pages - 1} onClick={() => step(1)}><CaretRight size={14} weight="bold" aria-hidden="true" /></button>
        <Link href="/projects/30days" className="v2-home-todo-link"><span className="v2-num">Day {shown?.dayNumber ?? today.dayNumber}/{today.totalDays}</span></Link>
      </span>
    </div>
    <span className="v2-home-todo-bar" aria-hidden="true"><i style={{ transform: `scaleX(${items.length ? done / items.length : 0})` }} /></span>
    <div className="v2-home-todo-stage" data-no-swipe="" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { g.current = null; setDrag(0); }}>
      {!shown ? <div className="v2-home-todo-loading" aria-busy="true"><span className="v2-sr-only" role="status">불러오는 중…</span></div>
        : <ul key={`${viewDate}-${current}`} className="v2-home-todo-list" data-enter={enter ?? undefined} style={drag ? { transform: `translateX(${drag}px)`, transition: "none" } : undefined}>
          {pageItems.map(item => <li key={item.id}>
            <button type="button" className="v2-home-todo-item" aria-pressed={item.done} aria-busy={pending.has(item.id) || undefined} disabled={!editable} onClick={() => void toggle(item)}>
              <span className="v2-home-todo-box" aria-hidden="true">{item.done && <Check size={11} weight="bold" />}</span>
              <span className="v2-home-todo-label" lang="ko">{item.label}</span>
            </button>
          </li>)}
        </ul>}
    </div>
    {pages > 1 && <div className="v2-30d-page-dots" role="group" aria-label="할 일 쪽 이동">{Array.from({ length: pages }, (_, index) => <button key={index} type="button" aria-label={`${index + 1}쪽`} aria-current={index === current || undefined}
      onClick={() => { setEnter(index > current ? "next" : "prev"); setPage(index); }}><span aria-hidden="true" /></button>)}</div>}
    {!editable && shown && <p className="v2-home-todo-hint">지난 기록은 보기만 할 수 있어요. 오늘과 어제만 체크할 수 있어요.</p>}
    {error && <p className="v2-home-todo-hint" role="alert">{error}</p>}
  </section>;
}
