"use client";
import { useEffect, useRef, useState } from "react";
import { CaretRight, NotePencil } from "@phosphor-icons/react/ssr";
import { addDays } from "@/lib/personal-os/model.mjs";
import { thirtyDaysApi, type ThirtyDayView } from "./thirty-days-data";

// Intended Korean (user request 2026-11-15): Insights shows the day reflections written so far.
type Entry = { date: string; day: number; body: string };
type State = { kind: "idle" } | { kind: "loading" } | { kind: "error" } | { kind: "ready"; entries: Entry[] };

const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
const label = (date: string) => `${Number(date.slice(5, 7))}.${Number(date.slice(8, 10))} (${WEEKDAY[new Date(`${date}T00:00:00Z`).getUTCDay()]})`;
const PARALLEL = 5;

/**
 * 회고 모아보기. No list endpoint exists yet, so this reads the existing day endpoint once per elapsed day — only when the
 * section scrolls into view, five at a time (proposed GET …/reflections in docs/contracts/personal-os.md would replace it).
 * The day shown in the log is taken from `view`, so an edit there appears here without another read.
 */
export default function ThirtyDaysReflections({ view, today, from, refreshKey, onOpenDay }: { view: ThirtyDayView; today: string; from: string | null; refreshKey: number; onOpenDay: (date: string) => void }) {
  const { experiment } = view;
  const [state, setState] = useState<State>({ kind: "idle" });
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const section = useRef<HTMLElement | null>(null);
  const wanted = useRef(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = section.current; if (!el) return;
    if (typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { setVisible(true); io.disconnect(); } }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    const last = today < experiment.endDate ? today : experiment.endDate;
    const dates: string[] = [];
    for (let d = experiment.startDate; d <= last; d = addDays(d, 1)) dates.push(d);
    if (!wanted.current) setState({ kind: "loading" });
    wanted.current = true;
    (async () => {
      const found: Entry[] = [];
      try {
        for (let i = 0; i < dates.length; i += PARALLEL) {
          const batch = await Promise.all(dates.slice(i, i + PARALLEL).map(date => thirtyDaysApi.day(experiment.id, date)));
          for (const day of batch) if (day.reflection.body.trim()) found.push({ date: day.date, day: day.experiment.dayNumber, body: day.reflection.body });
        }
        if (alive) setState({ kind: "ready", entries: found.sort((a, b) => b.date.localeCompare(a.date)) });
      } catch { if (alive) setState(s => s.kind === "ready" ? s : { kind: "error" }); }
    })();
    return () => { alive = false; };
  }, [visible, refreshKey, experiment.id, experiment.startDate, experiment.endDate, today]);

  // The log's current day wins over what was read (it may have just been edited).
  const entries = state.kind === "ready" ? [
    ...state.entries.filter(e => e.date !== view.date),
    ...(view.reflection.body.trim() ? [{ date: view.date, day: view.experiment.dayNumber, body: view.reflection.body }] : []),
  ].filter(e => !from || e.date >= from).sort((a, b) => b.date.localeCompare(a.date)) : [];

  return <section ref={section} className="v2-panel v2-30d-panel" aria-labelledby="ins-notes" aria-busy={state.kind === "loading" || undefined}>
    <div className="v2-30d-section-head"><h2 id="ins-notes" className="v2-30d-h2"><span className="v2-30d-ico" data-tone="amber" aria-hidden="true"><NotePencil size={15} weight="duotone" /></span>회고 모아보기</h2>
      {state.kind === "ready" && <span className="v2-30d-sub v2-num">{entries.length}일</span>}</div>
    {(state.kind === "idle" || state.kind === "loading") && <div className="v2-30d-notes-skel" aria-hidden="true"><span /><span /></div>}
    {state.kind === "error" && <p className="v2-30d-hint" role="alert">회고를 불러오지 못했어요. <button type="button" className="v2-link-btn" onClick={() => { wanted.current = false; setVisible(false); window.setTimeout(() => setVisible(true), 0); }}>다시 시도</button></p>}
    {state.kind === "ready" && entries.length === 0 && <p className="v2-30d-hint">{from ? "이 기간에 남긴 회고가 없어요." : "아직 남긴 회고가 없어요. 기록 탭 맨 아래나 홈의 할 일 카드에서 쓸 수 있어요."}</p>}
    {entries.length > 0 && <ol className="v2-30d-notes">{entries.map(entry => {
      const long = entry.body.length > 120 || entry.body.split("\n").length > 4, expanded = open.has(entry.date);
      return <li key={entry.date} className="v2-30d-note">
        <button type="button" className="v2-30d-note-date" onClick={() => onOpenDay(entry.date)} aria-label={`${label(entry.date)} 기록 보기`}>
          <span className="v2-num">{label(entry.date)}</span><span className="v2-30d-note-day v2-num">Day {entry.day}</span><CaretRight size={12} weight="bold" aria-hidden="true" />
        </button>
        <p className="v2-30d-note-body" lang="ko" data-clamped={long && !expanded || undefined}>{entry.body}</p>
        {long && <button type="button" className="v2-link-btn v2-30d-note-more" aria-expanded={expanded} onClick={() => setOpen(s => { const n = new Set(s); if (n.has(entry.date)) n.delete(entry.date); else n.add(entry.date); return n; })}>{expanded ? "접기" : "더 보기"}</button>}
      </li>;
    })}</ol>}
  </section>;
}
