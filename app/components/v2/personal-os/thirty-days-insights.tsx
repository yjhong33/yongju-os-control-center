"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Info, Lightbulb, RefreshCw } from "lucide-react";
import { ArrowCounterClockwise, CalendarCheck, ChartBar, Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Fire, ListNumbers, Sparkle, Sun } from "@phosphor-icons/react/ssr";
import type { Icon as PhosphorIcon } from "@phosphor-icons/react";
import { computeThirtyDayInsights, mergeDayViews, LOW_CONFIDENCE_DAYS, TARGET_RATE, WEEKDAY_MIN_DAYS } from "@/lib/personal-os/thirty-days-insights.mjs";
import { thirtyDaysApi, type ThirtyDayView } from "./thirty-days-data";
import ThirtyDaysReflections from "./thirty-days-reflections";
import Link from "next/link";
import { CaretRight } from "@phosphor-icons/react/ssr";
import { itemInsightsHref } from "./item-actions";
import { rememberReturn, rememberedChallenge, warmChallenge } from "./item-insights-data";

// Intended Korean (user request 2026-11-12): the 30 Days screens' app text is Korean.
type Period = "all" | "week" | "d7";
type Merged = ReturnType<typeof mergeDayViews>;
type LoadState = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; record: Merged };

const PERIODS: { id: Period; label: string }[] = [{ id: "all", label: "전체" }, { id: "week", label: "이번 주" }, { id: "d7", label: "최근 7일" }];
const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];
const WEEKDAY_SUN = ["일", "월", "화", "수", "목", "금", "토"];
const addDaysIso = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
// Daily weather (WEATHER-DAILY-01/02). Open-Meteo's daily weather_code is the *most severe* condition of the day, so
// one overcast hour or a brief drizzle decided it (user report 2026-11-20: no clear day in 9 days). Classify by what
// the day was like (contract weather-daily.md): 비·눈 = at least 1 mm; 맑음 = sun for at least half the daylight, or
// mean cloud cover ≤ 40 %; 흐림 = the rest. Days without sunshine/cloud data fall back to codes 0–2 = 맑음.
type DayWeather = { code: number; tempMax: number; tempMin: number; precipitationMm: number; sunshineHours: number | null; daylightHours: number | null; cloudCoverMean: number | null };
type Weather = { kind: "loading" } | { kind: "off"; reason: "no_location" | "failed" } | { kind: "ready"; byDate: Record<string, DayWeather> };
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

function Head({ id, title, icon: Icon, tone, aside }: { id: string; title: string; icon: PhosphorIcon; tone: string; aside?: ReactNode }) {
  return <div className="v2-30d-section-head"><h2 id={id} className="v2-30d-h2"><span className="v2-30d-ico" data-tone={tone} aria-hidden="true"><Icon size={15} weight="duotone" /></span>{title}</h2>{aside}</div>;
}

/**
 * Insights tab. Shares one bounded server record read across panels; period filters use the unchanged local calculation.
 * It is mounted hidden right after the log loads; refreshKey re-reads quietly (the last result stays on screen meanwhile).
 */
