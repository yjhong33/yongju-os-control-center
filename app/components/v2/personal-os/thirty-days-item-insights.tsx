"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { ArrowsClockwise, CalendarCheck, ChartLineUp, Clock, CloudRain, Compass, Fire, Flag, Lightning, LinkSimple, NotePencil, PushPin, Snowflake, Sun, Cloud, Target, Trophy, WarningCircle } from "@phosphor-icons/react/ssr";
import AppShell from "../app-shell";
import CalendarSheet from "../calendar/calendar-sheet";
import HabitHeroCarousel from "./habit-hero-carousel";
import ThirtyDaysReport from "./thirty-days-report";
import { usePrefs, useT } from "../settings/preferences";
import { ItemIcon } from "./item-icon";
import ItemMenu from "./item-actions";
import { CAUSES } from "./thirty-days-misses";
import { challengeHref, EVERY_DAY, thirtyDaysApi, type ThirtyDaysInsightsResponse } from "./thirty-days-data";
import { cameFrom, forgetChallenge, readChallenge, rememberedChallenge, type ChallengeRead } from "./item-insights-data";
import { computeItemInsights, finishLine, habitLine, habitLinks, habitStrength, milestones, nextPlans, strengthForecast, targetCompletionRate, tomorrowOutlook, weatherEffect } from "@/lib/personal-os/item-insights.mjs";
import "./item-insights.css";

/**
 * 현황 보기 (2026-11-29). One habit of one challenge, in three parts:
 *  - 한눈에: how rooted it is (habit strength, a curve over time, the stage it is in), streaks, the total, this week, where
 *    the challenge will land at this pace and what the target still needs, and the next milestones;
 *  - 패턴: what it is tied to (does keeping it lift the other habits; which habit moves with it; which one falls with
 *    it), when it breaks (weekday, weather, cold days, the day after a miss, the reasons recorded), weekly rates and the
 *    whole period — each day opens its own record (weather, reasons, the day's reflection);
 *  - 다음 행동: tomorrow's outlook, one to three plans chosen from what the record shows (each with its evidence; one
 *    can be pinned as "나의 규칙"), and what the reflections said about this habit.
 * The second round (user: "go beyond the reference; think about what this app is for"): the app is a self-observation
 * experiment, so the page answers why and what next, not only how many. Counts and fixed templates over the existing
 * insights record, daily weather and reflections — no new API and no model call.
 */
