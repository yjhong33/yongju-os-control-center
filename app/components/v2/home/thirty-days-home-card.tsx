"use client";
import { homeBootThirtyDays } from "@/app/home-reads";
import { THIRTY_DAYS_NAME } from "@/lib/app-edition.mjs";
import Link from "next/link";
import { compactProgressShape, periodProgress } from "@/lib/projects/progress-grid.mjs";
import { periodLabel } from "@/lib/projects/period-label.mjs";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CalendarCheck, ChevronRight, RefreshCw } from "lucide-react";
import {ProjectCardDays} from "../project/project-card-progress";
import MarqueeText from "../marquee-text";
import ProjectCardFacts from "../project/project-card-facts";
import ProjectSwatch from "../project/project-swatch";
import { appearanceFor, useDisplaySettings } from "./display-settings";
import { addDays } from "@/lib/personal-os/model.mjs";
import { useT } from "../settings/preferences";
import { challengeHref, challengesApi, clampToPeriod, isLegacyExperiment, thirtyDaysApi, type ThirtyDayView } from "../personal-os/thirty-days-data";
import IntentLink from "../intent-link";

type State = { kind: "loading" } | { kind: "missing" } | { kind: "error"; message: string } | { kind: "ready"; data: ThirtyDayView; todayDay: number };

