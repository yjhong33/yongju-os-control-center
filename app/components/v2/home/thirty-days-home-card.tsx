"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ChevronRight, RefreshCw } from "lucide-react";
import { addDays } from "@/lib/personal-os/model.mjs";
import { clampToPeriod, thirtyDaysApi, type ThirtyDayView } from "../personal-os/thirty-days-data";

type State = { kind: "loading" } | { kind: "missing" } | { kind: "error"; message: string } | { kind: "ready"; data: ThirtyDayView; todayDay: number };

export default function ThirtyDaysHomeCard() {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [starting, setStarting] = useState(false);
  const load = useCallback(async () => {
    try {
      const active = await thirtyDaysApi.active();
      const { startDate, endDate } = active.experiment;
      setState({ kind: "ready", todayDay: active.experiment.dayNumber, data: await thirtyDaysApi.day(active.experiment.id, clampToPeriod(active.date, startDate, endDate, addDays)) });
    } catch (error) {
      if ((error as { status?: number }).status === 404) setState({ kind: "missing" });
      else setState({ kind: "error", message: error instanceof Error ? error.message : "Could not load the project." });
    }
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);

  const start = async () => {
    if (starting) return;
    setStarting(true);
    try {
      const projectId = await thirtyDaysApi.bootstrap();
      await thirtyDaysApi.day(projectId);
      router.push("/projects/30days");
    } catch (error) {
      setState({ kind: "error", message: error instanceof Error ? error.message : "Could not start the project." });
    } finally { setStarting(false); }
  };

  if (state.kind === "loading") return <div className="v2-panel v2-pos-entry v2-30d-home-card" aria-busy="true"><span className="v2-skel v2-30d-home-skel" /><span className="v2-skel v2-30d-home-skel-short" /></div>;
  if (state.kind === "error") return <section className="v2-panel v2-pos-entry v2-30d-home-card" aria-label="30 Days Project"><span className="v2-row-main"><b className="v2-row-title">Could not load the project</b><span className="v2-meta">{state.message}</span></span><button type="button" className="v2-icon-btn" aria-label="Reload 30 Days Project" onClick={() => { setState({ kind: "loading" }); void load(); }}><RefreshCw size={17} aria-hidden="true" /></button></section>;
  if (state.kind === "missing") return <section className="v2-panel v2-pos-entry v2-30d-home-card" aria-label="Start 30 Days Project"><span className="v2-row-main"><span className="v2-meta">30 Days Project</span><b className="v2-row-title">Start your first 30-day experiment</b></span><button type="button" className="v2-btn v2-btn-primary" disabled={starting} onClick={() => void start()}>{starting ? "Preparing…" : "Start"}</button></section>;

  const { experiment, date, items } = state.data;
  const todayDay = state.todayDay;
  const complete = items.filter(item => item.done).length;
  const day = Math.max(0, Math.min(experiment.totalDays, todayDay));
  return <Link href="/projects/30days" className="v2-panel v2-pos-entry v2-30d-home-card" aria-label={`30 Days Project, Day ${experiment.dayNumber} of ${experiment.totalDays}, To Do ${complete} of ${items.length}. Open records`}>
    <span className="v2-30d-home-top"><span className="v2-30d-home-k">30 Days Project</span><ChevronRight size={18} aria-hidden="true" /></span>
    <span className="v2-30d-home-row">{todayDay > experiment.totalDays ? <span className="v2-30d-home-day"><b className="v2-30d-home-status">Ended</b><small>{experiment.totalDays} days</small></span> : todayDay < 1 ? <span className="v2-30d-home-day v2-num"><b className="v2-30d-home-status">Starts in {1 - todayDay} {1 - todayDay === 1 ? "day" : "days"}</b></span> : <span className="v2-30d-home-day v2-num"><small>Day</small><b>{experiment.dayNumber}</b><small>/ {experiment.totalDays}</small></span>}<span className="v2-30d-home-chip v2-num"><small>To Do</small><b>{complete} / {items.length}</b></span></span>
    <span className="v2-30d-home-progress" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${experiment.totalDays}, minmax(1px, 1fr))` }}>{Array.from({ length: experiment.totalDays }, (_, index) => <i key={index} data-state={index + 1 < day ? "past" : index + 1 === day && day > 0 ? "today" : "future"} />)}</span>
    <span className="v2-sr-only">{date}</span>
  </Link>;
}