type Tab = "glance" | "pattern" | "next";
type DayWeather = { code: number; tempMax: number; tempMin: number; precipitationMm: number; sunshineHours: number | null; daylightHours: number | null; cloudCoverMean: number | null };
type Miss = { date: string; itemId: string; causes: string[]; note: string | null };
const kstToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
const md = (iso: string | null) => (iso ? `${Number(iso.slice(5, 7))}.${Number(iso.slice(8, 10))}` : "–");
const WD = ["월", "화", "수", "목", "금", "토", "일"]; // Mon … Sun
const SUN_FIRST = ["일", "월", "화", "수", "목", "금", "토"];
const motionOff = () => typeof window !== "undefined" && (window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce");
// The same day classes as the insights tab: 비·눈 ≥ 1 mm; 맑음 = sun for half the daylight or mean cloud ≤ 40 %.
const weatherGroup = (w: DayWeather) => {
  if (w.precipitationMm >= 1) return "wet";
  const share = w.sunshineHours !== null && w.daylightHours ? w.sunshineHours / w.daylightHours : null;
  if (share === null && w.cloudCoverMean === null) return w.code <= 2 ? "clear" : "cloudy";
  return (share !== null && share >= 0.5) || (w.cloudCoverMean !== null && w.cloudCoverMean <= 40) ? "clear" : "cloudy";
};
const STAGES = { seed: { name: "씨앗", line: "막 심었어요. 지금은 매일이 의미 있어요." }, sprout: { name: "새싹", line: "싹이 났어요. 흔들려도 다시 서는 연습 중이에요." }, rooted: { name: "뿌리", line: "뿌리를 내렸어요. 하루 놓쳐도 쉽게 뽑히지 않아요." }, auto: { name: "안정", line: "최근 실천이 꾸준히 쌓이고 있어요." } } as const;
const PIN_KEY = (id: string) => `yj-habit-plan:${id}`;
const readPin = (id: string): { title: string; body: string } | null => { try { const v = localStorage.getItem(PIN_KEY(id)); return v ? JSON.parse(v) : null; } catch { return null; } };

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

/** Habit strength: a full ring with the stage marks at 30 / 60 / 80. */
function StrengthRing({ value }: { value: number }) {
  const t = useT();
  const r = 46, c = 2 * Math.PI * r, v = useArrive(value);
  return <div className="ii-ring" role="img" aria-label={t(`Habit index ${value} points`, `습관 지수 ${value}점`)}>
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <defs><linearGradient id="ii-ring-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--ii-ring-a)" /><stop offset="1" stopColor="var(--ii-ring-b)" /></linearGradient></defs>
      <circle cx="60" cy="60" r={r} className="ii-ring-track" />
      <circle cx="60" cy="60" r={r} className="ii-ring-fill" style={{ strokeDasharray: c, strokeDashoffset: c * (1 - v / 100) }} />
      {[30, 60, 80].map(m => { const a = (m / 100) * 2 * Math.PI - Math.PI / 2; return <circle key={m} cx={60 + r * Math.cos(a)} cy={60 + r * Math.sin(a)} r="2.6" className="ii-ring-mark" data-on={value >= m || undefined} />; })}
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
  const label = (series.length >= 3 ? `습관 지수 변화: ${md(series[0].date)} ${series[0].value}점에서 현재 ${now}점` : `습관 지수 현재 ${now}점`)
    + (ahead.length ? `. 남은 ${ahead.length}회 모두 지키면 ${md(endDate)} 최대 ${forecast.maxValue}점` : "");
  return <figure className="ii-curve-box" aria-label={label}>
    <figcaption className="ii-curve-cap"><span>{t("Index change", "지수 변화")}</span><span className="v2-num">{series.length >= 3 ? `${series[0].value} → ${now}점` : `${now}점`}{ahead.length > 0 && <span className="ii-curve-cap-ahead"> · {t("Period maximum", "기간 내 최대")} {forecast.maxValue}점</span>}</span></figcaption>
    <div className="ii-curve-plot">
      <svg className="ii-curve" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="ii-curve-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--v2-primary)" stopOpacity=".35" /><stop offset="1" stopColor="var(--v2-primary)" stopOpacity="0" /></linearGradient></defs>
        {[30, 60, 80].map(m => <line key={m} x1="0" x2={w} y1={y(m)} y2={y(m)} className="ii-curve-guide" />)}
        {pts.length > 1 && <path d={`${line} L${today[0]},${h} L0,${h} Z`} className="ii-curve-area" fill="url(#ii-curve-g)" />}
        {pts.length > 1 && <path d={line} className="ii-curve-line" pathLength={1} />}
        {ahead.length > 0 && <path d={aheadLine} className="ii-curve-ahead" />}
        {ahead.length > 0 && <circle cx={aheadPts.at(-1)![0]} cy={aheadPts.at(-1)![1]} r="3" className="ii-curve-goal" />}
        <circle cx={today[0]} cy={today[1]} r="3.5" className="ii-curve-dot" />
      </svg>
      <span className="ii-curve-y" aria-hidden="true">{([[80, "안정"], [60, "뿌리"], [30, "새싹"]] as const).map(([m, name]) => <i key={m} style={{ top: `${(y(m) / h) * 100}%` }}>{name}</i>)}</span>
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
  const [tab, setTab] = useState<Tab>("glance");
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
  const [pin, setPin] = useState<{ title: string; body: string } | null>(() => (typeof window === "undefined" ? null : readPin(itemId)));
  const tabsRef = useRef<HTMLDivElement>(null);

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
  const stage = STAGES[strength.stage as keyof typeof STAGES];
  const line = habitLine({ insights: s, strength, today, itemId });
  const weekNames = sun ? SUN_FIRST : WD;
  const causeName = (key: string) => CAUSES.find(([k]) => k === key)?.[1] ?? "기타";
  const causeTotal = causes.reduce((n, c) => n + c.count, 0);
  const maxWeek = Math.max(1, ...s.weeks.map(w => w.rate ?? 0));
  const order = sun ? [6, 0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
  let n = 0; const delay = () => ({ ["--d" as string]: `${(n++) * 70}ms` });
  const choosePin = (plan: { title: string; body: string } | null) => { setPin(plan); try { if (plan) localStorage.setItem(PIN_KEY(itemId), JSON.stringify(plan)); else localStorage.removeItem(PIN_KEY(itemId)); } catch { /* this visit only */ } };
  const switchTab = (next: Tab) => { setTab(next); tabsRef.current?.scrollIntoView({ block: "nearest", behavior: motionOff() ? "auto" : "smooth" }); };
  const dayMiss = day ? misses.find(m => m.date === day) : null, dayNote = day ? notes.find(x => x.date === day) : null, dayWeather = day && weather ? weather[day] : null;
  const dayState = day ? model.row.byDate[day] === undefined ? "unknown" : s.grid.find(c => c.date === day)?.state : null;

  return <AppShell active="projects" maxWidth={720} back={back}>
    <div className="ii-stack">
      <header className="ii-head ii-rise" style={delay()}>
        <span className="ii-head-icon" aria-hidden="true"><ItemIcon label={data.label} id={itemId} size={22} /></span>
        <div className="ii-head-text">
          <h1 className="ii-title" lang="ko">{data.label}</h1>
          <p className="ii-sub v2-num">{data.title} · {md(data.startDate)}–{md(data.endDate)}</p>
        </div>
        <ItemMenu projectId={projectId} insights={false} item={{ id: itemId, label: data.label, weekdays: data.weekdays }} onChanged={() => { setReload(k => k + 1); }} />
      </header>

      {/* Habit strength: the page's headline. */}
      <HabitHeroCarousel key={`${projectId}:${itemId}`} startDate={data.startDate} endDate={data.endDate} today={today} byDate={model.row.byDate} sunday={sun} onOpenDay={setDay} style={delay()}>
        <div className="ii-growth-content" aria-labelledby="ii-strength-h">
        <div className="ii-strength-top">
          <StrengthRing value={strength.value} />
          <div className="ii-strength-text">
            <p className="ii-k" id="ii-strength-h">{t("Habit index", "습관 지수")}{s.todayDone && <span className="ii-today-done"><Check size={12} strokeWidth={3} aria-hidden="true" />오늘 완료</span>}</p>
            <p className="ii-stage"><span data-stage={strength.stage}>{stage.name}</span> 단계</p>
            <p className="ii-stage-line">{stage.line}</p>
          </div>
        </div>
        <StrengthCurve series={strength.series} forecast={forecast} endDate={data.endDate} />
        <p className="ii-meta">{t("Upper bound if every remaining occasion is kept", "남은 실천을 모두 지킨 경우의 상한")} · {finish.remaining}{t(" times", "회")}</p>
        <ol className="ii-stages" aria-label="단계">{(["seed", "sprout", "rooted", "auto"] as const).map(k => <li key={k} data-on={k === strength.stage || undefined} data-past={["seed", "sprout", "rooted", "auto"].indexOf(k) < ["seed", "sprout", "rooted", "auto"].indexOf(strength.stage) || undefined}>{STAGES[k].name}</li>)}</ol>
        {/* One line (user, 2026-11-29); the line fits the situation and changes daily (2026-11-30, habitLine). */}
        <p className="ii-cite"><b className="v2-num">{s.daysSince}일째</b> · {line.text}{line.by && <> — {line.by}</>}</p>
      </div>
      </HabitHeroCarousel>

      {pin && <section className="ii-pin ii-rise" style={delay()} aria-label="나의 규칙"><PushPin size={16} weight="fill" aria-hidden="true" /><div><b>{pin.title}</b><span>{pin.body}</span></div>
        <button type="button" className="v2-icon-btn" aria-label="규칙 내리기" onClick={() => choosePin(null)}><X size={15} aria-hidden="true" /></button></section>}

      <div ref={tabsRef} className="ii-tabs ii-rise" style={delay()} role="tablist" aria-label="현황 보기">
        {([["glance", "한눈에"], ["pattern", "패턴"], ["next", "다음 행동"]] as const).map(([key, name]) => <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => switchTab(key)}>{name}{key === "next" && plans.length > 0 && <i className="v2-num">{plans.length}</i>}</button>)}
      </div>

      {tab === "glance" && <div className="ii-pane" key="glance">
        <div className="ii-grid2 ii-rise" style={delay()}>
          <section className="ii-card ii-streaks" aria-label="연속 기록">
            <div><span className="ii-k"><Fire size={15} weight="fill" aria-hidden="true" />현재 연속</span><b className="ii-big v2-num" data-tone="accent"><CountUp value={s.streak.current} /><small>일</small></b></div>
            <div><span className="ii-k"><Trophy size={15} weight="fill" aria-hidden="true" />최장 연속</span><b className="ii-big v2-num"><CountUp value={s.streak.best} /><small>일</small></b></div>
          </section>
          <section className="ii-card ii-dates" aria-label="최근 기록">
            <div><span className="ii-k">최근 지킨 날</span><b className="v2-num">{md(s.lastDone)}</b></div>
            <div><span className="ii-k">최근 놓친 날</span><b className="v2-num">{md(s.lastMissed)}</b></div>
          </section>
        </div>

        <section className="ii-card ii-total ii-rise" style={delay()} aria-labelledby="ii-total-h">
          <div className="ii-total-text">
            <h2 id="ii-total-h" className="ii-h">전체 누적 달성</h2>
            <p className="ii-counts v2-num"><span data-tone="done">{s.done}회 달성</span><span>{s.missed}회 놓침</span></p>
          </div>
          <Gauge rate={targetCompletionRate(s.done, s.eligible)} done={s.done} eligible={s.eligible} />
        </section>

        {/* Finish line: where the challenge lands at the recent pace, and what the target still needs. */}
        <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-finish-h">
          <div className="ii-row"><h2 id="ii-finish-h" className="ii-h"><Target size={16} weight="duotone" aria-hidden="true" />{t("This period", "이번 기간 전망")}</h2><span className="ii-meta v2-num">{md(data.endDate)} · {finish.includesToday ? t("Including today", "오늘 포함") : ""} {finish.remaining}{t(" remaining", "회 남음")}</span></div>
          <p className="ii-finish-line v2-num">{finish.total === 0 ? t("No scheduled records yet.", "아직 집계할 기록이 없어요.") : finish.remaining === 0 ? <>{t("Final completion", "최종 달성률")} <b>{finish.maxRate}%</b> · {finish.done}/{finish.total}</> : finish.secured ? <>{t("Target secured", "목표 확보")} <b>{finish.target}%</b></> : <>{t("Maximum this period", "이번 기간 최대")} <b>{finish.maxRate}%</b> · {finish.maxDone}/{finish.total}</>}</p>
          {finish.total > 0 && <FinishBar finish={finish} />}
          <div className="ii-forecast-facts">
            {finish.remaining > 0 && finish.total > 0 && <p>{t(`If all ${finish.remaining} remaining occasions are kept`, `남은 ${finish.remaining}회를 모두 지키면`)} · {finish.maxDone}/{finish.total} ({finish.maxRate}%)</p>}
            {finish.remaining > 0 && !finish.secured && <p>{finish.reachable ? t(`${finish.needed} of ${finish.remaining} remaining occasions to reach ${finish.target}%`, `남은 ${finish.remaining}회 중 ${finish.needed}회면 누적 ${finish.target}%`) : t(`The ${finish.target}% target is beyond this period's maximum.`, `누적 ${finish.target}% 목표는 이번 기간 상한을 넘어요.`)}</p>}
            {finish.remaining > 0 && finish.projectedRate !== null && <p>{t("At your recent pace", "최근 실천 속도 기준 예상")} · {finish.projected}/{finish.total} ({finish.projectedRate}%)</p>}
          </div>
          {(!finish.reachable || forecast.maxValue < 80 || finish.remaining === 0) && <button type="button" className="v2-btn ii-plan-next" onClick={() => setPlanning(true)}>{t("Plan the next period", "다음 기간 계획")}</button>}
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

        {goals.length > 0 && <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-goal-h">
          <h2 id="ii-goal-h" className="ii-h"><Flag size={16} weight="duotone" aria-hidden="true" />다음 이정표</h2>
          <ul className="ii-goals">{goals.map(g => <li key={g.kind}>
            <span className="ii-goal-icon" aria-hidden="true">{g.kind === "streak" ? <Fire size={16} weight="fill" /> : g.kind === "total" || g.kind === "finish" ? <Trophy size={16} weight="fill" /> : <Lightning size={16} weight="fill" />}</span>
            <span className="ii-goal-text"><b>{g.kind === "streak" ? t(`Keep ${g.goal} times in a row`, `연속 ${g.goal}회 실천`) : g.kind === "total" ? `누적 ${g.goal}회` : g.kind === "finish" ? `이번 기간 ${g.goal}회까지` : `${g.goal >= 80 ? "안정" : g.goal >= 60 ? "뿌리" : "새싹"} ${g.goal}점`}</b><small>{g.kind === "stage" ? t(`Keep the next ${g.left} occasions in a row`, `다음 ${g.left}회 연속 실천 시`) : `${g.left}회 남음`}</small></span>
          </li>)}</ul>
        </section>}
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

        {s.weekday && <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-wd-h">
          <div className="ii-row"><h2 id="ii-wd-h" className="ii-h"><Lightning size={16} weight="duotone" aria-hidden="true" />요일별</h2>
            {s.bestDay && s.worstDay && s.bestDay.weekday !== s.worstDay.weekday && <span className="ii-meta">{WD[s.bestDay.weekday]}요일 강함 · {WD[s.worstDay.weekday]}요일 약함</span>}</div>
          <ol className="ii-bars ii-bars-wd">{order.map((index, i) => { const w = s.weekday![index]; return <li key={index} data-best={s.bestDay?.weekday === index || undefined} data-worst={s.worstDay?.weekday === index || undefined} style={{ ["--h" as string]: `${Math.max(6, w.rate ?? 0)}%`, ["--i" as string]: i }}>
            <span className="ii-bar-val v2-num">{w.rate ?? "–"}</span><span className="ii-bar" aria-hidden="true" /><span className="ii-bar-label">{WD[index]}</span>
          </li>; })}</ol>
        </section>}

        {causes.length > 0 && <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-cause-h">
          <div className="ii-row"><h2 id="ii-cause-h" className="ii-h"><WarningCircle size={16} weight="duotone" aria-hidden="true" />놓친 이유</h2><span className="ii-meta v2-num">{causeTotal}번 기록</span></div>
          <div className="ii-cmps">{causes.slice(0, 4).map(c => <Compare key={c.cause} label={causeName(c.cause)} rate={Math.round((c.count / causeTotal) * 100)} days={undefined} tone="weak" />)}</div>
        </section>}

        {s.weeks.length > 1 && <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-weeks-h">
          <div className="ii-row"><h2 id="ii-weeks-h" className="ii-h"><ChartLineUp size={16} weight="duotone" aria-hidden="true" />주별 달성률</h2>
            {s.trend && <span className="ii-pill v2-num" data-tone={s.trend.delta >= 0 ? "up" : "down"}>최근 2주 {s.trend.delta >= 0 ? "+" : ""}{s.trend.delta}%p</span>}</div>
          <ol className="ii-bars" aria-label="주별 달성률">{s.weeks.map((w, i) => <li key={w.weekStart} style={{ ["--h" as string]: `${Math.max(6, Math.round(((w.rate ?? 0) / maxWeek) * 100))}%`, ["--i" as string]: i }}>
            <span className="ii-bar-val v2-num">{w.rate}%</span><span className="ii-bar" aria-hidden="true" /><span className="ii-bar-label v2-num">{md(w.weekStart)}</span>
          </li>)}</ol>
        </section>}

        <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-grid-h">
          <div className="ii-row"><h2 id="ii-grid-h" className="ii-h"><Flag size={16} weight="duotone" aria-hidden="true" />전체 기록</h2><span className="ii-legend"><i data-state="done" />지킴<i data-state="missed" />놓침<i data-state="off" />쉼</span></div>
          <ol className="ii-cells" style={{ ["--cols" as string]: Math.min(10, s.grid.length) }}>{s.grid.map((c, i) => {
            const miss = misses.find(m => m.date === c.date), w = weather?.[c.date];
            return <li key={c.date} style={{ ["--i" as string]: Math.min(i, 60) }}><button type="button" data-state={c.state} disabled={c.state === "future"} onClick={() => setDay(c.date)} aria-label={`${md(c.date)} ${c.state === "done" ? "지킴" : c.state === "missed" ? "놓침" : c.state === "off" ? "쉬는 날" : c.state === "today" ? "오늘" : ""}`}>
              <span className="v2-num">{Number(c.date.slice(8))}</span>{miss && <i className="ii-cell-mark" aria-hidden="true" />}{w && weatherGroup(w) === "wet" && <i className="ii-cell-rain" aria-hidden="true" />}
            </button></li>;
          })}</ol>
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
          <h2 id="ii-plan-h" className="ii-h ii-h-out">이렇게 해 보세요</h2>
          {plans.length ? <ol className="ii-plans">{plans.map((p, i) => <li key={p.id} className="ii-card ii-plan" style={{ ["--i" as string]: i }}>
            <span className="ii-plan-n v2-num" aria-hidden="true">{i + 1}</span>
            <div className="ii-plan-text"><b>{p.title}</b><p>{p.body}</p></div>
            <button type="button" className="v2-btn ii-plan-pin" aria-pressed={pin?.title === p.title} onClick={() => choosePin(pin?.title === p.title ? null : { title: p.title, body: p.body })}><PushPin size={14} weight={pin?.title === p.title ? "fill" : "regular"} aria-hidden="true" />{pin?.title === p.title ? "나의 규칙" : "규칙으로 정하기"}</button>
          </li>)}</ol> : <p className="ii-card ii-meta">기록이 더 쌓이면 이 습관에 맞는 방법을 찾아 드려요.</p>}
        </section>

        {mentions.length > 0 && <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-note-h">
          <h2 id="ii-note-h" className="ii-h"><NotePencil size={16} weight="duotone" aria-hidden="true" />회고 속 이 습관</h2>
          <ul className="ii-notes">{mentions.map(m => <li key={m.date}><span className="ii-note-date v2-num">{md(m.date)}</span><p lang="ko">{highlight(m.body, m.words)}</p></li>)}</ul>
        </section>}
      </div>}

      <button type="button" className="v2-btn ii-back-btn" onClick={() => router.push(challengeHref(projectId))}>챌린지로 돌아가기</button>
    </div>

    {planning && <CalendarSheet label={t("Plan the next period", "다음 기간 계획")} onClose={() => setPlanning(false)}><ThirtyDaysReport projectId={projectId} view={data.view} name={data.title ?? data.label} today={today} prepareNext /></CalendarSheet>}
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
  const done = useArrive(finish.total ? (finish.done / finish.total) * 100 : 0);
  const proj = useArrive(finish.total ? (Math.max(0, finish.maxDone - finish.done) / finish.total) * 100 : 0);
  return <div className="ii-finish" aria-hidden="true">
    <span className="ii-finish-done" style={{ width: `${done}%` }} />
    <span className="ii-finish-proj" style={{ left: `${done}%`, width: `${proj}%` }} />
    <span className="ii-finish-target" style={{ left: `${finish.target}%` }}><i className="v2-num">{finish.target}%</i></span>
  </div>;
}

/** The body with this habit's words marked. */
function highlight(body: string, words: string[]) {
  const text = body.length > 140 ? `${body.slice(0, 140)}…` : body;
  const re = new RegExp(`(${words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "g");
  return text.split(re).map((part, i) => (words.includes(part) ? <mark key={i}>{part}</mark> : part));
}
