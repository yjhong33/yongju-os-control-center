"use client";
import {HOME_ARC,HOME_ARC_PATH,gaugeTicks} from "@/lib/ui/gauge-arc.mjs";
const STRENGTH_TICKS=gaugeTicks(HOME_ARC);
import {HABIT_STAGES,habitStageAt} from "@/lib/personal-os/habit-stages.mjs";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { ArrowsClockwise, CalendarCheck, CaretDown, Clock, CloudRain, Compass, Fire, Flag, Lightning, LinkSimple, NotePencil, Snowflake, Sun, Cloud, Target, Trophy, WarningCircle } from "@phosphor-icons/react/ssr";
import AppShell from "../app-shell";
import CalendarSheet from "../calendar/calendar-sheet";
import ThirtyDaysReport from "./thirty-days-report";
import { usePrefs, useT } from "../settings/preferences";
import { ItemIcon } from "./item-icon";
import ItemMenu, { itemInsightsHref } from "./item-actions";
import { TARGET_RATE } from "@/lib/personal-os/thirty-days-insights.mjs";
import { CAUSES } from "./thirty-days-misses";
import { challengeHref, EVERY_DAY, thirtyDaysApi, type ThirtyDaysInsightsResponse } from "./thirty-days-data";
import { cameFrom, forgetChallenge, readChallenge, rememberedChallenge, type ChallengeRead } from "./item-insights-data";
import { computeItemInsights, finishLine, habitLine, habitLinks, habitStrength, milestones, nextPlans, strengthForecast, targetCompletionRate, tomorrowOutlook, weatherEffect } from "@/lib/personal-os/item-insights.mjs";
import RecordDiscovery from "./record-discovery";
import HabitTips from "./habit-tips";
import { useTabSwipe } from "../tab-swipe";
import { addDays } from "@/lib/personal-os/model.mjs";
import "./item-insights.css";

/**
 * 현황 보기 (2026-11-29). One habit of one challenge, in three parts:
 *  - 한눈에: how rooted it is (habit strength, a curve over time, the stage it is in), streaks, the total, this week, where
 *    the challenge will land at this pace and what the target still needs, and the next milestones;
 *  - 패턴: what it is tied to (does keeping it lift the other habits; which habit moves with it; which one falls with
 *    it), when it breaks (weekday, weather, cold days, the day after a miss, the reasons recorded), weekly rates and the
 *    whole period — each day opens its own record (weather, reasons, the day's reflection);
 *  - 다음 행동: tomorrow's outlook, one to three plans chosen from what the record shows (each with its evidence; one
 *    is shown as a read-only suggestion), and what the reflections said about this habit.
 * The second round (user: "go beyond the reference; think about what this app is for"): the app is a self-observation
 * experiment, so the page answers why and what next, not only how many. Counts and fixed templates over the existing
 * insights record, daily weather and reflections — no new API and no model call.
 */
