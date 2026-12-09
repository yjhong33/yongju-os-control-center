"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {RefreshCw} from "lucide-react";
import {type mergeDayViews} from "@/lib/personal-os/thirty-days-insights.mjs";
import {thirtyDaysApi,type ThirtyDayView} from "./thirty-days-data";
import ThirtyDaysInsightPanels,{type Weather,type DayWeather,type InsightTail} from "./thirty-days-insight-panels";
import {rememberedChallenge} from "./item-insights-data";
import type {HardTodayHandler} from "./hard-day-moments";
type Merged=ReturnType<typeof mergeDayViews>;
type LoadState={kind:"loading"}|{kind:"error";message:string}|{kind:"ready";record:Merged};
const addDaysIso=(date:string,n:number)=>new Date(Date.parse(`${date}T00:00:00Z`)+n*86400000).toISOString().slice(0,10);
/**
 * Insights tab. Shares one bounded server record read across panels; period filters use the unchanged local calculation.
 * It is mounted hidden right after the log loads; refreshKey re-reads quietly (the last result stays on screen meanwhile).
 */
export default function ThirtyDaysInsights({ view, today, refreshKey = 0, onEditItems, onOpenDay, onReflectionSaved, onHardToday, tail }: { tail?: InsightTail; view: ThirtyDayView; today: string; refreshKey?: number; onEditItems: () => void; onOpenDay: (date: string) => void; onReflectionSaved?: (date:string,reflection:ThirtyDayView["reflection"])=>void; onHardToday?: HardTodayHandler }) {
  const { experiment } = view;
  const [state, setState] = useState<LoadState>(()=>{const hit=rememberedChallenge(view.experiment.id);return hit?{kind:"ready",record:hit.insights.record}:{kind:"loading"};});
  const [weather, setWeather] = useState<Weather>({ kind: "loading" });
  // One read of the closed days' weather for the experiment (today is never included; days are cached server-side).
  useEffect(() => {
    const to = addDaysIso(today, -1) < experiment.endDate ? addDaysIso(today, -1) : experiment.endDate;
    if (to < experiment.startDate) {
      const timer = window.setTimeout(() => setWeather({ kind: "ready", byDate: {} }), 0);
      return () => window.clearTimeout(timer);
    }
    let alive = true;
    fetch(`/api/weather/daily?from=${experiment.startDate}&to=${to}`, { cache: "no-store", credentials: "same-origin" })
      .then(async r => {
        if (!alive) return;
        if (r.status === 404) { setWeather({ kind: "off", reason: "no_location" }); return; }
        if (!r.ok) { setWeather({ kind: "off", reason: "failed" }); return; }
        const body = await r.json() as { days?: Array<DayWeather & { date: string }> };
        if (!alive) return;
        setWeather({ kind: "ready", byDate: Object.fromEntries((body.days ?? []).map(d => [d.date, { code: d.code, tempMax: d.tempMax, tempMin: d.tempMin, precipitationMm: Number(d.precipitationMm) || 0,
          sunshineHours: typeof d.sunshineHours === "number" ? d.sunshineHours : null, daylightHours: typeof d.daylightHours === "number" ? d.daylightHours : null,
          cloudCoverMean: typeof d.cloudCoverMean === "number" ? d.cloudCoverMean : null }])) });
      }, () => { if (alive) setWeather({ kind: "off", reason: "failed" }); });
    return () => { alive = false; };
  }, [experiment.startDate, experiment.endDate, today, refreshKey]);
  const loaded = useRef(false);
  const readVersion = useRef(0);

  const load = useCallback(async () => {
    const version = ++readVersion.current;
    if (!loaded.current) setState({ kind: "loading" });
    try {
      const result = await thirtyDaysApi.insights(experiment.id);
      if(version !== readVersion.current)return;
      loaded.current = true;
      setState({ kind: "ready", record: result.record });
    } catch (error) {
      if(version !== readVersion.current)return;
      if (!loaded.current) setState({ kind: "error", message: error instanceof Error ? error.message : "인사이트를 불러오지 못했어요." });
    }
  }, [experiment.id, experiment.startDate, experiment.endDate, today]);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => {window.clearTimeout(timer);readVersion.current++;}; }, [load, refreshKey]);

  if(state.kind==="loading")return <div className="v2-30d-stack" aria-busy="true"><p className="v2-sr-only" role="status">인사이트 불러오는 중…</p><span className="v2-skel v2-30d-skel-chips"/><span className="v2-skel v2-30d-skel-block"/><span className="v2-skel v2-30d-skel-block"/></div>;
  if(state.kind==="error")return <section className="v2-panel v2-30d-panel"><h2 className="v2-30d-h2">인사이트</h2><p className="v2-30d-hint" role="alert">인사이트를 불러오지 못했어요 · {state.message}</p><button type="button" className="v2-btn v2-30d-btn" onClick={()=>void load()}><RefreshCw size={15} aria-hidden="true"/>다시 시도</button></section>;
  return <ThirtyDaysInsightPanels view={view} today={today} record={state.record} weather={weather} refreshKey={refreshKey} onEditItems={onEditItems} onOpenDay={onOpenDay} onReflectionSaved={onReflectionSaved} onHardToday={onHardToday} tail={tail}/>;
}
