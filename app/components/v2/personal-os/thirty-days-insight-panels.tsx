"use client";
import PatternRecordExplorer from "./pattern-record-explorer";
import RecordDiscovery from "./record-discovery";
import InsightSummary from "./insight-summary";
import InsightExplorer,{dismissInsight} from "./insight-explorer";
import ItemRates from "./item-rates";
import {CalendarDensityPanel} from "./thirty-days-calendar";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Lightbulb } from "lucide-react";
import { ArrowCounterClockwise, ChartBar, Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Fire, ListNumbers, LockSimple, Mountains, Rainbow, Sparkle, Sun } from "@phosphor-icons/react/ssr";
import type { Icon as PhosphorIcon } from "@phosphor-icons/react";
import { computeThirtyDayInsights, mergeDayViews, TARGET_RATE, WEEKDAY_MIN_DAYS } from "@/lib/personal-os/thirty-days-insights.mjs";
import { dropoffCurve, habitType, returnGaps, TYPE_MIN_DAYS } from "@/lib/personal-os/deep-insights.mjs";
import { DropoffBody, HabitTypeBody, typeName } from "./deep-insights";
import HabitRibbons from "./habit-ribbons";
import { type ThirtyDayView } from "./thirty-days-data";
import ThirtyDaysReflections from "./thirty-days-reflections";
import Link from "next/link";
import { CaretRight } from "@phosphor-icons/react/ssr";
import { itemInsightsHref } from "./item-actions";
import { warmChallenge } from "./item-insights-data";
import { Sheet } from "./parts";
import type { HardTodayHandler } from "./hard-day-moments";
import { useT } from "../settings/preferences";

// 예시 보기 (VALUE-PREVIEW-02, 2026-11-29): a locked insight opens the same panels filled with the fictional demo records.
// Loaded on demand so the fixture stays out of the first screen; the example copy never shows these buttons again.
/** Whole-round keep rate per habit, handed to a render-prop tail (the 다음 라운드 보관함 tile). */
export type RoundRate = { itemId: string; label: string; rate: number | null };
export type InsightTail = ReactNode | ((rates: RoundRate[]) => ReactNode);
const ExampleInsights = lazy(() => import("./thirty-days-example"));
export type ExampleFocus = "trend" | "weekday" | "recovery" | "streak";
// computeThirtyDayInsights compares the last 3 recorded days with the 3 before once 4 days are recorded.
const TREND_MIN_DAYS = 4;

type Period = "all" | "week" | "d7";
type Merged = ReturnType<typeof mergeDayViews>;

const PERIODS: { id: Period; label: string }[] = [{ id: "all", label: "전체" }, { id: "week", label: "이번 주" }, { id: "d7", label: "최근 7일" }];
const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];
const WEEKDAY_SUN = ["일", "월", "화", "수", "목", "금", "토"];
const addDaysIso = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
// Daily weather (WEATHER-DAILY-01/02). Open-Meteo's daily weather_code is the *most severe* condition of the day, so
// one overcast hour or a brief drizzle decided it (user report 2026-11-20: no clear day in 9 days). Classify by what
// the day was like (contract weather-daily.md): 비·눈 = at least 1 mm; 맑음 = sun for at least half the daylight, or
// mean cloud cover ≤ 40 %; 흐림 = the rest. Days without sunshine/cloud data fall back to codes 0–2 = 맑음.
export type DayWeather = { code: number; tempMax: number; tempMin: number; precipitationMm: number; sunshineHours: number | null; daylightHours: number | null; cloudCoverMean: number | null };
export type Weather = { kind: "loading" } | { kind: "off"; reason: "no_location" | "failed" } | { kind: "ready"; byDate: Record<string, DayWeather> };
const WET_MM = 1;
const sunShare = (w: DayWeather) => (w.sunshineHours !== null && w.daylightHours ? w.sunshineHours / w.daylightHours : null);
const isClear = (w: DayWeather) => {
  const share = sunShare(w);
  if (share === null && w.cloudCoverMean === null) return w.code <= 2; // no sunshine/cloud data for this day
  return (share !== null && share >= 0.5) || (w.cloudCoverMean !== null && w.cloudCoverMean <= 40);
};
const weatherGroup = (w: DayWeather) => (w.precipitationMm >= WET_MM ? "wet" : isClear(w) ? "clear" : "cloudy");
const WEATHER_GROUPS = [{ id: "clear", label: "맑음", icon: CloudSun }, { id: "cloudy", label: "흐림", icon: Cloud }, { id: "wet", label: "비·눈", icon: CloudRain }] as const;
function WeatherIcon({ w }: { w: DayWeather }) {
  const { code } = w, snowy = (code >= 71 && code <= 77) || code === 85 || code === 86;
  const Icon = w.precipitationMm >= WET_MM ? (snowy ? CloudSnow : code >= 95 ? CloudLightning : CloudRain)
    : isClear(w) ? ((sunShare(w) ?? 0) >= 0.75 || (w.cloudCoverMean !== null && w.cloudCoverMean <= 20) || (sunShare(w) === null && w.cloudCoverMean === null && code <= 1) ? Sun : CloudSun)
    : code === 45 || code === 48 ? CloudFog : Cloud;
  return <Icon size={15} weight="duotone" aria-hidden="true" />;
}
const short = (date: string) => `${Number(date.slice(5, 7))}.${Number(date.slice(8, 10))}`;

