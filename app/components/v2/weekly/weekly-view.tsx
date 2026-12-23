"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { leaveScreen } from "../top-back";
import { useT } from "../settings/preferences";
import { WEEKLY_PROJECT_LIMIT } from "./weekly-limits";
import { useEffect, useState } from "react";
import { StatusBadge } from "../ui";
import { LIMITS, WEEKLY_BACKEND, validateConcept, weekRangeLabel } from "@/lib/integrations/weekly-concept.mjs";
import { addDays } from "@/lib/integrations/calendar.mjs";

export type WeeklyConcept = { weekStart: string; title: string; body: string; projectIds: string[]; retrospective: string; version: number; updatedAt: string; provenance?:string };
export type WeeklySource = {
  capabilities?: { projects: boolean; retrospective: boolean };
  load: (weekStart: string) => Promise<WeeklyConcept | null>;
  listBefore: (weekStart: string) => Promise<WeeklyConcept[]>;
  save: (input: Omit<WeeklyConcept, "version" | "updatedAt"> & { expectedVersion: number }) => Promise<WeeklyConcept>;
};
type Status = { tone: "busy" | "ok" | "error" | "conflict"; text: string } | null;
type Loaded = { state: "loading" | "ready" | "failed" | "unavailable"; item: WeeklyConcept | null; past: WeeklyConcept[] };

/**
 * Weekly theme (site ledger). With no usable source (`source = null`, or the route answers 404) the screen is a review form:
 * nothing is saved or loaded, and it says so.
 */
