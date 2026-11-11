"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CaretRight, Check, ListChecks } from "@phosphor-icons/react/ssr";
import { thirtyDaysApi, type ThirtyDayItem } from "../personal-os/thirty-days-data";
import { notifyThirtyDaysChanged } from "./thirty-days-home-card";

// Intended Korean (user request 2026-11-12): the 30 Days to-do on Home uses the same Korean as its record screen.
type Data = { projectId: string; date: string; dayNumber: number; totalDays: number; items: ThirtyDayItem[] };

/**
 * Home "오늘 할 일" (user request 2026-11-12): today's 30 Days to-do items, checked in one tap without leaving Home.
 * Same contract as the record screen (PUT /api/life/30days/items/:id/checks/:date), optimistic per item, rolled back on
 * failure. Hidden when there is no experiment or today is outside its period (the record screen explains those states).
 */
export default function HomeTodo() {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const active = await thirtyDaysApi.active();
      const { startDate, endDate, id } = active.experiment;
      if (active.date < startDate || active.date > endDate) { setData(null); return; }
      const day = await thirtyDaysApi.day(id, active.date);
      setData({ projectId: id, date: day.date, dayNumber: day.experiment.dayNumber, totalDays: day.experiment.totalDays, items: day.items });
      setFailed(false);
    } catch (e) { if ((e as { status?: number }).status !== 404) setFailed(true); setData(null); }
  }, []);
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
  return <section className="v2-home-sec v2-home-todo" aria-labelledby="todo-h">
    <TodoHead done={done} total={data.items.length} day={data.dayNumber} totalDays={data.totalDays} />
    <span className="v2-home-todo-bar" aria-hidden="true"><i style={{ transform: `scaleX(${data.items.length ? done / data.items.length : 0})` }} /></span>
    <ul className="v2-home-todo-list">{data.items.map(item => <li key={item.id}>
      <button type="button" className="v2-home-todo-item" aria-pressed={item.done} aria-busy={pending.has(item.id) || undefined} onClick={() => void toggle(item)}>
        <span className="v2-home-todo-box" aria-hidden="true">{item.done && <Check size={11} weight="bold" />}</span>
        <span className="v2-home-todo-label" lang="ko">{item.label}</span>
      </button>
    </li>)}</ul>
    {error && <p className="v2-home-todo-hint" role="alert">{error}</p>}
  </section>;
}

function TodoHead({ done, total, day, totalDays }: { done: number; total: number; day?: number; totalDays?: number }) {
  return <div className="v2-home-sec-head">
    <h2 id="todo-h" className="v2-section-label v2-sec-title"><span className="v2-sec-glyph" data-tone="teal" aria-hidden="true"><ListChecks size={16} weight="duotone" /></span>오늘 할 일{total > 0 && <span className="v2-home-todo-count v2-num" aria-label={`${total}개 중 ${done}개 완료`}><b>{done}</b>/{total}</span>}</h2>
    <Link href="/projects/30days" className="v2-home-todo-link">{day ? <span className="v2-num">Day {day}{totalDays ? `/${totalDays}` : ""}</span> : "30 Days"}<CaretRight size={12} weight="bold" aria-hidden="true" /></Link>
  </div>;
}