/** Pauses that lasted 1, 2, 3 and 4+ days; the usual length is the bright column. */
function PauseBars({ buckets, typical }: { buckets: number[]; typical: number | null }) {
  const t = useT(), max = Math.max(1, ...buckets), top = typical === null ? -1 : Math.min(typical, 4) - 1;
  return <span className="insight-pause-bars" data-size="lg" role="img" aria-label={buckets.map((n, i) => t(`${i === 3 ? "4+ days" : `${i + 1} day${i ? "s" : ""}`}: ${n}`, `${i === 3 ? "4일 이상" : `${i + 1}일`} ${n}번`)).join(", ")}>
    {buckets.map((n, i) => <span key={i} data-top={i === top || undefined}><b className="v2-num">{n}</b><i style={{ ["--h" as string]: `${n ? Math.max((n / max) * 100, 6) : 0}%` }} /><small className="v2-num">{i === 3 ? t("4d+", "4일+") : t(`${i + 1}d`, `${i + 1}일`)}</small></span>)}
  </span>;
}

/** Marks a scrolling chip row that shows its last chip, so its edge fade can go. */
const atChipEnd = (el: HTMLElement | null) => { if (el) el.toggleAttribute("data-end", el.scrollLeft + el.clientWidth >= el.scrollWidth - 2); };

function Head({ id, title, icon: Icon, tone, aside, fresh, hint }: { id: string; title: string; icon: PhosphorIcon; tone: string; aside?: ReactNode; fresh?: string; hint?:string }) {
  return <div className={`v2-30d-section-head${hint?' insight-recovery-head':''}`}><h2 id={id} className="v2-30d-h2"><span className="v2-30d-ico" data-tone={tone} aria-hidden="true"><Icon size={15} weight="duotone" /></span>{title}{hint&&<small className="insight-recovery-note">{hint}</small>}{fresh && <span className="v2-30d-new">{fresh}</span>}</h2>{aside}</div>;
}