export default function WeeklyView({ weekStart, thisWeek, projects, source, basePath = "/weekly" }: {
  weekStart: string; thisWeek: string; projects: Array<{ id: string; title: string }>; source: WeeklySource | null; basePath?: string;
}) {
  const [loaded, setLoaded] = useState<Loaded>({ state: source ? "loading" : "ready", item: null, past: [] });
  const [draft, setDraft] = useState({ title: "", body: "", projectIds: [] as string[], retrospective: "" });
  const [status, setStatus] = useState<Status>(null);
  const router = useRouter();
  const t = useT();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!source) return;
    let alive = true;
    Promise.all([source.load(weekStart), source.listBefore(weekStart)]).then(([item, past]) => {
      if (!alive) return;
      setLoaded({ state: "ready", item, past });
      setDraft(item ? { title: item.title, body: item.body, projectIds: item.projectIds, retrospective: item.retrospective } : { title: "", body: "", projectIds: [], retrospective: "" });
    }, (error: { code?: string }) => { if (alive) setLoaded({ state: error?.code === "route_missing" ? "unavailable" : "failed", item: null, past: [] }); });
    return () => { alive = false; };
  }, [source, weekStart, attempt]);

  const live = source && loaded.state !== "unavailable" ? source : null;
  const caps = live?.capabilities ?? { projects: true, retrospective: true };

  const save = () => {
    const found = validateConcept(draft);
    if(found.title) found.title=t("Enter a title.","제목을 입력해 주세요.");
    setErrors(found);
    if (!live || Object.keys(found).length) return;
    setStatus({ tone: "busy", text: "" }); // the Save button shows "Saving…"; success is the app-wide "Saved" toast (2026-11-24: no status lines)
    live.save({ weekStart, ...draft, expectedVersion: loaded.item?.version ?? 0 }).then(item => {
      setLoaded(current => ({ ...current, item }));
      setStatus(null);
      // 2026-11-25 (user): a successful save closes the window — the live page goes back to where it was opened from.
      if (basePath === "/weekly") leaveScreen(router);
    }, (error: { code?: string }) => {
      setStatus(error?.code === "version_conflict"
        ? { tone: "conflict", text: t("It changed elsewhere first. Load the latest and compare.", "다른 곳에서 먼저 바뀌었어요. 최신 내용을 불러와 비교해 주세요.") }
        : { tone: "error", text: error?.code === "unauthenticated" ? t("Your sign-in expired. Sign in again, then save.", "로그인이 만료됐어요. 다시 로그인한 뒤 저장해 주세요.") : t("Couldn’t save. Try again.", "저장하지 못했어요. 다시 시도해 주세요.") });
    });
  };

  const isThisWeek = weekStart === thisWeek;
  const busy = status?.tone === "busy";
  // At most two related projects (2026-11-24): Home shows them as small labels beside the theme.
  const toggleProject = (id: string) => setDraft(current => ({ ...current, projectIds: current.projectIds.includes(id) ? current.projectIds.filter(p => p !== id) : current.projectIds.length >= WEEKLY_PROJECT_LIMIT ? current.projectIds : [...current.projectIds, id] }));
  const nav = (iso: string) => `${basePath}${basePath.includes("?") ? "&" : "?"}week=${iso}${basePath === "/weekly" ? "&edit=1" : ""}`;
  const reload = () => { setStatus(null); setLoaded(c => ({ ...c, state: "loading" })); setAttempt(n => n + 1); };

  return (
    <div className="v2-weekly">
      <header className="v2-page-head">
        <h1 className="v2-h1">{t("Weekly theme", "이번 주 테마")}</h1>
        {!live && <StatusBadge tone="unverified">{WEEKLY_BACKEND.pendingLabel}</StatusBadge>}
      </header>
      <nav className="v2-weekly-nav" aria-label={t("Move week", "주 이동")}>
        {/* One compact row: ‹ week › (+ This week when away) — user request 2026-11-22: no button on its own row. */}
        <Link href={nav(addDays(weekStart, -7))} className="v2-icon-btn v2-weekly-step" aria-label={t("Previous week", "지난 주")}>‹</Link>
        <p className="v2-text v2-num v2-weekly-range" aria-live="polite">{weekRangeLabel(weekStart)}</p>
        <Link href={nav(addDays(weekStart, 7))} className="v2-icon-btn v2-weekly-step" aria-label={t("Next week", "다음 주")}>›</Link>
        {!isThisWeek && <Link href={nav(thisWeek)} className="v2-btn v2-btn-soft v2-weekly-today">{t("This week", "이번 주")}</Link>}
      </nav>
      {!live && <p className="v2-alert v2-alert-info" role="note" style={{ margin: 0 }}><strong>Review only</strong> · {WEEKLY_BACKEND.reason} Input disappears on refresh.</p>}
      {loaded.state === "failed" && <div className="v2-alert v2-alert-danger" role="alert">{t("Couldn’t load the weekly theme.", "주간 테마를 불러오지 못했어요.")} <button type="button" className="v2-btn" onClick={reload}>{t("Try again", "다시 시도")}</button></div>}

      <section className="v2-panel" aria-labelledby="weekly-form-h" aria-busy={loaded.state === "loading" || busy || undefined}>
        <h2 id="weekly-form-h" className="v2-h2">{isThisWeek ? t("Focus for this week", "이번 주에 집중할 것") : t(`${weekRangeLabel(weekStart)} Theme`, `${weekRangeLabel(weekStart)} 테마`)}</h2>
        {loaded.state !== "ready" && source ? (loaded.state === "loading" ? <p className="v2-meta" style={{ margin: 0 }}>{t("Loading…", "불러오는 중…")}</p> : null) : (
          <form className="v2-weekly-form" onSubmit={event => { event.preventDefault(); save(); }} noValidate>
            <label className="v2-label">{t("Title", "제목")}
              <input className="v2-control" value={draft.title} maxLength={LIMITS.title} onChange={e => setDraft(d => ({ ...d, title: e.target.value }))} placeholder={t("This week’s theme", "이번 주 테마")} aria-invalid={errors.title ? true : undefined} aria-describedby={errors.title ? "weekly-title-err" : undefined} disabled={busy} />
              {errors.title && <span id="weekly-title-err" className="v2-meta" style={{ color: "var(--v2-danger)" }}>{errors.title}</span>}
            </label>
            <label className="v2-label">{t("Text", "내용")}
              <textarea className="v2-control" rows={5} value={draft.body} maxLength={LIMITS.body} onChange={e => setDraft(d => ({ ...d, body: e.target.value }))} placeholder={t("What you’ll do this week, and why.", "이번 주에 할 일과 그 이유")} disabled={busy} />
            </label>
            <fieldset className="v2-weekly-projects" disabled={busy || !caps.projects}>
              <legend className="v2-label">{t("Related projects", "관련 프로젝트")}</legend>
              {projects.length === 0 ? <p className="v2-meta" style={{ margin: 0 }}>{t("No projects.", "프로젝트가 없어요.")} <Link href="/projects">{t("Create a project", "프로젝트 만들기")}</Link></p> : (
                <div className="v2-chips" role="group" aria-label={t("Related projects", "관련 프로젝트")}>{projects.map(p => <button key={p.id} type="button" className="v2-chip" aria-pressed={draft.projectIds.includes(p.id)} disabled={!draft.projectIds.includes(p.id) && draft.projectIds.length >= WEEKLY_PROJECT_LIMIT} onClick={() => toggleProject(p.id)}>{p.title}</button>)}</div>
              )}
              {errors.projectIds && <span className="v2-meta" style={{ color: "var(--v2-danger)" }}>{errors.projectIds}</span>}
            </fieldset>
            <details className="v2-details" open={Boolean(draft.retrospective)}>
              <summary>{t("Weekly reflection", "한 주 돌아보기")}</summary>
              <textarea className="v2-control" rows={3} aria-label={t("Weekly reflection", "한 주 돌아보기")} value={draft.retrospective} maxLength={LIMITS.retrospective} onChange={e => setDraft(d => ({ ...d, retrospective: e.target.value }))} placeholder={t("What went well, what to change", "잘된 점, 바꿀 점")} disabled={busy || !caps.retrospective} />
            </details>
            <div className="v2-form-actions">
              <button type="submit" className="v2-btn v2-btn-primary" disabled={!live || busy} >{busy ? t("Saving…", "저장 중…") : live ? t("Save", "저장") : `Save · ${WEEKLY_BACKEND.pendingLabel}`}</button>
              {status?.tone === "conflict" && <button type="button" className="v2-btn" onClick={reload}>{t("Load latest", "최신 내용 불러오기")}</button>}
            </div>
            <div aria-live="polite">{status?.text && <p className={`v2-alert ${status.tone === "error" ? "v2-alert-danger" : "v2-alert-info"}`} role={status.tone === "error" || status.tone === "conflict" ? "alert" : "status"} style={{ margin: 0 }}>{status.text}</p>}</div>
          </form>
        )}
      </section>

      <section className="v2-panel" aria-labelledby="weekly-past-h">
        <h2 id="weekly-past-h" className="v2-h2">{t("Past weeks", "지난 주")}</h2>
        {!live ? <p className="v2-empty">Past-week history is {WEEKLY_BACKEND.pendingLabel}. Use Previous week above to view each week.</p>
          : loaded.state === "ready" && loaded.past.length === 0 ? <p className="v2-empty">{t("No past weeks.", "지난 주 기록이 없어요.")}</p>
            : <ul className="v2-settings-list">{loaded.past.map(item => (
              <li key={item.weekStart} className="v2-weekly-past">
                <Link href={nav(item.weekStart)} className="v2-row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
                  <span className="v2-meta v2-num">{weekRangeLabel(item.weekStart)}</span>
                  <span className="v2-text" style={{ fontWeight: 700 }}>{item.title}</span>
                  {item.retrospective && <span className="v2-meta">{t("Has reflection", "돌아보기 있음")}</span>}
                </Link>
              </li>))}</ul>}
      </section>
    </div>
  );
}
