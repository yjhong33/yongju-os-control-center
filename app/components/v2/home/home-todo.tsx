"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CaretRight, Check, ListChecks } from "@phosphor-icons/react/ssr";
import { thirtyDaysApi, type ThirtyDayItem } from "../personal-os/thirty-days-data";
import { notifyThirtyDaysChanged } from "./thirty-days-home-card";

// Intended Korean (user request 2026-11-12): the 30 Days to-do on Home uses the same Korean as its record screen.
type Data = { projectId: string; date: string; dayNumber: number; totalDays: number; items: ThirtyDayItem[] };

// Speed (user report 2026-11-12: 오늘 할 일 appeared noticeably late). Two reads in a row (active → day) used to start only
// after Home's own reads had finished and Home had rendered. Now (1) home-deferred starts them with Home's first reads,
// and (2) today's last known list is shown at once from this device and replaced by the server's answer.
const CACHE = "yj-home-todo";
const kstToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
async function fetchTodo(): Promise<Data | null> {
  try {
    const active = await thirtyDaysApi.active();
    const { startDate, endDate, id } = active.experiment;
    if (active.date < startDate || active.date > endDate) return null;
    const day = await thirtyDaysApi.day(id, active.date);
    return { projectId: id, date: day.date, dayNumber: day.experiment.dayNumber, totalDays: day.experiment.totalDays, items: day.items };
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
  try { const d = JSON.parse(localStorage.getItem(CACHE) ?? "null") as Data | null; return d && d.date === kstToday() && Array.isArray(d.items) ? d : null; } catch { return null; }
}
function writeCache(d: Data | null) { try { if (d) localStorage.setItem(CACHE, JSON.stringify(d)); else localStorage.removeItem(CACHE); } catch { /* optional */ } }

/**
 * Home "오늘 할 일" (user request 2026-11-12): today's 30 Days to-do items, checked in one tap without leaving Home.
 * Same contract as the record screen (PUT /api/life/30days/items/:id/checks/:date), optimistic per item, rolled back on
 * failure. Hidden when there is no experiment or today is outside its period (the record screen explains those states).
 */
export default function HomeTodo() {
  const [data, setData] = useState<Data | null>(readCache);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const pager = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    try {
      const next = await (takePrimed() ?? fetchTodo());
      setData(next); writeCache(next); setFailed(false);
    } catch { setFailed(true); setData(null); }
  }, []);
  // Keep this device's copy in step with checks made here.
  useEffect(() => { if (data) writeCache(data); }, [data]);
  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    const refresh = () => { void load(); };
    window.addEventListener("yongju-private-refresh", refresh);
    return () => { window.clearTimeout(timer); window.removeEventListener("yongju-private-refresh", refresh); };
  }, [load]);

  const toggle = async (item: ThirtyDayItem) => {
    if (!data || pending.has(item.id)) return;
    const next = !item.done;
    const flip = (done: boolean) => setData(d => d ? { ...d, items: d.items.map(row => row.id === item.id ? { ...row, done } : row) } : d);
    flip(next); setError(null);
    setPending(s => new Set(s).add(item.id));
    try { await thirtyDaysApi.check(item.id, data.date, next); notifyThirtyDaysChanged(); }
    catch { flip(item.done); setError(`‘${item.label}’을 저장하지 못했어요. 다시 눌러 주세요.`); }
    finally { setPending(s => { const c = new Set(s); c.delete(item.id); return c; }); }
  };

  if (failed) return <section className="v2-home-sec v2-home-todo" aria-labelledby="todo-h"><TodoHead done={0} total={0} /><p className="v2-home-todo-hint" role="alert">할 일을 불러오지 못했어요. <button type="button" className="v2-link-btn" onClick={() => { setFailed(false); void load(); }}>다시 시도</button></p></section>;
  if (!data || data.items.length === 0) return null;
  const done = data.items.filter(item => item.done).length;
  const todoPages = Array.from({ length: Math.ceil(data.items.length / 6) }, (_, i) => data.items.slice(i * 6, (i + 1) * 6));
  return <section className="v2-home-sec v2-home-todo" aria-labelledby="todo-h">
    <TodoHead done={done} total={data.items.length} day={data.dayNumber} totalDays={data.totalDays} />
    <span className="v2-home-todo-bar" aria-hidden="true"><i style={{ transform: `scaleX(${data.items.length ? done / data.items.length : 0})` }} /></span>
    {todoPages.length <= 1 ? <ul className="v2-home-todo-list">{data.items.map(item => <li key={item.id}>
      <button type="button" className="v2-home-todo-item" aria-pressed={item.done} aria-busy={pending.has(item.id) || undefined} onClick={() => void toggle(item)}>
        <span className="v2-home-todo-box" aria-hidden="true">{item.done && <Check size={11} weight="bold" />}</span>
        <span className="v2-home-todo-label" lang="ko">{item.label}</span>
      </button>
    </li>)}</ul>
      : <>
        {/* More than six: pages of six that slide sideways (user request 2026-11-12), like the 30 Days screen. */}
        <div ref={pager} className="v2-home-todo-pages" data-no-swipe="" aria-label="오늘 할 일, 옆으로 넘겨 보기"
          onScroll={event => { const el = event.currentTarget; const next = Math.round(el.scrollLeft / Math.max(1, el.clientWidth)); if (next !== page) setPage(next); }}>
          {todoPages.map((items, index) => <ul key={index} className="v2-home-todo-list v2-home-todo-page" aria-label={`${index + 1}/${todoPages.length}쪽`}>{items.map(item => <li key={item.id}>
      <button type="button" className="v2-home-todo-item" aria-pressed={item.done} aria-busy={pending.has(item.id) || undefined} onClick={() => void toggle(item)}>
        <span className="v2-home-todo-box" aria-hidden="true">{item.done && <Check size={11} weight="bold" />}</span>
        <span className="v2-home-todo-label" lang="ko">{item.label}</span>
      </button>
    </li>)}</ul>)}
        </div>
        <div className="v2-30d-page-dots" role="group" aria-label="할 일 쪽 이동">{todoPages.map((_, index) => <button key={index} type="button" aria-label={`${index + 1}쪽`} aria-current={index === page || undefined}
          onClick={() => { const el = pager.current; if (el) el.scrollTo({ left: index * el.clientWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }}><span aria-hidden="true" /></button>)}</div>
      </>}
    {error && <p className="v2-home-todo-hint" role="alert">{error}</p>}
  </section>;
}

function TodoHead({ done, total, day, totalDays }: { done: number; total: number; day?: number; totalDays?: number }) {
  return <div className="v2-home-sec-head">
    <h2 id="todo-h" className="v2-section-label v2-sec-title"><span className="v2-sec-glyph" data-tone="teal" aria-hidden="true"><ListChecks size={16} weight="duotone" /></span>오늘 할 일{total > 0 && <span className="v2-home-todo-count v2-num" aria-label={`${total}개 중 ${done}개 완료`}><b>{done}</b>/{total}</span>}</h2>
    <Link href="/projects/30days" className="v2-home-todo-link">{day ? <span className="v2-num">Day {day}{totalDays ? `/${totalDays}` : ""}</span> : "30 Days"}<CaretRight size={12} weight="bold" aria-hidden="true" /></Link>
  </div>;
}
