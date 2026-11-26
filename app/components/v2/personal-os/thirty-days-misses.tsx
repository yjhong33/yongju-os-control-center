"use client";
import { useEffect, useState } from "react";
import { Clock, Question } from "@phosphor-icons/react/ssr";
import { thirtyDaysApi, type MissCause, type ThirtyDayItem, type ThirtyDayMiss } from "./thirty-days-data";

/**
 * Why a day was missed (C3, 2026-11-26, owner decisions A1/N10 in docs/contracts/thirty-days-day30-and-project-progress.md).
 * On a closed day, each item not done gets up to three cause chips and one optional line; a tap saves at once, the line on
 * blur. Shown only when the server returns `miss` (an older server leaves the panel out). Marking the item done on that
 * day clears its reason on the server.
 */
export const CAUSES: Array<[MissCause, string]> = [["tired", "피곤"], ["overtime", "야근"], ["plans", "약속"], ["forgot", "잊음"], ["environment", "환경"], ["other", "기타"]];
const causeLabel = (c: MissCause) => CAUSES.find(([k]) => k === c)?.[1] ?? c;

export function MissPanel({ projectId, date, items, onSaved }: { projectId: string; date: string; items: ThirtyDayItem[]; onSaved: (itemId: string, miss: ThirtyDayMiss | null) => void }) {
  const missed = items.filter(item => !item.done && item.miss !== undefined);
  if (!missed.length) return null;
  return <section className="v2-panel v2-30d-panel v2-30d-miss" aria-labelledby="miss-title">
    <div className="v2-30d-section-head"><h2 id="miss-title" className="v2-30d-h2"><span className="v2-30d-ico" data-tone="amber" aria-hidden="true"><Question size={15} weight="duotone" /></span>놓친 이유<span className="v2-30d-pill v2-num">{missed.length}</span></h2></div>
    <ul className="v2-30d-miss-list">{missed.map(item => <MissRow key={`${item.id}:${date}`} projectId={projectId} date={date} item={item} onSaved={onSaved} />)}</ul>
  </section>;
}

function MissRow({ projectId, date, item, onSaved }: { projectId: string; date: string; item: ThirtyDayItem; onSaved: (itemId: string, miss: ThirtyDayMiss | null) => void }) {
  const [causes, setCauses] = useState<MissCause[]>(item.miss?.causes ?? []);
  const [note, setNote] = useState(item.miss?.note ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const save = async (next: ThirtyDayMiss) => {
    setState("saving");
    try { await thirtyDaysApi.miss(projectId, date, item.id, next); setState("saved"); onSaved(item.id, next.causes.length || next.note ? next : null); }
    catch { setState("error"); }
  };
  const toggle = (c: MissCause) => {
    const next = causes.includes(c) ? causes.filter(x => x !== c) : causes.length >= 3 ? causes : [...causes, c];
    if (next === causes) return;
    setCauses(next); void save({ causes: next, note: note.trim() || null });
  };
  return <li className="v2-30d-miss-row" aria-busy={state === "saving" || undefined}>
    <span className="v2-30d-miss-label" lang="ko">{item.label}{state === "saved" && <span className="v2-30d-miss-ok">저장됨</span>}{state === "error" && <span className="v2-danger-text" role="alert"> 저장하지 못했어요</span>}</span>
    <span className="v2-30d-miss-chips" role="group" aria-label={`${item.label} 놓친 이유`}>{CAUSES.map(([key, label]) =>
      <button key={key} type="button" className="v2-30d-chip" aria-pressed={causes.includes(key)} disabled={!causes.includes(key) && causes.length >= 3} onClick={() => toggle(key)}>{label}</button>)}</span>
    <input className="v2-control v2-30d-miss-note" value={note} maxLength={140} placeholder="한 줄 메모" aria-label={`${item.label} 메모`}
      onChange={e => setNote(e.target.value)} onBlur={() => { if ((note.trim() || null) !== (item.miss?.note ?? null)) void save({ causes, note: note.trim() || null }); }} />
  </li>;
}

/** Insights (C4): top reasons (after 3 picks) and the usual check time per item. Hidden on an older server. */
export function ObservationsPanel({ projectId, refreshKey }: { projectId: string; refreshKey?: number }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof thirtyDaysApi.observations>> | null>(null);
  useEffect(() => { let alive = true; thirtyDaysApi.observations(projectId).then(d => { if (alive) setData(d); }, () => { if (alive) setData(null); }); return () => { alive = false; }; }, [projectId, refreshKey]);
  if (!data) return null;
  const top = (data.causeSelections ?? 0) >= 3 ? (data.topCauses ?? []).slice(0, 3) : [];
  const times = (data.items ?? []).filter(i => i.medianCheckTime && (i.checkTimeSamples ?? 0) >= 3);
  if (!top.length && !times.length) return null;
  return <section className="v2-panel v2-30d-panel" aria-labelledby="ins-observe">
    <div className="v2-30d-section-head"><h2 id="ins-observe" className="v2-30d-h2"><span className="v2-30d-ico" data-tone="amber" aria-hidden="true"><Clock size={15} weight="duotone" /></span>놓친 이유 · 체크 시각</h2></div>
    {top.length > 0 && <div className="v2-30d-miss-top">{top.map((c, i) => <span key={c.cause} className="v2-30d-pill v2-num" data-rank={i + 1}>{`${causeLabel(c.cause)} ${c.count}회`}</span>)}</div>}
    {times.length > 0 && <ul className="v2-30d-times">{times.map(i => <li key={i.itemId ?? i.id}><span lang="ko">{i.label}</span><b className="v2-num">{i.medianCheckTime}</b></li>)}</ul>}
  </section>;
}
