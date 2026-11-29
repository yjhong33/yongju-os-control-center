"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { ArrowsClockwise, CalendarCheck, ChartLineUp, Clock, Fire, Flag, Lightning, Trophy, WarningCircle } from "@phosphor-icons/react/ssr";
import AppShell from "../app-shell";
import { usePrefs } from "../settings/preferences";
import { ItemIcon } from "./item-icon";
import ItemMenu from "./item-actions";
import { CAUSES } from "./thirty-days-misses";
import { challengeHref, EVERY_DAY, isLegacyExperiment, thirtyDaysApi, type ThirtyDaysInsightsResponse } from "./thirty-days-data";
import { computeItemInsights } from "@/lib/personal-os/item-insights.mjs";
import "./item-insights.css";

/**
 * 현황 보기 (2026-11-29, user: "like this second screen, with animation: each habit's own statistics and insights, reached
 * from Home's ⋮ and from inside the project"). One habit of one challenge, from the existing insights read with its record
 * (no new API): how long it has run, the current and best streaks, the last kept / missed day, the total kept as an
 * animated gauge, this week, weekly rates, weekdays (after two weeks), bouncing back after a miss, the usual check time,
 * the reasons it was missed, and the whole period as a grid. Every number is a count over stored checks.
 */
const kstToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
const md = (iso: string | null) => (iso ? `${Number(iso.slice(5, 7))}.${Number(iso.slice(8, 10))}` : "–");
const WD = ["월", "화", "수", "목", "금", "토", "일"]; // Mon … Sun (the insights' weekday index)
const SUN_FIRST = ["일", "월", "화", "수", "목", "금", "토"];
const motionOff = () => typeof window !== "undefined" && (window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce");

/** A number that counts up once when it appears. */
function CountUp({ value, ms = 900 }: { value: number; ms?: number }) {
  const [shown, setShown] = useState(() => (motionOff() ? value : 0));
  useEffect(() => {
    if (motionOff()) return;
    let frame = 0; const start = performance.now();
    const step = (now: number) => { const p = Math.min(1, (now - start) / ms); setShown(Math.round(value * (1 - Math.pow(1 - p, 3)))); if (p < 1) frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, ms]);
  return <>{shown}</>;
}

/** The total as an open arc (240°) that fills from empty. */
function Gauge({ rate, done, eligible }: { rate: number | null; done: number; eligible: number }) {
  const r = 52, len = 2 * Math.PI * r * (240 / 360);
  const [fill, setFill] = useState(() => (motionOff() ? (rate ?? 0) / 100 : 0));
  useEffect(() => { const id = requestAnimationFrame(() => setFill((rate ?? 0) / 100)); return () => cancelAnimationFrame(id); }, [rate]);
  return <div className="ii-gauge" role="img" aria-label={rate === null ? "아직 집계 전" : `달성률 ${rate}%, ${eligible}번 중 ${done}번`}>
    <svg viewBox="0 0 140 124" aria-hidden="true">
      <path d="M 24.97 100 A 52 52 0 1 1 115.03 100" className="ii-gauge-track" />
      <path d="M 24.97 100 A 52 52 0 1 1 115.03 100" className="ii-gauge-fill" style={{ strokeDasharray: len, strokeDashoffset: len * (1 - fill) }} />
    </svg>
    <span className="ii-gauge-num v2-num">{rate === null ? "–" : <><CountUp value={rate} /><small>%</small></>}</span>
    <span className="ii-gauge-sub v2-num">{done}/{eligible}</span>
  </div>;
}

export default function ItemInsightsScreen({ projectId: given, itemId }: { projectId: string; itemId: string }) {
  const router = useRouter();
  const sun = usePrefs().weekStart === "sun";
  const [projectId, setProjectId] = useState(given);
  const [data, setData] = useState<{ insights: ThirtyDaysInsightsResponse; title: string; startDate: string; endDate: string; weekdays: number; label: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const id = given || (await thirtyDaysApi.active()).experiment.id;
        const [insights, day, project] = await Promise.all([
          thirtyDaysApi.insights(id), thirtyDaysApi.day(id),
          fetch(`/api/projects/${encodeURIComponent(id)}`, { credentials: "same-origin", cache: "no-store" }).then(r => (r.ok ? r.json() : null)).catch(() => null) as Promise<{ item?: { title?: string } } | null>,
        ]);
        if (!alive) return;
        const row = insights.record.items.find(i => i.itemId === itemId);
        const listed = (day.listItems ?? []).find(i => i.id === itemId);
        setProjectId(id);
        setData({ insights, title: project?.item?.title || day.experiment.title, startDate: day.experiment.startDate, endDate: day.experiment.endDate, weekdays: listed?.weekdays ?? EVERY_DAY, label: listed?.label ?? row?.label ?? "" });
        setFailed(false);
      } catch { if (alive) setFailed(true); }
    })();
    return () => { alive = false; };
  }, [given, itemId, reload]);

  const back = { href: projectId ? challengeHref(projectId) : "/projects/30days", label: data?.title && !isLegacyExperiment(projectId) ? data.title : undefined };
  const today = kstToday();
  const stats = useMemo(() => {
    const row = data?.insights.record.items.find(i => i.itemId === itemId);
    return data && row ? computeItemInsights({ byDate: row.byDate, startDate: data.startDate, endDate: data.endDate, today, weekStartsOn: sun ? 0 : 1 }) : null;
  }, [data, itemId, today, sun]);
  const own = data?.insights.items.find(i => i.itemId === itemId) as (ThirtyDaysInsightsResponse["items"][number] & { topCauses?: Array<{ cause: string; count: number }> }) | undefined;

  if (failed) return <AppShell active="projects" maxWidth={720} back={back}><section className="v2-panel ii-card"><p className="v2-meta" role="alert">현황을 불러오지 못했어요.</p><button type="button" className="v2-btn" onClick={() => setReload(n => n + 1)}>다시 시도</button></section></AppShell>;
  if (!data || !stats) return <AppShell active="projects" maxWidth={720} back={back}><div className="ii-stack" aria-busy="true"><p className="v2-sr-only" role="status">현황 불러오는 중…</p><span className="v2-skel ii-skel-hero" /><span className="v2-skel ii-skel-card" /><span className="v2-skel ii-skel-card" /></div></AppShell>;

  const { rate } = stats;
  const lead = rate === null ? "기록이 쌓이는 중이에요." : rate >= 80 ? "꾸준함이 쌓이고 있어요." : rate >= 50 ? "흐름이 만들어지고 있어요." : "다시 시작하기 좋은 때예요.";
  const weekNames = sun ? SUN_FIRST : WD;
  const causeName = (key: string) => CAUSES.find(([k]) => k === key)?.[1] ?? "기타";
  const maxWeek = Math.max(1, ...stats.weeks.map(w => w.rate ?? 0));
  const order = sun ? [6, 0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
  let n = 0; const delay = () => ({ ["--d" as string]: `${(n++) * 70}ms` });

  return <AppShell active="projects" maxWidth={720} back={back}>
    <div className="ii-stack">
      <header className="ii-head ii-rise" style={delay()}>
        <span className="ii-head-icon" aria-hidden="true"><ItemIcon label={data.label} id={itemId} size={22} /></span>
        <div className="ii-head-text">
          <h1 className="ii-title" lang="ko">{data.label}</h1>
          <p className="ii-sub v2-num">{data.title} · {md(data.startDate)}–{md(data.endDate)}</p>
        </div>
        <ItemMenu projectId={projectId} item={{ id: itemId, label: data.label, weekdays: data.weekdays }} onChanged={() => { setReload(k => k + 1); }} />
      </header>

      <section className="ii-hero ii-rise" style={delay()} aria-label="요약">
        <p className="ii-hero-line">시작한 지 <b className="v2-num"><CountUp value={stats.daysSince} />일</b> 됐어요{stats.todayDone ? <span className="ii-today-done"><Check size={13} strokeWidth={3} aria-hidden="true" />오늘 완료</span> : null}</p>
        <p className="ii-hero-lead">{lead}</p>
      </section>

      <div className="ii-grid2 ii-rise" style={delay()}>
        <section className="ii-card ii-streaks" aria-label="연속 기록">
          <div><span className="ii-k"><Fire size={15} weight="fill" aria-hidden="true" />현재 연속</span><b className="ii-big v2-num" data-tone="accent"><CountUp value={stats.streak.current} /><small>일</small></b></div>
          <div><span className="ii-k"><Trophy size={15} weight="fill" aria-hidden="true" />최장 연속</span><b className="ii-big v2-num"><CountUp value={stats.streak.best} /><small>일</small></b></div>
        </section>
        <section className="ii-card ii-dates" aria-label="최근 기록">
          <div><span className="ii-k">최근 지킨 날</span><b className="v2-num">{md(stats.lastDone)}</b></div>
          <div><span className="ii-k">최근 놓친 날</span><b className="v2-num">{md(stats.lastMissed)}</b></div>
        </section>
      </div>

      <section className="ii-card ii-total ii-rise" style={delay()} aria-labelledby="ii-total-h">
        <div className="ii-total-text">
          <h2 id="ii-total-h" className="ii-h">전체 누적 달성</h2>
          <p className="ii-meta">{rate === null ? "어제까지의 기록이 생기면 보여요." : rate >= 80 ? "스스로에게 박수를 보내 주세요 👏" : "하루씩 쌓으면 금방 올라가요."}</p>
          <p className="ii-counts v2-num"><span data-tone="done">{stats.done}회 달성</span><span>{stats.missed}회 놓침</span></p>
        </div>
        <Gauge rate={rate} done={stats.done} eligible={stats.eligible} />
      </section>

      <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-week-h">
        <div className="ii-row"><h2 id="ii-week-h" className="ii-h"><CalendarCheck size={16} weight="duotone" aria-hidden="true" />이번 주 흐름</h2><span className="ii-meta v2-num">이번 주 <b>{stats.weekDone}일</b> 지켰어요</span></div>
        <ol className="ii-week">{stats.week.map((d, i) => <li key={d.date} data-state={d.state} style={{ ["--i" as string]: i }}>
          <span className="ii-week-day">{weekNames[i]}</span>
          <span className="ii-week-dot" aria-label={`${md(d.date)} ${d.state === "done" ? "지킴" : d.state === "missed" ? "놓침" : d.state === "today" ? "오늘" : d.state === "off" ? "쉬는 날" : ""}`}>
            {d.state === "done" ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : d.state === "missed" ? <X size={13} strokeWidth={3} aria-hidden="true" /> : null}
          </span>
          <span className="ii-week-date v2-num">{Number(d.date.slice(8))}</span>
        </li>)}</ol>
      </section>

      {stats.weeks.length > 1 && <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-weeks-h">
        <div className="ii-row"><h2 id="ii-weeks-h" className="ii-h"><ChartLineUp size={16} weight="duotone" aria-hidden="true" />주별 달성률</h2>
          {stats.trend && <span className="ii-pill v2-num" data-tone={stats.trend.delta >= 0 ? "up" : "down"}>최근 2주 {stats.trend.delta >= 0 ? "+" : ""}{stats.trend.delta}%p</span>}</div>
        <ol className="ii-bars" aria-label="주별 달성률">{stats.weeks.map((w, i) => <li key={w.weekStart} style={{ ["--h" as string]: `${Math.max(6, Math.round(((w.rate ?? 0) / maxWeek) * 100))}%`, ["--i" as string]: i }}>
          <span className="ii-bar-val v2-num">{w.rate}%</span><span className="ii-bar" aria-hidden="true" /><span className="ii-bar-label v2-num">{md(w.weekStart)}</span>
        </li>)}</ol>
      </section>}

      {stats.weekday && <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-wd-h">
        <div className="ii-row"><h2 id="ii-wd-h" className="ii-h"><Lightning size={16} weight="duotone" aria-hidden="true" />요일별</h2>
          {stats.bestDay && stats.worstDay && stats.bestDay.weekday !== stats.worstDay.weekday && <span className="ii-meta">{WD[stats.bestDay.weekday]}요일에 강하고 {WD[stats.worstDay.weekday]}요일에 약해요</span>}</div>
        <ol className="ii-bars ii-bars-wd">{order.map((index, i) => { const w = stats.weekday![index]; return <li key={index} data-best={stats.bestDay?.weekday === index || undefined} data-worst={stats.worstDay?.weekday === index || undefined} style={{ ["--h" as string]: `${Math.max(6, w.rate ?? 0)}%`, ["--i" as string]: i }}>
          <span className="ii-bar-val v2-num">{w.rate ?? "–"}</span><span className="ii-bar" aria-hidden="true" /><span className="ii-bar-label">{WD[index]}</span>
        </li>; })}</ol>
      </section>}

      <div className="ii-grid2 ii-rise" style={delay()}>
        <section className="ii-card ii-mini" aria-label="다시 일어서기">
          <span className="ii-k"><ArrowsClockwise size={15} weight="bold" aria-hidden="true" />놓친 다음 날</span>
          <b className="ii-big v2-num">{stats.recovery.rate === null ? "–" : <><CountUp value={stats.recovery.rate} /><small>%</small></>}</b>
          <span className="ii-meta">{stats.recovery.cases ? `${stats.recovery.cases}번 중 ${stats.recovery.back}번 바로 다시 지켰어요` : "아직 놓친 날이 없어요"}</span>
        </section>
        <section className="ii-card ii-mini" aria-label="체크 시간">
          <span className="ii-k"><Clock size={15} weight="bold" aria-hidden="true" />보통 체크하는 시간</span>
          <b className="ii-big v2-num">{own?.medianCheckTime && (own.checkTimeSamples ?? 0) >= 3 ? own.medianCheckTime : "–"}</b>
          <span className="ii-meta">{(own?.checkTimeSamples ?? 0) >= 3 ? `${own?.checkTimeSamples}번의 체크 기준` : "3번 이상 체크하면 보여요"}</span>
        </section>
      </div>

      {own?.topCauses && own.topCauses.length > 0 && <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-cause-h">
        <h2 id="ii-cause-h" className="ii-h"><WarningCircle size={16} weight="duotone" aria-hidden="true" />놓친 이유</h2>
        <ul className="ii-causes">{own.topCauses.slice(0, 4).map(c => <li key={c.cause}><span>{causeName(c.cause)}</span><b className="v2-num">{c.count}</b></li>)}</ul>
      </section>}

      <section className="ii-card ii-rise" style={delay()} aria-labelledby="ii-grid-h">
        <div className="ii-row"><h2 id="ii-grid-h" className="ii-h"><Flag size={16} weight="duotone" aria-hidden="true" />전체 기록</h2><span className="ii-legend"><i data-state="done" />지킴<i data-state="missed" />놓침<i data-state="off" />쉬는 날</span></div>
        <ol className="ii-cells" style={{ ["--cols" as string]: Math.min(10, stats.grid.length) }}>{stats.grid.map((c, i) => <li key={c.date} data-state={c.state} title={`${md(c.date)}`} style={{ ["--i" as string]: Math.min(i, 60) }} />)}</ol>
      </section>

      <button type="button" className="v2-btn ii-back-btn ii-rise" style={delay()} onClick={() => router.push(challengeHref(projectId))}>챌린지로 돌아가기</button>
    </div>
  </AppShell>;
}