/** Shared account/local presentation. Local data never mounts account fetchers or navigates to private item routes. */
export default function ThirtyDaysInsightPanels({view,today,record,weather={kind:"off",reason:"no_location"},refreshKey=0,onEditItems=()=>{},onOpenDay=()=>{},onReflectionSaved,onHardToday,local=false,observedDays,example=false,focus,previewTopic,tail}:{tail?:InsightTail;view:ThirtyDayView;today:string;record:Merged;weather?:Weather;refreshKey?:number;onEditItems?:()=>void;onOpenDay?:(date:string)=>void;onReflectionSaved?:(date:string,reflection:ThirtyDayView["reflection"])=>void;onHardToday?:HardTodayHandler;local?:boolean;observedDays?:number;example?:boolean;focus?:ExampleFocus;previewTopic?:'trend'|'recovery'}) {
  const {experiment}=view;
  const t = useT();
  const [period, setPeriod] = useState<Period>("all");
  const [reflectionDate,setReflectionDate]=useState<string|null>(null);
  const [trendView, setTrendView] = useState<"date" | "weekday" | "weather">(focus === "weekday" ? "weekday" : "date");
  const [peek, setPeek] = useState<ExampleFocus | null>(null);
  const showExample = example ? undefined : (f: ExampleFocus) => () => setPeek(f);
  // Section ids stay unique when the example copy is open on top of the real panels.
  const sid = (id: string) => (example ? `ex-${id}` : id);
  useEffect(() => {
    if (!example || !focus || previewTopic) return;
    // The sheet opens its <dialog> in its own effect, which runs after this one: scroll on the next frame.
    const frame = requestAnimationFrame(() => document.getElementById(`ex-ins-${focus === "weekday" ? "trend" : focus}`)?.closest("section")?.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, [example, focus, previewTopic]);
  // Swipe left/right anywhere on the 달성률 추이 card moves between 날짜별 · 요일별 · 날씨별 (2026-11-23; whole card incl. the
  // segment row and, in the 패턴 리듬 popup, the space below — 2026-12-04, owner: "swipe didn't move"). The card is
  // data-no-swipe so the screen's 기록/인사이트 swipe leaves it alone; vertical drags still scroll (touch-action: pan-y).
  // Touch events, not pointer events: iOS cancels a pointer as soon as it decides to scroll, which lost most swipes.
  const TREND_ORDER: readonly ("date" | "weekday" | "weather")[] = local ? ["date", "weekday"] : ["date", "weekday", "weather"];
  const [trendDir, setTrendDir] = useState<-1 | 0 | 1>(0);
  const trendStart = useRef<{ x: number; y: number } | null>(null);
  const moveTrend = (dir: -1 | 1) => { const next = TREND_ORDER[TREND_ORDER.indexOf(trendView) + dir]; if (next) { setTrendDir(dir); setTrendView(next); } };
  // A callback ref: in the popup the card mounts only when the chapter opens, long after this component.
  const trendCard = useCallback((card: HTMLElement | null) => {
    if (!card) return;
    const order: readonly ("date" | "weekday" | "weather")[] = local ? ["date", "weekday"] : ["date", "weekday", "weather"];
    const step = (dir: -1 | 1) => setTrendView(view => { const next = order[order.indexOf(view) + dir]; if (!next) return view; setTrendDir(dir); return next; });
    let g: { x: number; y: number; t: number; lock: "x" | "y" | null } | null = null;
    const start = (e: TouchEvent) => { g = null; if ((e.target as Element).closest("[data-chart-scrub]")) return; if (e.touches.length !== 1) return; const p = e.touches[0]; if (p.clientX < 16 || p.clientX > innerWidth - 16) return; g = { x: p.clientX, y: p.clientY, t: Date.now(), lock: null }; };
    const move = (e: TouchEvent) => {
      if (!g || e.touches.length !== 1) { g = null; return; }
      const p = e.touches[0], dx = p.clientX - g.x, dy = p.clientY - g.y;
      if (!g.lock && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) g.lock = Math.abs(dx) > 1.3 * Math.abs(dy) ? "x" : "y";
      if (g.lock === "x" && e.cancelable) e.preventDefault(); // no rubber-band, no browser back while switching
    };
    const end = (e: TouchEvent) => {
      const s = g; g = null; if (!s || s.lock !== "x" || e.changedTouches.length !== 1) return;
      const p = e.changedTouches[0], dx = p.clientX - s.x, dy = p.clientY - s.y, dt = Math.max(1, Date.now() - s.t);
      if (Math.abs(dx) < 1.3 * Math.abs(dy) || dt > 900 || !(Math.abs(dx) >= 48 || (Math.abs(dx) >= 24 && Math.abs(dx) / dt > .45))) return;
      if (e.cancelable) e.preventDefault(); // the finger may end on a segment: the swipe is not also a tap
      step(dx < 0 ? 1 : -1);
    };
    const cancel = () => { g = null; };
    card.addEventListener("touchstart", start, { passive: true }); card.addEventListener("touchmove", move, { passive: false });
    card.addEventListener("touchend", end, { passive: false }); card.addEventListener("touchcancel", cancel, { passive: true });
    return () => { card.removeEventListener("touchstart", start); card.removeEventListener("touchmove", move); card.removeEventListener("touchend", end); card.removeEventListener("touchcancel", cancel); };
  }, [local]);
  const pickTrend = (next: typeof trendView) => { setTrendDir(TREND_ORDER.indexOf(next) > TREND_ORDER.indexOf(trendView) ? 1 : -1); setTrendView(next); };
  // Items still on the list, including one resting today on its weekday (2026-11-21), are not "deleted" here.
  const activeIds = useMemo(() => (view.listItems ?? view.items).map(item => item.id), [view.listItems, view.items]);
  const base = view.items[0]?.id ?? record.items[0]?.itemId ?? null;
  const insights = useMemo(() => computeThirtyDayInsights({ startDate: experiment.startDate, endDate: experiment.endDate, today }, record, { period, baseItemId: base, activeItemIds: activeIds }), [record, experiment.startDate, experiment.endDate, today, period, base, activeIds]);

  const { summary, daily, trend, items, recovery, streaks, slipping, suggestion } = insights;
  // Deeper insights (2026-12-07): 고비 예측 and 습관 유형 always read the whole record; 잘 지킨 습관 follows the period.
  const span = useMemo(() => ({ startDate: experiment.startDate, endDate: experiment.endDate, today }), [experiment.startDate, experiment.endDate, today]);
  const ranked = useMemo(() => [...items].sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1)), [items]);
  // The 다음 라운드 보관함 recommends from the whole round, whatever period the chips show (2026-12-09).
  const roundRates = useMemo<RoundRate[]>(() => (period === "all" ? items : computeThirtyDayInsights(span, record, { period: "all", baseItemId: base, activeItemIds: activeIds }).items).map(i => ({ itemId: i.itemId, label: i.label, rate: i.rate })), [period, items, span, record, base, activeIds]);
  const dropoff = useMemo(() => dropoffCurve(record, span, activeIds), [record, span, activeIds]);
  const habit = useMemo(() => habitType(record, span, activeIds), [record, span, activeIds]);
  // 다시 시작하는 힘 per habit (2026-12-08, owner: "습관별로 볼 수 있게"): one picked habit drives the pause numbers and
  // its own 며칠째가 고비일까 line; 전체 keeps the whole record. The 고비 sheet/push keep reading the whole record above.
  const pause = useMemo(() => returnGaps(record, span, activeIds), [record, span, activeIds]);
  const [habitFocus, setHabitFocus] = useState<string | null>(null);
  const focusPause = habitFocus ? pause.items.find(item => item.itemId === habitFocus) ?? null : null;
  const focusDrop = useMemo(() => (habitFocus ? dropoffCurve(record, span, [habitFocus]) : dropoff), [habitFocus, record, span, dropoff]);
  const focusNext = habitFocus ? recovery.items.find(item => item.itemId === habitFocus) ?? null : recovery;
  // 고비 예측 → the log marks a habit whose try today is the hard day (2026-12-07).
  // 2026-12-08: the risk and curve go with it, for the once-a-day 고비 sheet on the log tab.
  const hardKey = dropoff.today.join(",");
  useEffect(() => { onHardToday?.(hardKey ? hardKey.split(",") : [], dropoff.risk, dropoff.points); }, [hardKey, dropoff.risk, dropoff.points, onHardToday]);
  const weekday = local && (observedDays ?? 0) < WEEKDAY_MIN_DAYS ? null : insights.weekday;
  // 새로 열림 (VALUE-PREVIEW-04): an insight that crossed its threshold in the last couple of recorded days is marked on
  // the day it is first seen (this browser only; a missing store just shows no mark). Long-running records never qualify.
  const scoredDays = daily.filter(d => d.rate !== null).length;
  const opened = example || period !== "all" ? "" : [
    trend.delta !== null && scoredDays <= TREND_MIN_DAYS + 2 ? "trend" : "",
    weekday && (observedDays ?? insights.weekdayDays) <= WEEKDAY_MIN_DAYS + 2 ? "weekday" : "",
    recovery.rate !== null && recovery.cases <= 2 ? "recovery" : "",
  ].filter(Boolean).join(",");
  const [fresh, setFresh] = useState<string[]>([]);
  useEffect(() => {
    const marked = opened ? opened.split(",").filter(key => {
      try {
        const store = `v2-30d-opened:${experiment.id}:${key}`, at = localStorage.getItem(store);
        if (!at) { localStorage.setItem(store, today); return true; }
        return at === today;
      } catch { return false; }
    }) : [];
    const frame = requestAnimationFrame(() => setFresh(marked));
    return () => cancelAnimationFrame(frame);
  }, [opened, experiment.id, today]);
  const freshLabel = (key: string) => (fresh.includes(key) ? t("New", "새로 열림") : undefined);


  const periodButtons = PERIODS.map(p => <button key={p.id} type="button" className="v2-30d-chip" aria-pressed={period === p.id} onClick={() => {setPeriod(p.id);setReflectionDate(null);}}>{p.id==="all"?t("All","전체"):p.id==="week"?t("This week","이번 주"):t("Last 7 days","최근 7일")}</button>);

  return <div className="v2-30d-stack insight-support">
    {local && !example && <RecordDiscovery activeItemIds={activeIds} items={observedDays !== undefined && observedDays < 14 ? [] : record.items} today={today} startDate={experiment.startDate} endDate={experiment.endDate} summary={observedDays === undefined ? summary : {...summary,recordedDays:observedDays}} local/>}
    <InsightExplorer startDate={experiment.startDate} endDate={experiment.endDate} today={today} data={{summary,daily,items,recovery,type:{ready:habit.ready,name:typeName(habit,t),recordedDays:habit.recordedDays,need:TYPE_MIN_DAYS,axes:habit.axes.map(a=>a.value??0)},hardday:{risk:dropoff.risk,points:dropoff.points,today:dropoff.alerts.filter(a=>a.when==='today').map(a=>a.label)},pause:{pauses:pause.pauses,typical:pause.typical,buckets:pause.buckets}}} local={local} disabled={example} previewTopic={example?previewTopic:undefined} tail={typeof tail === "function" ? tail(roundRates) : tail} rangeLabel={period==="week"?t("This week","이번 주"):period==="d7"?t("Last 7 days","최근 7일"):t("All","전체")}>
    {!local && <div data-insight="controls" className="v2-30d-chips" role="group" aria-label={t("Period","기간")}>
      {periodButtons}
    </div>}


    {/* 달성률 추이 (2026-11-20): the daily chart and the weekday pattern in one card, with a 3-day trend line. */}
    <section ref={trendCard} data-insight="trend" data-no-swipe="" className="v2-panel v2-30d-panel v2-landscape-chart v2-30d-trend-card" aria-labelledby={sid("ins-trend")}
      onPointerDown={e => { if (!(e.target as Element).closest("[data-chart-scrub]") && e.pointerType === "mouse" && e.button === 0) trendStart.current = { x: e.clientX, y: e.clientY }; }}
      onPointerUp={e => { const s0 = trendStart.current; trendStart.current = null; if (!s0) return; const dx = e.clientX - s0.x, dy = e.clientY - s0.y; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) moveTrend(dx < 0 ? 1 : -1); }}>
      <Head id={sid("ins-trend")} title="달성률 추이" icon={ChartBar} tone="blue" fresh={freshLabel("trend")} aside={<span className="v2-30d-sub">목표 {TARGET_RATE}%</span>} />
      <div className="v2-30d-trend-seg" role="tablist" aria-label="보기">
        <button type="button" role="tab" aria-selected={trendView === "date"} onClick={() => pickTrend("date")}>날짜별</button>
        <button type="button" role="tab" aria-selected={trendView === "weekday"} onClick={() => pickTrend("weekday")}>요일별{fresh.includes("weekday") && <><i className="v2-30d-new-dot" aria-hidden="true" /><span className="v2-sr-only">{t(", new", ", 새로 열림")}</span></>}</button>
        {!local && <button type="button" role="tab" aria-selected={trendView === "weather"} onClick={() => pickTrend("weather")}>날씨별</button>}
      </div>
      <div key={`${trendView}:${period}`} className="v2-30d-trend-body" data-dir={trendDir || undefined}>
      {trendView === "weather" ? <WeatherPattern weather={weather} daily={daily} /> : trendView === "date" ? <>
        {trend.delta !== null ? <p className="v2-30d-trend-note" data-dir={trend.delta >= 5 ? "up" : trend.delta <= -5 ? "down" : "flat"}>
          <b className="v2-num">{trend.delta >= 5 ? `▲ ${trend.delta}%p` : trend.delta <= -5 ? `▼ ${Math.abs(trend.delta)}%p` : "→ 유지"}</b>
          <span>{trend.delta >= 5 ? "최근 3일이 그 전보다 올랐어요. 잘 지켜가고 있어요!" : trend.delta <= -5 ? "최근 3일이 그 전보다 내려갔어요. 오늘 하나만 먼저 지켜볼까요?" : "최근 3일이 그 전과 비슷해요. 꾸준히 이어가고 있어요."}</span>
        </p> : <Gate have={daily.filter(d => d.rate !== null).length} need={TREND_MIN_DAYS} label={t("Trend", "추세")} onExample={showExample?.("trend")} />}
        <PatternRecordExplorer daily={daily.map(d=>{const states=record.items.filter(i=>activeIds.includes(i.itemId)).map(i=>i.byDate[d.date]);return {...d,done:states.filter(s=>s==='done').length,eligible:states.filter(s=>s==='done'||s==='missed').length};})} movingAvg={trend.movingAvg} onOpenDay={local?undefined:date=>{dismissInsight();onOpenDay(date);}}>

        {daily.length <= 14 && <div className="v2-30d-axis-wd" aria-hidden="true" style={{ ["--n" as string]: daily.length }}>{daily.map(d => { const w = new Date(`${d.date}T00:00:00Z`).getUTCDay(); return <span key={d.date} data-wd={w === 0 ? "sun" : w === 6 ? "sat" : undefined}>{WEEKDAY_SUN[w]}</span>; })}</div>}
        {weather.kind === "ready" && daily.length <= 14 && <div className="v2-30d-axis-wx" aria-label="날씨" style={{ ["--n" as string]: daily.length }}>{daily.map(d => { const w = weather.byDate[d.date]; return <span key={d.date} title={w ? `${Math.round(w.tempMin)}° / ${Math.round(w.tempMax)}°${w.sunshineHours !== null ? ` · 햇빛 ${w.sunshineHours}시간` : ""}${w.precipitationMm > 0 ? ` · ${w.precipitationMm}mm` : ""}` : undefined}>{w ? <WeatherIcon w={w} /> : <i aria-hidden="true" />}</span>; })}</div>}
        </PatternRecordExplorer>
      </> : <>
        <div className="v2-30d-weekday" data-empty={!weekday || undefined} role={weekday ? "img" : undefined} aria-label={weekday ? weekday.map(w => `${WEEKDAYS[w.weekday]} ${w.rate === null ? "기록 없음" : `${w.rate}%`}`).join(", ") : undefined} aria-hidden={weekday ? undefined : true}>
          {/* Before 14 days: seven equal faint bars, no made-up pattern (2026-11-28, user: "only Day 1 and it already shows weekday data"). */}
          {(weekday ?? WEEKDAYS.map((_, index) => ({ weekday: index, rate: 12, days: 0 }))).map((w, index) => <span key={w.weekday} style={{ animationDelay: `${index * 120}ms`, ["--h" as string]: `${Math.max(w.rate ?? 0, 1)}%` }} data-level={weekday && w.rate !== null ? (w.rate >= TARGET_RATE ? "high" : "low") : undefined}>{weekday && <b className="v2-30d-weekday-value">{w.rate === null ? "–" : `${w.rate}%`}</b>}</span>)}
        </div>
        <div className="v2-30d-weekday-axis" aria-hidden="true">{WEEKDAYS.map(day => <span key={day}>{day}</span>)}</div>
        {!weekday ? <Gate have={observedDays ?? insights.weekdayDays} need={WEEKDAY_MIN_DAYS} label={t("Weekday pattern", "요일별 패턴")} onExample={showExample?.("weekday")} />
          : (() => { const ranked = weekday.filter(w => w.rate !== null).sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0)); const best = ranked[0], worst = ranked.at(-1);
            return best && worst && best !== worst ? <p className="v2-30d-trend-note" data-dir="flat"><span>가장 잘 지킨 요일은 <b>{WEEKDAYS[best.weekday]}요일</b>({best.rate}%), 가장 약한 요일은 <b>{WEEKDAYS[worst.weekday]}요일</b>({worst.rate}%)이에요.</span></p> : null; })()}
      </>}
      </div>
    </section>

    {/* 잘 지킨 습관 (owner 2026-12-09): the tile's rainbow, large, opens the 자리잡는 습관 chapter in place of the keystone
        network — which habits are taking root matters more than which one lifts the others. The full list follows below. */}
    <section data-insight="habits" className="v2-panel v2-30d-panel insight-habit-rainbow" aria-labelledby={sid("ins-rainbow")}>
      <Head id={sid("ins-rainbow")} title={t("Best kept", "잘 지킨 습관")} icon={Rainbow} tone="teal" aside={ranked.length > 3 ? <span className="v2-30d-sub">{t("Top 3", "상위 3개")}</span> : undefined} />
      <HabitRibbons items={ranked} />
    </section>

    {local && <section data-insight="habits" className="v2-panel v2-30d-panel" aria-labelledby={sid("ins-items")}>
      <Head id={sid("ins-items")} title="항목별 달성률" icon={ListNumbers} tone="violet" aside={<span className="v2-30d-sub">높은 순</span>} />
      {items.length === 0 ? <p className="v2-30d-hint">이 기간에는 아직 기록이 없어요.</p> : <ul className="v2-30d-meters">{items.map((item, index) => <li key={item.itemId}>
        {/* Each habit opens its own 현황 (2026-11-29). */}
        <ItemMeterLink local={local} projectId={view.experiment.id} item={item}>
        <div className="v2-30d-meter-head"><span lang="ko">{item.label}{item.itemId === insights.lowestItem && <b className="v2-30d-badge">가장 낮음</b>}</span><span className="v2-num"><b>{item.rate}%</b> <span className="v2-30d-sub">· {item.done}/{item.eligible}</span>{!local && <CaretRight size={12} weight="bold" aria-hidden="true" className="v2-30d-meter-go" />}</span></div>
        <span className="v2-30d-meter" aria-hidden="true"><i data-level={(item.rate ?? 0) < 50 ? "low" : "high"} style={{ width: `${item.rate}%`, animationDelay: `${120 + index * 40}ms` }} /></span>
        </ItemMeterLink>
      </li>)}</ul>}
    </section>}



    {/* 다시 시작하는 힘 (2026-12-08 owner): how long a pause usually lasts, per habit or all together; the next-day share
        stays as a fact beside it. The streak curve below follows the same picked habit. */}
    <section data-insight="recovery" className="v2-panel v2-30d-panel insight-recovery-chapter" aria-labelledby={sid("ins-recovery")}>
      <Head id={sid("ins-recovery")} title={t("Habit resilience","습관 회복력")} hint={t("Back after a miss","놓친 뒤 다시 시작까지")} icon={ArrowCounterClockwise} tone="rose" fresh={freshLabel("recovery")} />
      {pause.items.length > 1 && <div className="v2-30d-chips insight-habit-chips" data-no-swipe="" ref={atChipEnd} onScroll={e => atChipEnd(e.currentTarget)} role="group" aria-label={t("Habit","습관")}>
        <button type="button" className="v2-30d-chip" aria-pressed={!habitFocus} onClick={() => setHabitFocus(null)}>{t("All","전체")}</button>
        {pause.items.map(item => <button key={item.itemId} type="button" className="v2-30d-chip" lang="ko" aria-pressed={habitFocus === item.itemId} onClick={() => setHabitFocus(item.itemId)}>{item.label}</button>)}
      </div>}
      {recovery.rate === null && pause.pauses === 0 ? <Gate label={t("No records yet.", "아직 기록이 없어요.")} onExample={showExample?.("recovery")} /> : (() => {
        const shown = focusPause ?? pause, open = focusPause?.open ?? 0;
        return <>
          <div className="insight-recovery-lead"><div className="v2-30d-recovery">
            <strong className="v2-num" data-level={shown.typical !== null && shown.typical <= 1 ? "high" : "low"}>{shown.typical ?? "–"}{shown.typical !== null && <small>{t(shown.typical === 1 ? " day" : " days", "일")}</small>}</strong>
            <span>{shown.typical === null ? t("No pause has ended yet.", "아직 쉬었다가 다시 시작한 기록이 없어요.") : shown.typical === 1 ? t("After a miss you usually start again the next day.", "놓쳐도 보통 다음 날 바로 다시 시작해요.") : t(`After a miss you usually rest ${shown.typical} days, then start again.`, `놓치면 보통 ${shown.typical}일 쉬고 다시 시작해요.`)}</span>
          </div>
          {shown.pauses > 0 && <PauseBars buckets={shown.buckets} typical={shown.typical} />}</div>
          <dl className="insight-return-facts">
            <div><dt>{t("Next day","다음 날 바로")}</dt><dd className="v2-num">{focusNext?.rate ?? "–"}{focusNext?.rate != null && <small>%</small>} <span>({focusNext?.recovered ?? 0}/{focusNext?.cases ?? 0})</span></dd></div>
            <div><dt>{t("Pauses","쉰 횟수")}</dt><dd className="v2-num">{shown.pauses}<small>{t("×","번")}</small></dd></div>
            {focusPause && <div data-open={open > 0 || undefined}><dt>{t("Now","지금")}</dt><dd className="v2-num">{open > 0 ? t(`Paused ${open} d`, `${open}일째 쉬는 중`) : t("Going","이어가는 중")}</dd></div>}
          </dl>
          {!habitFocus && pause.items.length > 1 && <ul className="insight-return-list">{[...pause.items].sort((a, b) => (b.typical ?? -1) - (a.typical ?? -1) || b.open - a.open || a.label.localeCompare(b.label)).map(item => <li key={item.itemId}>
            <button type="button" onClick={() => setHabitFocus(item.itemId)}><span lang="ko">{item.label}</span><b className="v2-num">{item.typical === null ? "–" : t(`${item.typical} d`, `보통 ${item.typical}일`)}</b>{item.open > 0 && <small className="v2-num">{t(`paused ${item.open} d`, `${item.open}일째 쉬는 중`)}</small>}<CaretRight size={14} aria-hidden="true" /></button>
          </li>)}</ul>}
        </>;
      })()}
    </section>

    <section data-insight="recovery" className="v2-panel v2-30d-panel v2-deep-panel" aria-labelledby={sid("ins-dropoff")}>
      <Head id={sid("ins-dropoff")} title={focusPause ? `${t("Which day is hard", "며칠째가 고비일까")} · ${focusPause.label}` : t("Which day is hard", "며칠째가 고비일까")} icon={Mountains} tone="amber" aside={<span className="v2-30d-sub v2-num insight-dropoff-period" aria-label={t(`Project period ${experiment.startDate} to ${experiment.endDate}`, `프로젝트 기간 ${experiment.startDate}부터 ${experiment.endDate}까지`)}>{short(experiment.startDate)}–{short(experiment.endDate)}</span>} />
      {focusDrop.points.length >= 2 ? <DropoffBody curve={focusDrop}/>
        : <Gate label={habitFocus ? t("Shows once this habit's streaks add up.", "이 습관의 이어진 기록이 더 쌓이면 보여드려요.") : t("Shows once streaks add up.", "이어진 기록이 더 쌓이면 보여드려요.")} />}

    </section>

    {/* The onboarding 개선·강화 page previews the restart story only: pauses and the 고비 line, not the record summary. It
        follows the restart story (owner 2026-12-09: "한 페이지에 나올 수 있게 컴팩트하게"), so 회복력 and 고비 fill the first screen. */}
    {!previewTopic && <section data-insight="recovery" className="v2-panel v2-30d-panel insight-summary-chapter" aria-labelledby={sid("ins-summary")}>
      <Head id={sid("ins-summary")} title={t("Explore the record", "기록 더 살펴보기")} icon={Sparkle} tone="teal" />
      <InsightSummary summary={observedDays === undefined ? summary : {...summary,recordedDays:observedDays}} items={items} onOpenDay={local ? undefined : date=>{dismissInsight();onOpenDay(date);}} />
    </section>}

    <section data-insight="type" className="v2-panel v2-30d-panel v2-deep-panel v2-deep-type-panel" aria-label={t("Habit type", "습관 유형")}>
      {habit.ready ? <HabitTypeBody type={habit} /> : <Gate have={habit.recordedDays} need={TYPE_MIN_DAYS} label={t("Habit type", "습관 유형")} />}
    </section>

    <section data-insight="habits" className="v2-panel v2-30d-panel" aria-labelledby={sid("ins-streak")}>
      <Head id={sid("ins-streak")} title="연속 기록" icon={Fire} tone="amber" />
      {streaks.length === 0 && slipping.length === 0 && <Gate label={t("No streak yet.", "2일 이상 이어진 기록이 아직 없어요.")} onExample={showExample?.("streak")} />}
      {streaks.length > 0 && <ul className="v2-30d-streaks">{streaks.slice(0, 4).map(s => <li key={s.itemId}><span className="v2-30d-streak-k">이어지는 중</span><span lang="ko" className="v2-30d-streak-name">{s.label}</span><strong className="v2-num">{s.days}<small>일 연속</small></strong></li>)}</ul>}
      {slipping.map(s => <p key={s.itemId} className="v2-30d-slip"><span><b lang="ko">{s.label}</b> {s.days}일째 미완료</span><span>{s.doneToday ? "오늘 다시 시작했어요" : "오늘 하면 다시 시작"}</span></p>)}
    </section>


    {!local && <div data-insight="notes"><ThirtyDaysReflections periodControls={periodButtons} browseDate={reflectionDate} onBrowseDate={date=>{setReflectionDate(date);if(date)setPeriod("all");}} onReflectionSaved={onReflectionSaved} view={view} today={today} refreshKey={refreshKey} onOpenDay={date=>{dismissInsight();onOpenDay(date);}}
      from={period === "all" ? null : period === "d7" ? addDaysIso(today, -6) : addDaysIso(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7))} /></div>}

    {suggestion && !local && <section data-insight="habits" className="v2-30d-next" aria-labelledby={sid("ins-next")}>
      <span className="v2-30d-next-k"><Lightbulb size={13} aria-hidden="true" />다음 실험 제안</span>
      <h2 id={sid("ins-next")}>‘<span lang="ko">{suggestion.label}</span>’을 시간과 장소가 정해진 행동으로 바꿔 보기</h2>
      <p>지금까지 {suggestion.rate}% 달성했어요. 예: “퇴근 후 바로 스쿼트 20개”. 다른 항목과 묶으면 함께 지키기 쉬워요.</p>
      <button type="button" className="v2-btn v2-btn-primary v2-30d-btn" onClick={()=>{dismissInsight();onEditItems();}}>할 일 수정</button>
    </section>}

    {!local && <section data-insight="habits"><ItemRates projectId={experiment.id} items={items} expanded/></section>}
    {!local && <div data-insight="recovery"><CalendarDensityPanel projectId={experiment.id} startDate={experiment.startDate} endDate={experiment.endDate} today={today} refreshKey={refreshKey}/></div>}
    </InsightExplorer>

    {!example && <Sheet open={peek !== null} title={t("Example · a fictional 30 days", "예시 · 가상의 30일")} closeLabel={t("Close", "닫기")} onClose={() => setPeek(null)}>
      {peek && <Suspense fallback={<div className="v2-30d-notes-skel" aria-hidden="true"><span /></div>}><ExampleInsights focus={peek} /></Suspense>}
    </Sheet>}
  </div>;
}