export default function ThirtyDaysInsights({ view, today, refreshKey = 0, onEditItems, onOpenDay }: { view: ThirtyDayView; today: string; refreshKey?: number; onEditItems: () => void; onOpenDay: (date: string) => void }) {
  const { experiment } = view;
  // Opens with what this tab read last (item-insights-data.ts), so coming back to this tab shows it at once.
  const [state, setState] = useState<LoadState>(() => { const hit = rememberedChallenge(view.experiment.id); return hit ? { kind: "ready", record: hit.insights.record } : { kind: "loading" }; });
  const [period, setPeriod] = useState<Period>("all");
  const [trendView, setTrendView] = useState<"date" | "weekday" | "weather">("date");
  // Swipe left/right on the chart moves between 날짜별 · 요일별 · 날씨별 (2026-11-23). The area is data-no-swipe so the
  // screen's 기록/인사이트 swipe leaves it alone; vertical drags still scroll the page (touch-action: pan-y).
  const TREND_ORDER = ["date", "weekday", "weather"] as const;
  const [trendDir, setTrendDir] = useState<-1 | 0 | 1>(0);
  const trendStart = useRef<{ x: number; y: number } | null>(null);
  const moveTrend = (dir: -1 | 1) => { const next = TREND_ORDER[TREND_ORDER.indexOf(trendView) + dir]; if (next) { setTrendDir(dir); setTrendView(next); } };
  const pickTrend = (next: typeof trendView) => { setTrendDir(TREND_ORDER.indexOf(next) > TREND_ORDER.indexOf(trendView) ? 1 : -1); setTrendView(next); };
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
  const [baseItemId, setBaseItemId] = useState<string | null>(null);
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

  const record = state.kind === "ready" ? state.record : null;
  // Items still on the list, including one resting today on its weekday (2026-11-21), are not "deleted" here.
  const activeIds = useMemo(() => (view.listItems ?? view.items).map(item => item.id), [view.listItems, view.items]);
  const base = baseItemId ?? view.items[0]?.id ?? record?.items[0]?.itemId ?? null;
  const insights = useMemo(() => record ? computeThirtyDayInsights({ startDate: experiment.startDate, endDate: experiment.endDate, today }, record, { period, baseItemId: base, activeItemIds: activeIds }) : null, [record, experiment.startDate, experiment.endDate, today, period, base, activeIds]);

  if (state.kind === "loading") return <div className="v2-30d-stack" aria-busy="true"><p className="v2-sr-only" role="status">인사이트 불러오는 중…</p><span className="v2-skel v2-30d-skel-chips" /><span className="v2-skel v2-30d-skel-block" /><span className="v2-skel v2-30d-skel-block" /></div>;
  if (state.kind === "error" || !insights || !record) return <section className="v2-panel v2-30d-panel"><Head id="ins-error" title="인사이트" icon={ChartBar} tone="teal" /><p className="v2-30d-hint" role="alert">인사이트를 불러오지 못했어요 · {state.kind === "error" ? state.message : ""}</p><button type="button" className="v2-btn v2-30d-btn" onClick={() => void load()}><RefreshCw size={15} aria-hidden="true" />다시 시도</button></section>;

  const { summary, daily, trend, items, recovery, streaks, slipping, weekday, suggestion } = insights;
  const chartLabel = daily.map(d => `Day ${d.day} ${d.state === "today" ? "진행 중" : d.state === "future" ? "예정" : d.rate === null ? "대상 없음" : `${d.rate}%`}`).join(", ");
  const baseOptions = record.items.filter(item => activeIds.includes(item.itemId) || Object.values(item.byDate).some(s => s === "done" || s === "missed"));

  return <div className="v2-30d-stack">
    <div className="v2-30d-chips" role="group" aria-label="기간">
      {PERIODS.map(p => <button key={p.id} type="button" className="v2-30d-chip" aria-pressed={period === p.id} onClick={() => setPeriod(p.id)}>{p.label}</button>)}
    </div>

    <section className="v2-panel v2-30d-panel" aria-labelledby="ins-summary">
      <Head id="ins-summary" title="요약" icon={Sparkle} tone="teal" />
      <div className="v2-30d-stats">
        <div><span>평균 달성률</span><strong className="v2-num" data-tone="teal">{summary.rate ?? "–"}<small>{summary.rate === null ? "" : "%"}</small></strong></div>
        <div><span>완료 / 전체</span><strong className="v2-num">{summary.done}<small>/{summary.eligible}</small></strong></div>
        <div><span>기록한 날</span><strong className="v2-num">{summary.recordedDays}<small>일</small></strong></div>
      </div>
      {summary.lowest ? <p className="v2-30d-callout"><Lightbulb size={16} aria-hidden="true" /><span>가장 낮았던 날은 <b>{short(summary.lowest.date)}</b> ({summary.lowest.rate}%){summary.lowest.missed.length > 0 && <> · 놓친 항목: <span lang="ko">{summary.lowest.missed.join(", ")}</span></>}</span></p>
        : <p className="v2-30d-hint">아직 집계된 날이 없어요.</p>}
    </section>

    {/* 달성률 추이 (2026-11-20): the daily chart and the weekday pattern in one card, with a 3-day trend line. */}
    <section className="v2-panel v2-30d-panel" aria-labelledby="ins-trend">
      <Head id="ins-trend" title="달성률 추이" icon={ChartBar} tone="blue" aside={<span className="v2-30d-sub">목표 {TARGET_RATE}%</span>} />
      <div className="v2-30d-trend-seg" role="tablist" aria-label="보기">
        <button type="button" role="tab" aria-selected={trendView === "date"} onClick={() => pickTrend("date")}>날짜별</button>
        <button type="button" role="tab" aria-selected={trendView === "weekday"} onClick={() => pickTrend("weekday")}>요일별</button>
        <button type="button" role="tab" aria-selected={trendView === "weather"} onClick={() => pickTrend("weather")}>날씨별</button>
      </div>
      <div key={trendView} className="v2-30d-trend-body" data-no-swipe="" data-dir={trendDir || undefined}
        onPointerDown={e => { if (e.pointerType !== "mouse" || e.button === 0) trendStart.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={e => { const s0 = trendStart.current; trendStart.current = null; if (!s0) return; const dx = e.clientX - s0.x, dy = e.clientY - s0.y; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) moveTrend(dx < 0 ? 1 : -1); }}
        onPointerCancel={() => { trendStart.current = null; }}>
      {trendView === "weather" ? <WeatherPattern weather={weather} daily={daily} /> : trendView === "date" ? <>
        {trend.delta !== null ? <p className="v2-30d-trend-note" data-dir={trend.delta >= 5 ? "up" : trend.delta <= -5 ? "down" : "flat"}>
          <b className="v2-num">{trend.delta >= 5 ? `▲ ${trend.delta}%p` : trend.delta <= -5 ? `▼ ${Math.abs(trend.delta)}%p` : "→ 유지"}</b>
          <span>{trend.delta >= 5 ? "최근 3일이 그 전보다 올랐어요. 잘 지켜가고 있어요!" : trend.delta <= -5 ? "최근 3일이 그 전보다 내려갔어요. 오늘 하나만 먼저 지켜볼까요?" : "최근 3일이 그 전과 비슷해요. 꾸준히 이어가고 있어요."}</span>
        </p> : <p className="v2-30d-hint">기록이 4일 이상 쌓이면 보여요.</p>}
        <div className="v2-30d-bars" role="img" aria-label={chartLabel} style={{ ["--n" as string]: daily.length }}>
          <span className="v2-30d-target" style={{ bottom: `${TARGET_RATE}%` }} aria-hidden="true"><i>{TARGET_RATE}%</i></span>
          {daily.map((d, index) => <span key={d.date} className="v2-30d-bar" data-state={d.state} data-level={d.rate === null ? undefined : d.rate >= TARGET_RATE ? "high" : "low"} style={{ ["--h" as string]: d.rate === null ? undefined : `${Math.max(d.rate, 3)}%`, animationDelay: `${index * 12}ms` }}>{daily.length <= 10 && d.rate !== null && <em>{d.rate}</em>}</span>)}
          {trend.movingAvg.some(p => p.avg !== null) && <svg className="v2-30d-trendline" viewBox={`0 0 ${daily.length} 100`} preserveAspectRatio="none" aria-hidden="true">
            <polyline points={trend.movingAvg.map((p, i) => p.avg === null ? null : `${i + 0.5},${100 - p.avg}`).filter(Boolean).join(" ")} vectorEffect="non-scaling-stroke" />
          </svg>}
        </div>
        <div className="v2-30d-axis v2-num" aria-hidden="true">{daily.length > 10 ? <><span>Day 1</span><span>10</span><span>20</span><span>{daily.length}</span></> : daily.map(d => <span key={d.date}>{short(d.date)}</span>)}</div>
        {daily.length <= 14 && <div className="v2-30d-axis-wd" aria-hidden="true" style={{ ["--n" as string]: daily.length }}>{daily.map(d => { const w = new Date(`${d.date}T00:00:00Z`).getUTCDay(); return <span key={d.date} data-wd={w === 0 ? "sun" : w === 6 ? "sat" : undefined}>{WEEKDAY_SUN[w]}</span>; })}</div>}
        {weather.kind === "ready" && daily.length <= 14 && <div className="v2-30d-axis-wx" aria-label="날씨" style={{ ["--n" as string]: daily.length }}>{daily.map(d => { const w = weather.byDate[d.date]; return <span key={d.date} title={w ? `${Math.round(w.tempMin)}° / ${Math.round(w.tempMax)}°${w.sunshineHours !== null ? ` · 햇빛 ${w.sunshineHours}시간` : ""}${w.precipitationMm > 0 ? ` · ${w.precipitationMm}mm` : ""}` : undefined}>{w ? <WeatherIcon w={w} /> : <i aria-hidden="true" />}</span>; })}</div>}
        <p className="v2-30d-legend"><i className="v2-30d-legend-line" aria-hidden="true" />3일 평균 · 점선은 목표 {TARGET_RATE}%</p>
      </> : <>
        <div className="v2-30d-weekday" data-empty={!weekday || undefined} role={weekday ? "img" : undefined} aria-label={weekday ? weekday.map(w => `${WEEKDAYS[w.weekday]} ${w.rate === null ? "기록 없음" : `${w.rate}%`}`).join(", ") : undefined} aria-hidden={weekday ? undefined : true}>
          {/* Before 14 days: seven equal faint bars, no made-up pattern (2026-11-28, user: "only Day 1 and it already shows weekday data"). */}
          {(weekday ?? WEEKDAYS.map((_, index) => ({ weekday: index, rate: 12, days: 0 }))).map(w => <span key={w.weekday} style={{ ["--h" as string]: `${Math.max(w.rate ?? 0, 4)}%` }} data-level={weekday && w.rate !== null ? (w.rate >= TARGET_RATE ? "high" : "low") : undefined} />)}
        </div>
        <div className="v2-30d-weekday-axis" aria-hidden="true">{WEEKDAYS.map(day => <span key={day}>{day}</span>)}</div>
        {!weekday ? <p className="v2-30d-hint">2주 기록 후 표시 ({Math.min(insights.weekdayDays, WEEKDAY_MIN_DAYS)} / {WEEKDAY_MIN_DAYS}일)</p>
          : (() => { const ranked = weekday.filter(w => w.rate !== null).sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0)); const best = ranked[0], worst = ranked.at(-1);
            return best && worst && best !== worst ? <p className="v2-30d-trend-note" data-dir="flat"><span>가장 잘 지킨 요일은 <b>{WEEKDAYS[best.weekday]}요일</b>({best.rate}%), 가장 약한 요일은 <b>{WEEKDAYS[worst.weekday]}요일</b>({worst.rate}%)이에요.</span></p> : null; })()}
      </>}
      </div>
    </section>

    <section className="v2-panel v2-30d-panel" aria-labelledby="ins-items">
      <Head id="ins-items" title="항목별 달성률" icon={ListNumbers} tone="violet" aside={<span className="v2-30d-sub">높은 순</span>} />
      {items.length === 0 ? <p className="v2-30d-hint">이 기간에는 아직 기록이 없어요.</p> : <ul className="v2-30d-meters">{items.map((item, index) => <li key={item.itemId}>
        {/* Each habit opens its own 현황 (2026-11-29). */}
        <Link href={itemInsightsHref(view.experiment.id, item.itemId)} onPointerDown={() => warmChallenge(view.experiment.id)} onClick={() => rememberReturn()} className="v2-30d-meter-link" aria-label={`${item.label} ${item.rate}%, 현황 보기`}>
        <div className="v2-30d-meter-head"><span lang="ko">{item.label}{item.itemId === insights.lowestItem && <b className="v2-30d-badge">가장 낮음</b>}</span><span className="v2-num"><b>{item.rate}%</b> <span className="v2-30d-sub">· {item.done}/{item.eligible}</span><CaretRight size={12} weight="bold" aria-hidden="true" className="v2-30d-meter-go" /></span></div>
        <span className="v2-30d-meter" aria-hidden="true"><i data-level={(item.rate ?? 0) < 50 ? "low" : "high"} style={{ width: `${item.rate}%`, animationDelay: `${120 + index * 40}ms` }} /></span>
        </Link>
      </li>)}</ul>}
    </section>

    {/* 회복력 (2026-11-18, replaces 연쇄 효과): after missing an item, how often it was kept the next day. */}
    <section className="v2-panel v2-30d-panel" aria-labelledby="ins-recovery">
      <Head id="ins-recovery" title="회복력" icon={ArrowCounterClockwise} tone="rose" aside={recovery.rate !== null ? <span className="v2-30d-sub v2-num">{recovery.recovered} / {recovery.cases}회</span> : undefined} />
      <p className="v2-30d-hint">하루 놓친 뒤 <b>다음 날 다시 지킨 비율</b></p>
      {recovery.rate === null ? <p className="v2-30d-hint">아직 기록이 없어요.</p> : <>
        <div className="v2-30d-recovery">
          <strong className="v2-num" data-level={recovery.rate >= TARGET_RATE ? "high" : "low"}>{recovery.rate}<small>%</small></strong>
          <span>{recovery.rate >= TARGET_RATE ? "놓쳐도 대부분 다음 날 돌아왔어요." : recovery.rate >= 50 ? "절반 정도는 다음 날 돌아왔어요." : "한 번 놓치면 연달아 놓치는 편이에요."}</span>
        </div>
        <ul className="v2-30d-meters">{recovery.items.slice(0, 5).map(item => <li key={item.itemId}>
          <div className="v2-30d-meter-head"><span lang="ko">{item.label}</span><span className="v2-num"><b>{item.rate}%</b> <span className="v2-30d-sub">({item.recovered}/{item.cases})</span></span></div>
          <span className="v2-30d-meter" aria-hidden="true"><i data-level={(item.rate ?? 0) < 50 ? "low" : "high"} style={{ width: `${Math.max(item.rate ?? 0, 3)}%` }} /></span>
        </li>)}</ul>
        {recovery.lowConfidence && <p className="v2-30d-caveat"><Info size={14} aria-hidden="true" /><span>{`아직 ${recovery.cases}번뿐이라 참고만 하세요.`}</span></p>}
      </>}
    </section>

    <section className="v2-panel v2-30d-panel" aria-labelledby="ins-streak">
      <Head id="ins-streak" title="연속 기록" icon={Fire} tone="amber" />
      {streaks.length === 0 && slipping.length === 0 && <p className="v2-30d-hint">2일 이상 이어진 기록이 아직 없어요.</p>}
      {streaks.length > 0 && <ul className="v2-30d-streaks">{streaks.slice(0, 4).map(s => <li key={s.itemId}><span className="v2-30d-streak-k">이어지는 중</span><span lang="ko" className="v2-30d-streak-name">{s.label}</span><strong className="v2-num">{s.days}<small>일 연속</small></strong></li>)}</ul>}
      {slipping.map(s => <p key={s.itemId} className="v2-30d-slip"><span><b lang="ko">{s.label}</b> {s.days}일째 미완료</span><span>{s.doneToday ? "오늘 다시 시작했어요" : "오늘 하면 다시 시작"}</span></p>)}
    </section>


    <ThirtyDaysReflections view={view} today={today} refreshKey={refreshKey} onOpenDay={onOpenDay}
      from={period === "all" ? null : period === "d7" ? addDaysIso(today, -6) : addDaysIso(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7))} />

    {suggestion && <section className="v2-30d-next" aria-labelledby="ins-next">
      <span className="v2-30d-next-k"><Lightbulb size={13} aria-hidden="true" />다음 실험 제안</span>
      <h2 id="ins-next">‘<span lang="ko">{suggestion.label}</span>’을 시간과 장소가 정해진 행동으로 바꿔 보기</h2>
      <p>지금까지 {suggestion.rate}% 달성했어요. 예: “퇴근 후 바로 스쿼트 20개”. 다른 항목과 묶으면 함께 지키기 쉬워요.</p>
      <button type="button" className="v2-btn v2-btn-primary v2-30d-btn" onClick={onEditItems}>할 일 수정</button>
    </section>}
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
    <ul className="v2-30d-wx-groups">{groups.map(g => { const Icon = g.icon; return <li key={g.id} data-few={g.days < 3 || undefined}>
      <span className="v2-30d-wx-ico" data-wx={g.id}><Icon size={20} weight="duotone" aria-hidden="true" /></span>
      <span className="v2-30d-wx-label">{g.label}<small className="v2-num">{g.days}일</small></span>
      <span className="v2-30d-meter" aria-hidden="true"><i data-level={(g.rate ?? 0) >= TARGET_RATE ? "high" : "low"} style={{ width: `${g.days >= 3 ? Math.max(g.rate ?? 0, 3) : 0}%` }} /></span>
      <b className="v2-num">{g.days >= 3 && g.rate !== null ? `${g.rate}%` : "–"}</b>
    </li>; })}</ul>
    <p className="v2-30d-hint">{best && worst && best !== worst ? <>{best.label}인 날 가장 잘 지켰고({best.rate}%), {worst.label}인 날 가장 낮았어요({worst.rate}%).</> : "날씨마다 3일 이상 쌓이면 어떤 날씨에 잘 지키는지 비교해 드려요."}</p>
  </>;
}