type Tab = "glance" | "pattern" | "next";
// Switching habit from the title keeps the tab being read (2026-12-09): the screen remounts per habit, so it is carried over.
let carriedTab: Tab | null = null;
type DayWeather = { code: number; tempMax: number; tempMin: number; precipitationMm: number; sunshineHours: number | null; daylightHours: number | null; cloudCoverMean: number | null };
type Miss = { date: string; itemId: string; causes: string[]; note: string | null };
const kstToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
const md = (iso: string | null) => (iso ? `${Number(iso.slice(5, 7))}.${Number(iso.slice(8, 10))}` : "–");
const WD = ["월", "화", "수", "목", "금", "토", "일"]; // Mon … Sun
const WD_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const SUN_FIRST = ["일", "월", "화", "수", "목", "금", "토"];
const motionOff = () => typeof window !== "undefined" && (window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce");
// The same day classes as the insights tab: 비·눈 ≥ 1 mm; 맑음 = sun for half the daylight or mean cloud ≤ 40 %.
const weatherGroup = (w: DayWeather) => {
  if (w.precipitationMm >= 1) return "wet";
  const share = w.sunshineHours !== null && w.daylightHours ? w.sunshineHours / w.daylightHours : null;
  if (share === null && w.cloudCoverMean === null) return w.code <= 2 ? "clear" : "cloudy";
  return (share !== null && share >= 0.5) || (w.cloudCoverMean !== null && w.cloudCoverMean <= 40) ? "clear" : "cloudy";
};


function CountUp({ value, ms = 900 }: { value: number; ms?: number }) {
  const [shown, setShown] = useState(() => (motionOff() ? value : 0));
  useEffect(() => {
    if (motionOff()) return;
    let frame = 0; const start = performance.now();
    const step = (now: number) => { const p = Math.min(1, (now - start) / ms); setShown(Math.round(value * (1 - Math.pow(1 - p, 3)) * (Number.isInteger(value) ? 1 : 10)) / (Number.isInteger(value) ? 1 : 10)); if (p < 1) frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, ms]);
  return <>{shown}</>;
}
/** 0 → value on mount (CSS transitions do the motion). */
function useArrive(value: number) {
  const [v, setV] = useState(() => (motionOff() ? value : 0));
  useEffect(() => { const id = requestAnimationFrame(() => setV(value)); return () => cancelAnimationFrame(id); }, [value]);
  return v;
}

/** Same open arc and 20/40/60/80 marks as Home; this value is the habit index. */
function StrengthRing({ value }: { value: number }) {
  const t = useT();
  const v = useArrive(value);
  return <div className="ii-ring" role="img" aria-label={t(`Habit index ${value} points`, `습관 지수 ${value}점`)}>
    <svg viewBox="0 0 320 150" aria-hidden="true">
      <path d={HOME_ARC_PATH} pathLength="100" className="ii-ring-track" />
      <path d={HOME_ARC_PATH} pathLength="100" className="ii-ring-fill" style={{strokeDasharray:100,strokeDashoffset:100-v}} />
      {STRENGTH_TICKS.map(tick=><circle key={tick.value} className="ii-ring-tick" data-scale={tick.value} cx={tick.x} cy={tick.y} r="1.8"/>)}
    </svg>
    <span className="ii-ring-num v2-num"><CountUp value={value} /><small>{t("pts", "점")}</small></span>
  </div>;
}
/** Historical habit-index points plus an all-kept upper bound, capped at the existing challenge end. */
function StrengthCurve({ series, forecast, endDate }: { series: Array<{ date: string; value: number }>; forecast: ReturnType<typeof strengthForecast>; endDate: string }) {
  const t = useT();
  const now = series.at(-1)?.value ?? 0, ahead = forecast.series.map((point: {value:number}) => point.value);
  if (series.length < 3 && ahead.length === 0) return null;
  const past = series.length >= 3 ? series.map(p => p.value) : [now];
  const total = Math.max(2, past.length + ahead.length);
  const w = 300, h = 100, y = (v: number) => h - 4 - (v / 100) * (h - 8), step = w / (total - 1);
  const pts = past.map((v, i) => [i * step, y(v)] as const), today = pts.at(-1)!;
  const line = pts.map(([x, yy], i) => `${i ? "L" : "M"}${x.toFixed(1)},${yy.toFixed(1)}`).join(" ");
  const aheadPts = ahead.map((v, i) => [(past.length + i) * step, y(v)] as const);
  const aheadLine = `M${today[0].toFixed(1)},${today[1].toFixed(1)} ` + aheadPts.map(([x, yy]) => `L${x.toFixed(1)},${yy.toFixed(1)}`).join(" ");
  const todayFrac = today[0] / w, todayAt = `${todayFrac * 100}%`;
  const label = (series.length >= 3 ? t(`Habit index: ${md(series[0].date)} ${series[0].value} points to ${now} now`, `습관 지수 변화: ${md(series[0].date)} ${series[0].value}점에서 현재 ${now}점`) : t(`Habit index ${now} points`, `습관 지수 현재 ${now}점`))
    + (ahead.length ? t(`. Keep all ${ahead.length} remaining to reach ${forecast.maxValue} points on ${md(endDate)}`, `. 남은 ${ahead.length}회 다 지키면 ${md(endDate)} ${forecast.maxValue}점`) : "");
  return <figure className="ii-curve-box" data-top-room={Math.max(...past, ...ahead) <= 80 || undefined} aria-label={label}>
    <figcaption className="ii-curve-cap"><span>{t("Index change", "지수 변화")}</span>{ahead.length > 0 && <span className="ii-curve-cap-ahead">{t(`Keep all ${ahead.length} remaining: ${forecast.maxValue} pts`, `남은 ${ahead.length}회 다 지키면 ${forecast.maxValue}점`)}</span>}</figcaption>
    <div className="ii-curve-plot">
      <svg className="ii-curve" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="ii-curve-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--v2-primary)" stopOpacity=".35" /><stop offset="1" stopColor="var(--v2-primary)" stopOpacity="0" /></linearGradient></defs>
        {HABIT_STAGES.slice(1).map(stage => stage.min).map(m => <line key={m} x1="0" x2={w} y1={y(m)} y2={y(m)} className="ii-curve-guide" />)}
        <g className="ii-curve-draw">
        {pts.length > 1 && <path d={`${line} L${today[0]},${h} L0,${h} Z`} className="ii-curve-area" fill="url(#ii-curve-g)" />}
        {pts.length > 1 && <path d={line} className="ii-curve-line" pathLength={1} />}
        {ahead.length > 0 && <path d={aheadLine} className="ii-curve-ahead" />}
        {ahead.length > 0 && <circle cx={aheadPts.at(-1)![0]} cy={aheadPts.at(-1)![1]} r="3" className="ii-curve-goal" />}
        <circle cx={today[0]} cy={today[1]} r="3.5" className="ii-curve-dot" />
        </g>
      </svg>
      <span className="ii-curve-y" aria-hidden="true">{HABIT_STAGES.slice(1).map(stage => <i key={stage.key} style={{ top: `${(y(stage.min) / h) * 100}%` }}>{t(stage.en,stage.ko)}</i>)}</span>
    </div>
    {ahead.length === 0
      ? <div className="ii-curve-x v2-num" aria-hidden="true"><span>{md(series[0]?.date ?? endDate)}</span><span>{md(series[Math.floor(series.length / 2)]?.date ?? endDate)}</span><span>{t("Current", "현재")}</span></div>
      : <div className="ii-curve-x ii-curve-x-ahead v2-num" aria-hidden="true">
        {series.length >= 3 && todayFrac > 0.2 && <span>{md(series[0].date)}</span>}
        <span className="ii-curve-x-today" style={{ left: todayAt }} data-edge={past.length === 1 || undefined}>{t("Current", "현재")}</span>
        {todayFrac < 0.8 && <span className="ii-curve-x-end">{md(endDate)}</span>}
      </div>}
  </figure>;
}
function Gauge({ rate, done, eligible }: { rate: number | null; done: number; eligible: number }) {
  const len = 2 * Math.PI * 52 * (240 / 360), fill = useArrive((rate ?? 0) / 100);
  return <div className="ii-gauge" role="img" aria-label={rate === null ? "아직 집계 전" : `달성률 ${rate}%, ${eligible}번 중 ${done}번`}>
    <svg viewBox="0 12 140 98" aria-hidden="true">
      <path d="M 24.97 100 A 52 52 0 1 1 115.03 100" className="ii-gauge-track" />
      <path d="M 24.97 100 A 52 52 0 1 1 115.03 100" className="ii-gauge-fill" style={{ strokeDasharray: len, strokeDashoffset: len * (1 - fill) }} />
    </svg>
    <span className="ii-gauge-num v2-num">{rate === null ? "–" : <><CountUp value={rate} /><small>%</small></>}</span>
    <span className="ii-gauge-sub v2-num">{done}/{eligible}</span>
  </div>;
}
/** A horizontal comparison bar (label, value %, a bar that grows). */
function Compare({ label, rate, days, tone, icon }: { label: string; rate: number | null; days?: number; tone?: "good" | "weak"; icon?: React.ReactNode }) {
  const w = useArrive(rate ?? 0);
  return <div className="ii-cmp" data-tone={tone}>
    <span className="ii-cmp-label">{icon}{label}{days !== undefined && <small className="v2-num">{days}일</small>}</span>
    <span className="ii-cmp-track"><i style={{ width: `${w}%` }} /></span>
    <b className="ii-cmp-val v2-num">{rate === null ? "–" : `${rate}%`}</b>
  </div>;
}

export default function ItemInsightsScreen({ projectId: given, itemId }: { projectId: string; itemId: string }) {
  const router = useRouter();
  const t = useT();
  const [planning, setPlanning] = useState(false);
  const sun = usePrefs().weekStart === "sun";
  const [projectId, setProjectId] = useState(given);
  const [tab, setTab] = useState<Tab>(() => { const kept = carriedTab; carriedTab = null; return kept ?? "glance"; });
  const [switching, setSwitching] = useState(false);
  const shape = (read: ChallengeRead) => {
    const row = read.insights.record.items.find(i => i.itemId === itemId);
    const listed = (read.view.listItems ?? []).find(i => i.id === itemId);
    return { view: read.view, insights: read.insights, title: read.title || read.view.experiment.title, startDate: read.view.experiment.startDate, endDate: read.view.experiment.endDate, weekdays: listed?.weekdays ?? EVERY_DAY, label: listed?.label ?? row?.label ?? "" };
  };
  // Opens with what was read ahead (item-insights-data.ts) and reads again behind it.
  const [data, setData] = useState<ReturnType<typeof shape> | null>(() => { const hit = rememberedChallenge(given); return hit ? shape(hit) : null; });
  const [weather, setWeather] = useState<Record<string, DayWeather> | null>(null);
  const [notes, setNotes] = useState<Array<{ date: string; body: string }>>([]);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [day, setDay] = useState<string | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const detailPanes = useRef<HTMLDivElement>(null);
  const detailOrder:Tab[]=["glance","pattern","next"];
  const detailSwipe=useTabSwipe(detailPanes,!day&&!planning,dir=>{const next=detailOrder[detailOrder.indexOf(tab)+dir];if(next)setTab(next);},dir=>Boolean(detailOrder[detailOrder.indexOf(tab)+dir]));

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (reload) forgetChallenge(given);
        const read = await readChallenge(given);
        if (!alive) return;
        const id = read.id, view = read.view;
        setProjectId(id);
        setData(shape(read));
        setFailed(false);
        // Weather and reflections are extras: the page shows without them.
        const today = kstToday(), to = today < view.experiment.endDate ? today : view.experiment.endDate;
        fetch(`/api/weather/daily?from=${view.experiment.startDate}&to=${to}`, { cache: "no-store", credentials: "same-origin" }).then(r => (r.ok ? r.json() as Promise<{ days?: Array<DayWeather & { date: string }> }> : null))
          .then(b => { if (alive && b?.days) setWeather(Object.fromEntries(b.days.map(d => [d.date, { ...d, precipitationMm: Number(d.precipitationMm) || 0 }]))); }, () => undefined);
        thirtyDaysApi.reflections(id).then(r => { if (alive) setNotes(r.reflections.map(x => ({ date: x.date, body: x.body }))); }, () => undefined);
      } catch { if (alive) setFailed(true); }
    })();
    return () => { alive = false; };
  }, [given, itemId, reload]);

  const today = kstToday();
  const model = useMemo(() => {
    if (!data) return null;
    const items = data.insights.record.items, row = items.find(i => i.itemId === itemId);
    if (!row) return null;
    const base = { byDate: row.byDate, startDate: data.startDate, endDate: data.endDate, today };
    const insights = computeItemInsights({ ...base, weekStartsOn: sun ? 0 : 1 });
    const strength = habitStrength(base);
    const links = habitLinks({ itemId, items, startDate: data.startDate, endDate: data.endDate, today });
    const weatherRates = weather ? weatherEffect({ ...base, weather, group: weatherGroup }) : null;
    const finish = finishLine(base);
    const forecast = strengthForecast({ strength, remainingDates: finish.remainingDates });
    const own = data.insights.items.find(i => i.itemId === itemId) as (ThirtyDaysInsightsResponse["items"][number] & { topCauses?: Array<{ cause: string; count: number }> }) | undefined;
    const causes = own?.topCauses ?? [];
    return { row, insights, strength, links, weatherRates, finish, forecast, own, causes, outlook: tomorrowOutlook({ insights, today, endDate: data.endDate, byDate: row.byDate }), goals: milestones({ insights, strength, finish }),
      plans: nextPlans({ label: data.label, insights, links, weatherRates, causes: causes as never[], finish }),
      misses: ((data.insights as unknown as { misses?: Miss[] }).misses ?? []).filter(m => m.itemId === itemId) };
  }, [data, itemId, today, sun, weather]);
  // Reflections that mention this habit (any word of its name of two or more letters).
  const mentions = useMemo(() => {
    if (!data) return [];
    const words = data.label.split(/[\s/·,()]+/).filter(w => [...w].length >= 2);
    return notes.filter(n => words.some(w => n.body.includes(w))).slice(0, 3).map(n => ({ ...n, words }));
  }, [notes, data]);

  // Named after where it was opened: Home, or the challenge itself (going back returns there, same tab and place).
  const [from] = useState(() => cameFrom.href);
  const back = { href: projectId ? challengeHref(projectId) : "/projects/30days", label: from === "/" ? "홈" : from?.startsWith("/projects/30days") && data?.title ? data.title : undefined };
  if (failed) return <AppShell active="projects" maxWidth={720} back={back}><section className="v2-panel ii-card"><p className="v2-meta" role="alert">현황을 불러오지 못했어요.</p><button type="button" className="v2-btn" onClick={() => setReload(n => n + 1)}>다시 시도</button></section></AppShell>;
  if (!data || !model) return <AppShell active="projects" maxWidth={720} back={back}><div className="ii-stack" aria-busy="true"><p className="v2-sr-only" role="status">현황 불러오는 중…</p><span className="v2-skel ii-skel-hero" /><span className="v2-skel ii-skel-card" /><span className="v2-skel ii-skel-card" /></div></AppShell>;

  const { insights: s, strength, links, weatherRates, finish, forecast, own, causes, outlook, goals, plans, misses } = model;
  const stage = habitStageAt(strength.value);
  const line = habitLine({ insights: s, strength, today, itemId });
  const weekNames = sun ? SUN_FIRST : WD;
  const causeName = (key: string) => CAUSES.find(([k]) => k === key)?.[1] ?? "기타";
  const causeTotal = causes.reduce((n, c) => n + c.count, 0);
  const order = sun ? [6, 0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
  const habits = (data.view.listItems ?? data.view.items).map(i => ({ id: i.id, label: i.label, rate: data.insights.items.find(x => x.itemId === i.id)?.rate ?? null }));
  // 패턴 캘린더 (2026-12-09, owner: "재밌는 데이터인데 더 한눈에… 캘린더도 재밌는데 월이 없네"): 요일별, 주별 달성률 and
  // 전체 기록 become one weekday-aligned calendar — each column is a weekday (its rate as a bar on top), each row a week
  // (its rate at the end, the running week marked as in progress), with the month written on the first day and each 1st.
  const cells = new Map(s.grid.map(c => [c.date, c]));
  const firstDay = s.grid[0]?.date, lastDay = s.grid.at(-1)?.date;
  const calRows: Array<{ start: string; days: string[]; rate: number | null; done: number; scored: number; current: boolean }> = [];
  if (firstDay && lastDay) for (let start = addDays(firstDay, -((new Date(`${firstDay}T00:00:00Z`).getUTCDay() - (sun ? 0 : 1) + 7) % 7)); start <= lastDay; start = addDays(start, 7)) {
    const days = Array.from({ length: 7 }, (_, k) => addDays(start, k)), states = days.map(d => cells.get(d)?.state);
    const done = states.filter(x => x === "done").length, scored = states.filter(x => x === "done" || x === "missed").length;
    calRows.push({ start, days, done, scored, rate: scored ? Math.round((done / scored) * 100) : null, current: days.includes(today) });
  }
  const rated = s.weekday ? order.filter(i => s.weekday![i].days > 0 && s.weekday![i].rate !== null) : [];
  const top = rated.length > 1 ? Math.max(...rated.map(i => s.weekday![i].rate!)) : null, low = rated.length > 1 ? Math.min(...rated.map(i => s.weekday![i].rate!)) : null;
  const tone = (i: number) => top === null || low === null || top === low ? undefined : s.weekday![i].rate === top ? "best" : s.weekday![i].rate === low ? "worst" : undefined;
  const dayNames = (list: number[]) => list.map(i => t(WD_EN[i], WD[i])).join(t(", ", "·"));
  const strong = rated.filter(i => tone(i) === "best"), weak = rated.filter(i => tone(i) === "worst");
  // Name the outlier, not a list: five strong days read as "only Monday lags".
  const rhythm = top === null || low === null ? null : top - low < 25 ? t("Even across the week", "요일마다 고르게 지켜요")
    : strong.length > 2 && weak.length <= 2 ? t(`Only ${dayNames(weak)} lags`, `${dayNames(weak)}요일만 약해요`)
    : weak.length > 2 && strong.length <= 2 ? t(`Only ${dayNames(strong)} stands out`, `${dayNames(strong)}요일만 강해요`)
    : t(`Strongest on ${dayNames(strong)}, weakest on ${dayNames(weak)}`, `${dayNames(strong)}요일에 강하고 ${dayNames(weak)}요일에 약해요`);
  const monthOf = (date: string) => t(MONTH_EN[Number(date.slice(5, 7)) - 1], `${Number(date.slice(5, 7))}월`);
  let n = 0; const delay = () => ({ ["--d" as string]: `${(n++) * 70}ms` });

  const switchTab = (next: Tab) => { setTab(next); tabsRef.current?.scrollIntoView({ block: "nearest", behavior: motionOff() ? "auto" : "smooth" }); };
  const dayMiss = day ? misses.find(m => m.date === day) : null, dayNote = day ? notes.find(x => x.date === day) : null, dayWeather = day && weather ? weather[day] : null;
  const dayState = day ? model.row.byDate[day] === undefined ? "unknown" : s.grid.find(c => c.date === day)?.state : null;

  return <AppShell active="projects" maxWidth={720} back={back}>
    <div className="ii-stack">
      <header className="ii-head ii-rise" style={delay()}>
        <span className="ii-head-icon" aria-hidden="true"><ItemIcon label={data.label} id={itemId} size={22} /></span>
        <div className="ii-head-text">
          {/* The title opens the challenge's other habits (2026-12-09, owner: "습관 제목에서도 눌러서 다른 습관 바로 볼 수 있게"). */}
          <h1 className="ii-title" lang="ko">{habits.length > 1 ? <button type="button" className="ii-title-switch" aria-haspopup="dialog" aria-expanded={switching} aria-label={t(`${data.label}, see another habit`, `${data.label}, 다른 습관 보기`)} onClick={() => setSwitching(true)}>{data.label}<CaretDown size={15} weight="bold" aria-hidden="true" /></button> : data.label}</h1>
          <p className="ii-sub v2-num">{data.title} · {md(data.startDate)}–{md(data.endDate)}</p>
        </div>
        <ItemMenu projectId={projectId} insights={false} item={{ id: itemId, label: data.label, weekdays: data.weekdays }} onChanged={() => { setReload(k => k + 1); }} />
      </header>

      {/* Habit strength: the page's headline. */}
      <section className="ii-strength ii-rise ii-growth-hero" style={delay()} aria-label={t("Habit growth", "습관 성장")}>
        <div className="ii-growth-content" aria-labelledby="ii-strength-h">
        <div className="ii-strength-top">
          <StrengthRing value={strength.value} />
          <div className="ii-strength-text">
            <p className="ii-k" id="ii-strength-h">{t("Habit index", "습관 지수")}{s.todayDone && <span className="ii-today-done"><Check size={12} strokeWidth={3} aria-hidden="true" />오늘 완료</span>}</p>
            <p className="ii-stage"><span data-stage={strength.stage}>{t(stage.en,stage.ko)}</span>{t(" stage", " 단계")}</p>
            <p className="ii-stage-line">{t(stage.lineEn,stage.lineKo)}</p>
          </div>
        </div>
        <StrengthCurve series={strength.series} forecast={forecast} endDate={data.endDate} />
        <ol className="ii-stages" aria-label={t("Growth stages", "성장 단계")}>{HABIT_STAGES.map(k => <li key={k.key} data-on={k.key === strength.stage || undefined} data-past={k.min < stage.min || undefined} title={t(`${k.en}: ${k.min}–${k.min===80?100:k.min+19} points`, `${k.ko}: ${k.min}–${k.min===80?100:k.min+19}점`)}>{t(k.en,k.ko)}</li>)}</ol>
        {/* One line (user, 2026-11-29); the line fits the situation and changes daily (2026-11-30, habitLine). */}
        <p className="ii-cite"><b className="v2-num">{s.daysSince}일째</b> · {line.text}{line.by && <span lang="en"> — {line.by}</span>}</p>
      </div>
      </section>

      <div ref={tabsRef} className="ii-tabs ii-rise" style={delay()} role="tablist" aria-label={t("Insight views", "현황 보기")} onKeyDown={event=>{const index=detailOrder.indexOf(tab),next=event.key==="ArrowRight"?detailOrder[index+1]:event.key==="ArrowLeft"?detailOrder[index-1]:event.key==="Home"?detailOrder[0]:event.key==="End"?detailOrder[2]:null;if(next){event.preventDefault();switchTab(next);document.getElementById(`ii-tab-${next}`)?.focus();}}}>
        {([["glance", "한눈에"], ["pattern", "패턴"], ["next", "다음 행동"]] as const).map(([key, name]) => <button key={key} id={`ii-tab-${key}`} type="button" role="tab" aria-controls="ii-detail-pane" tabIndex={tab===key?0:-1} aria-selected={tab === key} onClick={() => switchTab(key)}>{key==="glance"?t("At a glance",name):key==="pattern"?t("Patterns",name):t("Next step",name)}{key === "next" && plans.length > 0 && <i className="v2-num">{plans.length}</i>}</button>)}
      </div>

      <div ref={detailPanes} className="ii-detail-panes" id="ii-detail-pane" role="tabpanel" aria-labelledby={`ii-tab-${tab}`} {...detailSwipe}>
      {tab === "glance" && <div className="ii-pane" key="glance">
        <RecordDiscovery items={data.insights.record.items} today={today} startDate={data.startDate} endDate={data.endDate} projectId={projectId} itemId={itemId}/>
        <section className="ii-continuity" aria-label={t("Current rhythm", "지금의 흐름")}>
          <span className="discovery-kicker">{t("KEEPING YOUR RHYTHM", "조금씩, 이어지는 힘")}</span>
          <p><strong className="v2-num">{s.streak.current}</strong><span>{t("in a row", "회 연속 실천")}<small>{t(`Best ${s.streak.best}`, `최장 ${s.streak.best}회`)}</small></span></p>
        </section>
        <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-week-h">
          <div className="ii-row"><h2 id="ii-week-h" className="ii-h"><CalendarCheck size={16} weight="duotone" aria-hidden="true" />이번 주 흐름</h2><span className="ii-meta v2-num">이번 주 <b>{s.weekDone}일</b> 지켰어요</span></div>
          <ol className="ii-week">{s.week.map((d, i) => <li key={d.date} data-state={d.state} style={{ ["--i" as string]: i }}>
            <span className="ii-week-day">{weekNames[i]}</span>
            <span className="ii-week-dot" aria-label={`${md(d.date)} ${d.state === "done" ? "지킴" : d.state === "missed" ? "놓침" : d.state === "today" ? "오늘" : d.state === "off" ? "쉬는 날" : ""}`}>
              {d.state === "done" ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : d.state === "missed" ? <X size={13} strokeWidth={3} aria-hidden="true" /> : null}
            </span>
            <span className="ii-week-date v2-num">{Number(d.date.slice(8))}</span>
          </li>)}</ol>
        </section>

        {/* Finish line: where the challenge lands at the recent pace, and what the target still needs. */}
        <section className="ii-card ii-rise ii-finish-story insight-bleed" style={delay()} aria-labelledby="ii-finish-h">
          <div className="ii-row"><h2 id="ii-finish-h" className="ii-h"><Target size={16} weight="duotone" aria-hidden="true" />{t("This period", "이번 기간 전망")}</h2><span className="ii-meta v2-num">{md(data.endDate)} · {finish.includesToday ? t("Including today", "오늘 포함") : ""} {finish.remaining}{t(" remaining", "회 남음")}</span></div>
          <p className="ii-finish-action">{finish.total===0?t("Your next record is waiting", "다음 실천을 기다리고 있어요"):finish.remaining===0?t("This period is complete", "이번 기간을 마쳤어요"):finish.reachable&&!finish.secured?t(`Just ${finish.needed} more to reach ${finish.target}%`, `${finish.target}% 목표까지 ${finish.needed}회`):finish.secured?t("Your target is already secured", "목표를 이미 채웠어요"):t(`Keep all ${finish.remaining} remaining: ${finish.maxRate}%`, `${finish.remaining}회 다 지키면 ${finish.maxRate}%`)}</p>
          <p className="ii-finish-line v2-num">{finish.total === 0 ? t("No scheduled records yet.", "아직 집계할 기록이 없어요.") : finish.remaining === 0 ? <>{t("Final completion", "최종 달성률")} <b>{finish.maxRate}%</b> · {finish.done}/{finish.total}</> : finish.secured ? <>{t("Target secured", "목표 확보")} <b>{finish.target}%</b></> : <>{t("If you keep every remaining occasion", "남은 실천을 다 지키면")} <b>{finish.maxRate}%</b> · {finish.maxDone}/{finish.total}</>}</p>
          {finish.total > 0 && <FinishBar finish={finish} />}
          <div className="ii-forecast-facts">
            {finish.remaining > 0 && !finish.secured && !finish.reachable && <p>{finish.reachable ? t(`${finish.needed} of ${finish.remaining} remaining occasions to reach ${finish.target}%`, `남은 ${finish.remaining}회 중 ${finish.needed}회면 누적 ${finish.target}%`) : t(`The ${finish.target}% target is beyond this period's maximum.`, `누적 ${finish.target}% 목표는 이번 기간 상한을 넘어요.`)}</p>}
            {finish.remaining > 0 && finish.projectedRate !== null && finish.projected !== finish.maxDone && <p>{t("At your recent pace", "최근 실천 속도 기준 예상")} · {finish.projected}/{finish.total} ({finish.projectedRate}%)</p>}
          </div>
          {<button type="button" className="v2-btn ii-plan-next" onClick={() => setPlanning(true)}>{t("Save for next round", "다음 라운드에 담기")}</button>}
        </section>


        {goals.length > 0 && <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-goal-h">
          <h2 id="ii-goal-h" className="ii-h"><Flag size={16} weight="duotone" aria-hidden="true" />다음 이정표</h2>
          <ul className="ii-goals">{goals.map(g => <li key={g.kind}>
            <span className="ii-goal-icon" aria-hidden="true">{g.kind === "streak" ? <Fire size={16} weight="fill" /> : g.kind === "total" || g.kind === "finish" ? <Trophy size={16} weight="fill" /> : <Lightning size={16} weight="fill" />}</span>
            <span className="ii-goal-text"><b>{g.kind === "streak" ? t(`Keep ${g.goal} times in a row`, `연속 ${g.goal}회 실천`) : g.kind === "total" ? `누적 ${g.goal}회` : g.kind === "finish" ? `이번 기간 ${g.goal}회까지` : t(`${habitStageAt(g.goal).en} · ${g.goal} pts`, `${habitStageAt(g.goal).ko} ${g.goal}점`)}</b><small>{g.kind === "stage" ? t(`Keep the next ${g.left} occasions in a row`, `다음 ${g.left}회 연속 실천 시`) : `${g.left}회 남음`}</small></span>
          </li>)}</ul>
        </section>}
        <details className="ii-history-disclosure"><summary>{t("Detailed record", "상세 기록")}<span className="v2-num">{s.done}/{s.eligible}</span></summary>
        <div className="ii-grid2">
          <section className="ii-card ii-streaks" aria-label="연속 기록">
            <div><span className="ii-k"><Fire size={15} weight="fill" aria-hidden="true" />현재 연속</span><b className="ii-big v2-num" data-tone="accent"><CountUp value={s.streak.current} /><small>일</small></b></div>
            <div><span className="ii-k"><Trophy size={15} weight="fill" aria-hidden="true" />최장 연속</span><b className="ii-big v2-num"><CountUp value={s.streak.best} /><small>일</small></b></div>
          </section>
          <section className="ii-card ii-dates" aria-label="최근 기록">
            <div><span className="ii-k">최근 지킨 날</span><b className="v2-num">{md(s.lastDone)}</b></div>
            <div><span className="ii-k">최근 놓친 날</span><b className="v2-num">{md(s.lastMissed)}</b></div>
          </section>
        </div>

        <section className="ii-card ii-total" aria-labelledby="ii-total-h">
          <div className="ii-total-text">
            <h2 id="ii-total-h" className="ii-h">전체 누적 달성</h2>
            <p className="ii-counts v2-num"><span data-tone="done">{s.done}회 달성</span><span>{s.missed}회 놓침</span></p>
          </div>
          <Gauge rate={targetCompletionRate(s.done, s.eligible)} done={s.done} eligible={s.eligible} />
        </section>

        </details>
      </div>}

      {tab === "pattern" && <div className="ii-pane" key="pattern">
        {links && links.kept.rate !== null && links.missed.rate !== null && <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-link-h">
          <div className="ii-row"><h2 id="ii-link-h" className="ii-h"><LinkSimple size={16} weight="bold" aria-hidden="true" />다른 습관과의 연결</h2>{links.keystone && <span className="ii-pill" data-tone="up">핵심 습관</span>}</div>
          {links.kept.rate !== null && links.missed.rate !== null ? <>
            {links.keystone && <p className="ii-lead">지킨 날, 다른 습관도 <b>+{links.lift}%p</b></p>}
            <Compare label="이 습관을 지킨 날" rate={links.kept.rate} days={links.kept.days} tone="good" />
            <Compare label="놓친 날" rate={links.missed.rate} days={links.missed.days} tone="weak" />
          </> : null}
          {(links.partner || links.domino) && <ul className="ii-links">
            {links.partner && <li><b>‘{links.partner.label}’</b>과 함께 움직여요<small className="v2-num">{links.partner.days}일 중 {links.partner.agree}% 같은 결과</small></li>}
            {links.domino && <li data-tone="weak"><b>‘{links.domino.label}’</b>도 함께 무너져요<small className="v2-num">이 습관을 놓친 날의 {links.domino.missedTogether}%</small></li>}
          </ul>}
        </section>}

        <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-when-h">
          <h2 id="ii-when-h" className="ii-h"><Compass size={16} weight="duotone" aria-hidden="true" />언제 잘 지키나요</h2>
          {weatherRates && Object.keys(weatherRates).length > 0 ? <div className="ii-cmps">
            {weatherRates.clear && <Compare label="맑은 날" rate={weatherRates.clear.rate} days={weatherRates.clear.days} icon={<Sun size={14} weight="duotone" aria-hidden="true" />} />}
            {weatherRates.cloudy && <Compare label="흐린 날" rate={weatherRates.cloudy.rate} days={weatherRates.cloudy.days} icon={<Cloud size={14} weight="duotone" aria-hidden="true" />} />}
            {weatherRates.wet && <Compare label="비·눈" rate={weatherRates.wet.rate} days={weatherRates.wet.days} icon={<CloudRain size={14} weight="duotone" aria-hidden="true" />} />}
            {weatherRates.cold && <Compare label="추운 날 (3°C 이하)" rate={weatherRates.cold.rate} days={weatherRates.cold.days} icon={<Snowflake size={14} weight="duotone" aria-hidden="true" />} />}
          </div> : null}
          <div className="ii-grid2 ii-grid2-even">
            <div className="ii-mini"><span className="ii-k"><ArrowsClockwise size={15} weight="bold" aria-hidden="true" />놓친 다음 날</span><b className="ii-big v2-num">{s.recovery.rate === null ? "–" : <><CountUp value={s.recovery.rate} /><small>%</small></>}</b></div>
            <div className="ii-mini"><span className="ii-k"><Clock size={15} weight="bold" aria-hidden="true" />보통 체크 시간</span><b className="ii-big v2-num">{own?.medianCheckTime && (own.checkTimeSamples ?? 0) >= 3 ? own.medianCheckTime : "–"}</b></div>
          </div>
        </section>

        {causes.length > 0 && <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-cause-h">
          <div className="ii-row"><h2 id="ii-cause-h" className="ii-h"><WarningCircle size={16} weight="duotone" aria-hidden="true" />놓친 이유</h2><span className="ii-meta v2-num">{causeTotal}번 기록</span></div>
          <div className="ii-cmps">{causes.slice(0, 4).map(c => <Compare key={c.cause} label={causeName(c.cause)} rate={Math.round((c.count / causeTotal) * 100)} days={undefined} tone="weak" />)}</div>
        </section>}

        <section className="ii-card ii-rise ii-pattern-cal" style={delay()} aria-labelledby="ii-grid-h">
          <div className="ii-row"><h2 id="ii-grid-h" className="ii-h"><Flag size={16} weight="duotone" aria-hidden="true" />{t("Record by weekday and week", "요일·주별 기록")}</h2>
            {s.trend && <span className="ii-pill v2-num" data-tone={s.trend.delta >= 0 ? "up" : "down"}>{t("Last 2 weeks", "최근 2주")} {s.trend.delta >= 0 ? "+" : ""}{s.trend.delta}%p</span>}</div>
          {rhythm && <p className="ii-pcal-rhythm">{rhythm}</p>}
          <div className="ii-cells ii-pcal">
            {s.weekday && <>{order.map(i => { const w = s.weekday![i]; return <span key={`r${i}`} className="ii-pcal-rate" data-tone={tone(i)} style={{ ["--v" as string]: w.rate ?? 0 }} aria-label={t(`${WD_EN[i]} ${w.rate ?? "–"}%`, `${WD[i]}요일 ${w.rate ?? "–"}%`)}><b className="v2-num">{w.rate ?? "–"}</b><i aria-hidden="true" /></span>; })}<span aria-hidden="true" /></>}
            {order.map(i => <span key={`n${i}`} className="ii-pcal-name" data-tone={s.weekday ? tone(i) : undefined} aria-hidden="true">{t(WD_EN[i], WD[i])}</span>)}<span className="ii-pcal-name" aria-hidden="true">{t("Week", "주간")}</span>
            {calRows.map((row, r) => <div key={row.start} className="ii-pcal-row" style={{ display: "contents" }}>
              {row.days.map((date, k) => { const c = cells.get(date); if (!c) return <span key={date} className="ii-pcal-cell" aria-hidden="true" />;
                const miss = misses.find(m => m.date === c.date), w = weather?.[c.date], month = date === firstDay || date.endsWith("-01");
                return <span key={date} className="ii-pcal-cell" style={{ ["--i" as string]: Math.min(r * 7 + k, 60) }}><button type="button" data-state={c.state} data-month={month || undefined} disabled={c.state === "future"} onClick={() => setDay(c.date)} aria-label={`${md(c.date)} ${c.state === "done" ? "지킴" : c.state === "missed" ? "놓침" : c.state === "off" ? "쉬는 날" : c.state === "today" ? "오늘" : ""}${w && weatherGroup(w) === "wet" ? t(", rain or snow", ", 비·눈") : ""}${miss ? t(", missed reason recorded", ", 놓친 이유 기록") : ""}`}>
                  {month && <small>{monthOf(date)}</small>}<span className="v2-num">{Number(c.date.slice(8))}</span>{miss && <i className="ii-cell-mark" aria-hidden="true" />}{w && weatherGroup(w) === "wet" && <i className="ii-cell-rain" aria-hidden="true" />}
                </button></span>; })}
              {row.rate === null ? <span className="ii-pcal-week" aria-hidden="true" /> : <span className="ii-pcal-week" data-current={row.current || undefined} style={{ ["--w" as string]: `${row.rate}%` }} aria-label={t(`Week of ${md(row.start)}: ${row.rate}%${row.current ? ", in progress" : ""}`, `${md(row.start)} 주 ${row.rate}%${row.current ? ", 진행 중" : ""}`)}><b className="v2-num">{row.rate}<small>%</small></b><i aria-hidden="true" /></span>}
            </div>)}
          </div>
          <span className="ii-legend ii-pcal-legend"><i data-state="done" />{t("Kept", "지킴")}<i data-state="missed" />{t("Missed", "놓침")}<i data-state="off" />{t("Off", "쉼")}{weather&&<><i className="ii-cell-weather-legend"/>{t("Rain/snow","비·눈")}</>}<i className="ii-pcal-legend-now" />{t("This week", "이번 주")}</span>
        </section>
      </div>}

      {tab === "next" && <div className="ii-pane" key="next">
        {outlook && <section className="ii-card ii-outlook ii-rise" style={delay()} data-level={outlook.level} aria-labelledby="ii-out-h">
          <div className="ii-outlook-top">
            <div><h2 id="ii-out-h" className="ii-h">내일({WD[outlook.weekday]}) 전망</h2>
              <p className="ii-outlook-word">{outlook.level === "high" ? "안정적이에요" : outlook.level === "mid" ? "보통이에요" : "흔들리기 쉬운 날"}</p></div>
            <b className="ii-outlook-num v2-num"><CountUp value={outlook.chance} /><small>%</small></b>
          </div>
        </section>}

        <section className="ii-rise" style={delay()} aria-labelledby="ii-plan-h">
          <HabitTips plans={plans}/>
        </section>

        {mentions.length > 0 && <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-note-h">
          <h2 id="ii-note-h" className="ii-h"><NotePencil size={16} weight="duotone" aria-hidden="true" />회고 속 이 습관</h2>
          <ul className="ii-notes">{mentions.map(m => <li key={m.date}><span className="ii-note-date v2-num">{md(m.date)}</span><p lang="ko">{highlight(m.body, m.words)}</p></li>)}</ul>
        </section>}
      </div>}

      </div>

      <button type="button" className="v2-btn ii-back-btn" onClick={() => router.push(challengeHref(projectId))}>챌린지로 돌아가기</button>
    </div>

    {switching && <CalendarSheet label={t("Other habits", "다른 습관 보기")} onClose={() => setSwitching(false)}>
      <section className="ii-switch" aria-labelledby="ii-switch-h"><h3 id="ii-switch-h">{data.title}</h3>
        <ul>{habits.map(h => <li key={h.id}><button type="button" aria-current={h.id === itemId ? "page" : undefined} onClick={() => { setSwitching(false); if (h.id === itemId) return; carriedTab = tab; router.replace(itemInsightsHref(projectId, h.id)); }}>
          <span className="round-ring" data-kept={h.rate !== null && h.rate >= TARGET_RATE || undefined} style={{ ["--p" as string]: h.rate ?? 0 }}><ItemIcon label={h.label} id={h.id} size={17} /></span>
          <span className="ii-switch-label" lang="ko">{h.label}</span><span className="ii-switch-rate v2-num">{h.rate === null ? "–" : `${h.rate}%`}</span>{h.id === itemId ? <Check size={16} aria-hidden="true" className="ii-switch-check" /> : <span className="ii-switch-check" aria-hidden="true" />}
        </button></li>)}</ul>
      </section>
    </CalendarSheet>}
    {planning && <CalendarSheet label={t("Next round", "다음 라운드")} onClose={() => setPlanning(false)}><ThirtyDaysReport projectId={projectId} view={data.view} name={data.title ?? data.label} today={today} prepareNext seedItemId={itemId} onClose={()=>setPlanning(false)} /></CalendarSheet>}
    {day && <CalendarSheet label={`${md(day)} 기록`} onClose={() => setDay(null)} className="ii-day-sheet">
      <div className="ii-day">
        <h2 className="ii-h">{md(day)} ({SUN_FIRST[new Date(`${day}T00:00:00Z`).getUTCDay()]})</h2>
        <p className="ii-day-state" data-state={dayState}>{dayState === "done" ? <><Check size={15} strokeWidth={3} aria-hidden="true" />지켰어요</> : dayState === "missed" ? <><X size={15} strokeWidth={3} aria-hidden="true" />놓쳤어요</> : dayState === "off" ? "쉬는 날이었어요" : dayState === "unknown" ? t("No record", "기록이 없어요.") : "오늘이에요"}</p>
        {dayWeather && <p className="ii-meta v2-num">{weatherGroup(dayWeather) === "wet" ? "비·눈" : weatherGroup(dayWeather) === "clear" ? "맑음" : "흐림"} · {Math.round(dayWeather.tempMin)}° / {Math.round(dayWeather.tempMax)}°</p>}
        {dayMiss && <div className="ii-day-miss"><span className="ii-k">놓친 이유</span><p>{dayMiss.causes.map(causeName).join(" · ") || "–"}{dayMiss.note ? ` — ${dayMiss.note}` : ""}</p></div>}
        {dayNote && <div className="ii-day-note"><span className="ii-k">그날의 회고</span><p lang="ko">{dayNote.body}</p></div>}
        {!dayMiss && !dayNote && !dayWeather && <p className="ii-meta">이날 남긴 기록이 없어요.</p>}
      </div>
    </CalendarSheet>}
  </AppShell>;
}

/** Progress to the end of the challenge: kept so far, the projected rest at the current pace, and the target line. */
function FinishBar({ finish }: { finish: ReturnType<typeof finishLine> }) {
  const done = finish.total ? (finish.done / finish.total) * 100 : 0;
  const proj = finish.total ? (Math.max(0, finish.maxDone - finish.done) / finish.total) * 100 : 0;
  return <div className="ii-finish ii-finish-bar" aria-hidden="true">
    <span className="ii-finish-done" style={{ width: `${done}%` }} />
    <span className="ii-finish-proj" style={{ left: `${done}%`, width: `${proj}%` }} />
    <span className="ii-finish-target" style={{ left: `${finish.target}%` }}><i className="v2-num">{finish.target}%</i></span>
  </div>;
}

/** The body with this habit's words marked. */
function highlight(body: string, words: string[], limit = 140) {
  const text = limit && body.length > limit ? `${body.slice(0, limit)}…` : body;
  const re = new RegExp(`(${words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "g");
  return text.split(re).map((part, i) => (words.includes(part) ? <mark key={i}>{part}</mark> : part));
}