/** 날씨별: average completion of closed days grouped by weather (shown per group once it has 3 days). */
function WeatherPattern({ weather, daily }: { weather: Weather; daily: Array<{ date: string; rate: number | null }> }) {
  if (weather.kind === "loading") return <div className="v2-30d-notes-skel" aria-hidden="true"><span /></div>;
  if (weather.kind === "off") return <p className="v2-30d-hint">{weather.reason === "no_location" ? "설정에서 날씨 위치를 정하면 날씨별 패턴을 보여드려요." : "날씨 기록을 불러오지 못했어요. 잠시 후 다시 볼 수 있어요."}</p>;
  const groups = WEATHER_GROUPS.map(g => {
    const days = daily.filter(d => d.rate !== null && weather.byDate[d.date] && weatherGroup(weather.byDate[d.date]) === g.id);
    return { ...g, days: days.length, rate: days.length ? Math.round(days.reduce((sum, d) => sum + (d.rate ?? 0), 0) / days.length) : null };
  });
  const enough = groups.filter(g => g.days >= 3 && g.rate !== null);
  const best = [...enough].sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0))[0], worst = [...enough].sort((a, b) => (a.rate ?? 0) - (b.rate ?? 0))[0];
  return <>
    <ul className="v2-30d-wx-groups">{groups.map((g, index) => { const Icon = g.icon; return <li key={g.id} style={{ ["--wx-delay" as string]: `${index * 170}ms` }} data-few={g.days < 3 || undefined}>
      <span className="v2-30d-wx-ico" data-wx={g.id}><Icon size={20} weight="duotone" aria-hidden="true" /></span>
      <span className="v2-30d-wx-label">{g.label}<small className="v2-num">{g.days}일</small></span>
      <span className="v2-30d-meter" aria-hidden="true"><i data-level={(g.rate ?? 0) >= TARGET_RATE ? "high" : "low"} style={{ width: `${g.days >= 3 ? Math.max(g.rate ?? 0, 3) : 0}%` }} /></span>
      <b className="v2-num">{g.days >= 3 && g.rate !== null ? `${g.rate}%` : "–"}</b>
    </li>; })}</ul>
    {best && worst && best !== worst && <p className="v2-30d-hint">{best.label}인 날 가장 잘 지켰고({best.rate}%), {worst.label}인 날 가장 낮았어요({worst.rate}%).</p>}
  </>;
}