export default function ThirtyDaysHomeCard() {
  const router = useRouter();
  const t = useT();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [starting, setStarting] = useState(false);
  const load = useCallback(async () => {
    try {
      // The Home bootstrap already read active and today's day (HOME-BOOTSTRAP-01); reuse it when it covers today.
      const boot = await homeBootThirtyDays()?.catch(() => null);
      const section = boot && !boot.failed ? boot.section as { active: Awaited<ReturnType<typeof thirtyDaysApi.active>>; day: Awaited<ReturnType<typeof thirtyDaysApi.day>> } | null : undefined;
      if (section === null) { setState({ kind: "missing" }); return; }
      if (section && section.day.date === clampToPeriod(section.active.date, section.active.experiment.startDate, section.active.experiment.endDate, addDays)) {
        setState({ kind: "ready", todayDay: section.active.experiment.dayNumber, data: section.day }); return;
      }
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
  if (state.kind === "missing") return <section className="v2-panel v2-pos-entry v2-30d-home-card" aria-label="Start 30 Days Project"><span className="v2-row-main"><span className="v2-meta">{THIRTY_DAYS_NAME}</span><b className="v2-row-title">{t("Start your first 30-day experiment", "오늘부터 30일, 습관을 만들어 보세요")}</b></span><button type="button" className="v2-btn v2-btn-primary" disabled={starting} onClick={() => void start()}>{starting ? t("Preparing…", "준비 중…") : t("Start", "시작하기")}</button></section>;

  const { experiment, date, items } = state.data;
  const todayDay = state.todayDay;
  const complete = items.filter(item => item.done).length;
  const day = Math.max(0, Math.min(experiment.totalDays, todayDay));
  return <Link href="/projects/30days" className="v2-panel v2-pos-entry v2-30d-home-card" aria-label={`30 Days Project, Day ${experiment.dayNumber} of ${experiment.totalDays}, To Do ${complete} of ${items.length}. Open records`}>
    <span className="v2-30d-home-top"><span className="v2-30d-home-k">{THIRTY_DAYS_NAME}</span><ChevronRight size={18} aria-hidden="true" /></span>
    <span className="v2-30d-home-row">{todayDay > experiment.totalDays ? <span className="v2-30d-home-day"><b className="v2-30d-home-status">Ended</b><small>{experiment.totalDays} days</small></span> : todayDay < 1 ? <span className="v2-30d-home-day v2-num"><b className="v2-30d-home-status">Starts in {1 - todayDay} {1 - todayDay === 1 ? "day" : "days"}</b></span> : <span className="v2-30d-home-day v2-num"><small>Day</small><b>{experiment.dayNumber}</b><small>/ {experiment.totalDays}</small></span>}<span className="v2-30d-home-chip v2-num"><small>To Do</small><b>{complete} / {items.length}</b></span></span>
    <ProgressCells total={experiment.totalDays} day={day} />
    <span className="v2-sr-only">{date}</span>
  </Link>;
}

/** Tell the 30 Days cards on this page that a check changed (Home's 오늘 할 일 sends it). */
export const notifyThirtyDaysChanged = () => window.dispatchEvent(new Event("curlio-30d-changed"));
/** One shared read per challenge for every card on the page (Home grid, Projects list). The original experiment reuses the
 *  Home bootstrap; other challenges (Projects v2) read their period, then today's day. */
export type ChallengeCardSummary = { nextAction?: string | null; dayNumber: number; totalDays: number; done: number; total: number; startDate: string; endDate: string };
const summaryCache = new Map<string, { at: number; promise: Promise<ChallengeCardSummary> }>();
const kstToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
async function readLegacy(): Promise<ChallengeCardSummary> {
  // Reuse the Home bootstrap's active + day when it covers today (HOME-BOOTSTRAP-01).
  const boot = await homeBootThirtyDays()?.catch(() => null);
  const section = boot && !boot.failed ? boot.section as { active: Awaited<ReturnType<typeof thirtyDaysApi.active>>; day: Awaited<ReturnType<typeof thirtyDaysApi.day>> } | null : null;
  const active = section?.active ?? await thirtyDaysApi.active();
  const { startDate, endDate } = active.experiment;
  const target = clampToPeriod(active.date, startDate, endDate, addDays);
  const day = section && section.day.date === target ? section.day : await thirtyDaysApi.day(active.experiment.id, target);
  return { dayNumber: active.experiment.dayNumber, totalDays: day.experiment.totalDays, done: day.items.filter(item => item.done).length, total: day.items.length, nextAction: day.items.find(item => !item.done)?.label ?? null, startDate, endDate };
}
async function readChallenge(id: string): Promise<ChallengeCardSummary> {
  const c = await challengesApi.get(id);
  if (!c) throw new Error("unavailable");
  const day = await thirtyDaysApi.day(id, clampToPeriod(kstToday(), c.start, c.end, addDays));
  return { dayNumber: c.dayNumber, totalDays: c.totalDays, done: day.items.filter(item => item.done).length, total: day.items.length, nextAction: day.items.find(item => !item.done)?.label ?? null, startDate: c.start, endDate: c.end };
}
function readSummary(projectId: string) {
  const hit = summaryCache.get(projectId);
  if (hit && Date.now() - hit.at < 5000) return hit.promise;
  const promise = isLegacyExperiment(projectId) ? readLegacy() : readChallenge(projectId);
  summaryCache.set(projectId, { at: Date.now(), promise });
  promise.catch(() => { summaryCache.delete(projectId); });
  return promise;
}
function useSummary(projectId: string, provided?: ChallengeCardSummary) {
  const [summary, setSummary] = useState<ChallengeCardSummary | null>(provided ?? null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (provided) return;
    let alive = true;
    const run = () => { readSummary(projectId).then(s => { if (alive) { setSummary(s); setFailed(false); } }, () => { if (alive) setFailed(true); }); };
    const timer = window.setTimeout(run, 0);
    const refresh = () => { summaryCache.delete(projectId); run(); };
    window.addEventListener("yongju-private-refresh", refresh); window.addEventListener("curlio-30d-changed", refresh);
    return () => { alive = false; window.clearTimeout(timer); window.removeEventListener("yongju-private-refresh", refresh); window.removeEventListener("curlio-30d-changed", refresh); };
  }, [projectId, provided]);
  return { summary: provided ?? summary, failed: !provided && failed };
}


/**
 * The 30-day experiment as an ordinary project card (user request 2026-11-12): same size, colour and order rules as the
 * other projects, on Home's Next Actions grid ("home") and the Projects list ("projects"). Opens /projects/30days.
 */
/**
 * Progress cells (2026-11-25, user: "60 days should still fit — one cell every two days, filling up"): at most 30 cells, so a
 * 60-day challenge shows one cell per 2 days, 90 days per 3, a year about one per 12; today's cell fills by how far into it
 * the challenge is. A 30-day challenge keeps one cell a day.
 */
/** Cells for a challenge in rows (2026-11-25, user): one a day up to 90 days in 3 rows (30 → 10×3, 60 → 20×3, 90 → 30×3);
 *  longer ones 30×6 = 180 cells, each a share of the days (6 months ≈ a day, a year ≈ 2 days). */
export const gridShape = (total: number) => total <= 90 ? { count: Math.max(1, total), cols: Math.max(1, Math.ceil(total / 3)) } : { count: 180, cols: 30 };
export const daysPerCell = (total: number) => total / gridShape(total).count;
export function ProgressCells({ total, day, grid = false, compact = false }: { total: number; day: number; grid?: boolean; compact?: boolean }) {
  const shape = grid ? (compact ? compactProgressShape(total) : gridShape(total)) : null;
  const count = shape ? shape.count : Math.max(1, Math.min(30, total)), per = total / count;
  const progress = periodProgress(total, day, count);
  // Grid cells are sized in whole pixels by CSS (personal-os.css › whole-pixel cells): --cols and --rows only.
  return <span className="v2-30d-home-progress" data-grid={grid || undefined} data-compact={compact || undefined} data-cols={shape ? (shape.cols > 20 ? "wide" : shape.cols > 10 ? "mid" : undefined) : undefined} data-rows={shape && shape.count / shape.cols > 3 ? "six" : undefined} data-line={shape ? undefined : ""} aria-hidden="true"
    style={{ ["--cols" as string]: shape ? shape.cols : count }}>
    {Array.from({ length: count }, (_, i) => {
      const state = day > total ? "past" : day > 0 && i === progress.current ? "today" : i < progress.units ? "past" : "future";
      const fill = state === "today" && per > 1 ? Math.min(1, progress.units - i) : null;
      return <i key={i} data-state={state} style={fill !== null ? { ["--fill" as string]: `${Math.round(fill * 100)}%` } : undefined} data-partial={fill !== null || undefined} />;
    })}
  </span>;
}

export function ThirtyDaysProjectCard({ projectId, name, variant, summary: provided, materials, notes }: { projectId: string; name: string; variant: "home" | "projects"; summary?: ChallengeCardSummary; materials?: number; notes?: number }) {
  const t = useT();
  const { summary, failed } = useSummary(projectId, provided);
  const href = challengeHref(projectId);
  const { item: layout } = useDisplaySettings();
  const color = appearanceFor(layout, projectId).color;
  const day = summary ? Math.max(0, Math.min(summary.totalDays, summary.dayNumber)) : 0;
  const status = summary ? summary.dayNumber > summary.totalDays ? t("Ended", "종료") : summary.dayNumber < 1 ? t(`Starts in ${1 - summary.dayNumber} days`, `${1 - summary.dayNumber}일 후 시작`) : null : null;
  const statusPrefix=variant === "home" ? status : status ?? (summary ? `Day ${summary.dayNumber}/${summary.totalDays}` : null);
  const label = summary ? `${name}, ${status ?? `Day ${summary.dayNumber} / ${summary.totalDays}`}, 할 일 ${summary.done}/${summary.total}. 기록 열기` : `${name}. 기록 열기`;
  const insightHref=href+(href.includes("?")?"&":"?")+"tab=insights";
  const grid=<ProgressCells total={summary?.totalDays ?? 30} day={!summary ? 0 : summary.dayNumber > summary.totalDays ? summary.totalDays + 1 : day} grid compact />;
  const body = <>
    {variant === "home" ? <IntentLink className="home-habit-record" href={href} aria-label={t("Open records", "기록 열기")}>{grid}</IntentLink> : grid}
    <ProjectCardFacts projectName={name} progressHref={variant === "home" ? insightHref : undefined} period={summary} status={summary ? <>{statusPrefix&&<>{statusPrefix} · </>}{t("To do", "할 일")} {summary.done}/{summary.total}</> : failed ? t("Couldn’t load", "불러오지 못했어요") : t("Loading…", "불러오는 중…")} next={summary?.nextAction || (summary && summary.total > 0 && summary.done === summary.total ? t("All done today", "오늘 실천 완료") : summary && summary.total === 0 ? t("No habits today", "오늘은 실천이 없어요") : null)} materials={materials} notes={notes} action={variant === "home" ? <IntentLink href={insightHref} className="home-insight-entry">{t("Insights", "인사이트")}<ChevronRight size={14} aria-hidden="true"/></IntentLink> : undefined}/>


  </>;
  if (variant === "projects") return <IntentLink href={href} className="v2-project-card v2-30d-pj" data-pc={color} aria-label={label}>
    {summary && <span className="v2-period-badge">{periodLabel(summary.totalDays)}</span>}
    <span className="v2-project-card-top"><ProjectSwatch projectId={projectId} size={16} /><span className="v2-project-card-title" lang="ko">{name}</span><ChevronRight size={16} aria-hidden="true" className="v2-30d-pj-chev" /></span>
    {body}
  </IntentLink>;
  return <article className="v2-pj-card v2-30d-pj" data-pc={color} data-project-row={projectId}>
    <ProjectCardDays period={summary}/>
    <div className="v2-pj-top"><span className="v2-pj-head"><span className="v2-pj-headline"><ProjectSwatch projectId={projectId} size={13} /><IntentLink href={href} className="v2-pj-name" title={name}><MarqueeText className="v2-pj-name-text" lang="ko" text={name}/></IntentLink></span></span></div>
    <div className="v2-30d-home-card v2-30d-pj-body">{body}</div>
  </article>;
}