/** A locked insight: days recorded toward it (or one empty line) and 예시 보기 on the same row. */
function Gate({ have = 0, need, label, onExample }: { have?: number; need?: number; label: string; onExample?: () => void }) {
  const t = useT();
  const done = need ? Math.min(have, need) : 0;
  return <div className="v2-30d-gate" data-progress={need ? "" : undefined}>
    {need ? <>
      <span className="v2-30d-gate-k v2-num"><LockSimple size={13} weight="bold" aria-hidden="true" />{done} / {need}{t(" days", "일")}</span>
      <span className="v2-30d-meter v2-30d-gate-meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={need} aria-valuenow={done}><i style={{ width: `${Math.max((done / need) * 100, 3)}%` }} /></span>
    </> : <span className="v2-30d-gate-text">{label}</span>}
    {onExample && <button type="button" className="v2-30d-gate-btn" onClick={onExample}>{t("See example", "예시 보기")}</button>}
  </div>;
}

function ItemMeterLink({local,projectId,item,children}:{local:boolean;projectId:string;item:{itemId:string;label:string;rate:number|null};children:ReactNode}) {
 if(local)return <div className="v2-30d-meter-link">{children}</div>;
 return <Link href={itemInsightsHref(projectId,item.itemId)} onPointerDown={()=>warmChallenge(projectId)} className="v2-30d-meter-link" aria-label={`${item.label} ${item.rate}%, 현황 보기`}>{children}</Link>;
}
