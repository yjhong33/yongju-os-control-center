"use client";

import Link from "next/link";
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
    setErrors(found);
    if (!live || Object.keys(found).length) return;
    setStatus({ tone: "busy", text: "Saving…" });
    live.save({ weekStart, ...draft, expectedVersion: loaded.item?.version ?? 0 }).then(item => {
      setLoaded(current => ({ ...current, item }));
      setStatus({ tone: "ok", text: "Saved. It stays after refresh. Nothing is entered in Notion." });
    }, (error: { code?: string }) => {
      setStatus(error?.code === "version_conflict"
        ? { tone: "conflict", text: "It changed elsewhere first. What you typed is kept — load the latest and compare." }
        : { tone: "error", text: error?.code === "unauthenticated" ? "Your sign-in expired. Use “Sign in again” at the top; what you typed is kept, then save again." : "Couldn’t save. What you typed is kept; please try again." });
    });
  };

  const isThisWeek = weekStart === thisWeek;
  const busy = status?.tone === "busy";
  const toggleProject = (id: string) => setDraft(current => ({ ...current, projectIds: current.projectIds.includes(id) ? current.projectIds.filter(p => p !== id) : [...current.projectIds, id] }));
  const nav = (iso: string) => `${basePath}${basePath.includes("?") ? "" : "?"}week=${iso}`;
  const reload = () => { setStatus(null); setLoaded(c => ({ ...c, state: "loading" })); setAttempt(n => n + 1); };

  return (
    <div className="v2-weekly">
      <header className="v2-page-head">
        <h1 className="v2-h1">Weekly theme</h1>
        <StatusBadge tone="primary">Site original</StatusBadge>
        {loaded.item && <StatusBadge tone={loaded.item.provenance === "user_authored" ? "done" : "unverified"}>{loaded.item.provenance === "user_authored" ? "Written by you" : "Source unconfirmed"}</StatusBadge>}
        {!live && <StatusBadge tone="unverified">{WEEKLY_BACKEND.pendingLabel}</StatusBadge>}
      </header>
      <nav className="v2-weekly-nav" aria-label="Move week">
        <Link href={nav(addDays(weekStart, -7))} className="v2-btn">‹ Previous week</Link>
        <p className="v2-text v2-num" aria-live="polite" style={{ fontWeight: 700 }}>{weekRangeLabel(weekStart)}{isThisWeek ? " · this week" : ""}</p>
        {!isThisWeek && <Link href={nav(thisWeek)} className="v2-btn">This week</Link>}
        <Link href={nav(addDays(weekStart, 7))} className="v2-btn">Next week ›</Link>
      </nav>
      {!live && <p className="v2-alert v2-alert-info" role="note" style={{ margin: 0 }}><strong>Review only</strong> · {WEEKLY_BACKEND.reason} Input disappears on refresh.</p>}
      {loaded.state === "failed" && <div className="v2-alert v2-alert-danger" role="alert">Couldn’t load the weekly theme. Saved records are safe. <button type="button" className="v2-btn" onClick={reload}>Try again</button></div>}

      <section className="v2-panel" aria-labelledby="weekly-form-h" aria-busy={loaded.state === "loading" || busy || undefined}>
        <h2 id="weekly-form-h" className="v2-h2">{isThisWeek ? "Focus for this week" : `${weekRangeLabel(weekStart)} Theme`}</h2>
        {live && loaded.state === "ready" && !loaded.item && <p className="v2-meta" style={{ margin: 0 }}>No theme for this week yet. Write a title and a few lines.</p>}
        {loaded.state === "loading" ? <p className="v2-meta" style={{ margin: 0 }}>Loading…</p> : (
          <form className="v2-weekly-form" onSubmit={event => { event.preventDefault(); save(); }} noValidate>
            <label className="v2-label">Title
              <input className="v2-control" value={draft.title} maxLength={LIMITS.title} onChange={e => setDraft(d => ({ ...d, title: e.target.value }))} placeholder="e.g. Learn the core principle and carry it into the next experiment" aria-invalid={errors.title ? true : undefined} aria-describedby={errors.title ? "weekly-title-err" : undefined} disabled={busy} />
              {errors.title && <span id="weekly-title-err" className="v2-meta" style={{ color: "var(--v2-danger)" }}>{errors.title}</span>}
            </label>
            <label className="v2-label">Text
              <textarea className="v2-control" rows={5} value={draft.body} maxLength={LIMITS.body} onChange={e => setDraft(d => ({ ...d, body: e.target.value }))} placeholder="What you’ll do this week, and why." disabled={busy} />
            </label>
            <fieldset className="v2-weekly-projects" disabled={busy || !caps.projects}>
              <legend className="v2-label">Related projects <span className="v2-hint">{caps.projects ? "Optional" : "Not saved · needs a contract"}</span></legend>
              {projects.length === 0 ? <p className="v2-meta" style={{ margin: 0 }}>No projects. <Link href="/projects">Create a project</Link></p> : (
                <div className="v2-chips" role="group" aria-label="Related projects">{projects.map(p => <button key={p.id} type="button" className="v2-chip" aria-pressed={draft.projectIds.includes(p.id)} onClick={() => toggleProject(p.id)}>{p.title}</button>)}</div>
              )}
              {errors.projectIds && <span className="v2-meta" style={{ color: "var(--v2-danger)" }}>{errors.projectIds}</span>}
            </fieldset>
            <details className="v2-details" open={Boolean(draft.retrospective)}>
              <summary>Weekly reflection · {caps.retrospective ? "Optional" : "Not saved"}</summary>
              <textarea className="v2-control" rows={3} aria-label="Weekly reflection" value={draft.retrospective} maxLength={LIMITS.retrospective} onChange={e => setDraft(d => ({ ...d, retrospective: e.target.value }))} placeholder="What went well and what to change. No need to re-list completed work or learning." disabled={busy || !caps.retrospective} />
            </details>
            {(!caps.projects || !caps.retrospective) && <p className="v2-meta" style={{ margin: 0 }}>The save API stores only the title and text. Related projects and reflection aren’t saved, so their inputs are off; add a reflection at the end of the text if needed.</p>}
            <div className="v2-form-actions">
              <button type="submit" className="v2-btn v2-btn-primary" disabled={!live || busy} aria-describedby="weekly-save-note">{busy ? "Saving…" : live ? "Save" : `Save · ${WEEKLY_BACKEND.pendingLabel}`}</button>
              <span id="weekly-save-note" className="v2-meta">{live ? (loaded.item ? `Last saved ${new Date(loaded.item.updatedAt).toLocaleString("en-GB", { timeZone: "Asia/Seoul" })} · version ${loaded.item.version}` : "Not saved yet") : "Available once the save API is connected."}</span>
              {status?.tone === "conflict" && <button type="button" className="v2-btn" onClick={reload}>Load latest</button>}
            </div>
            <div aria-live="polite">{status && <p className={`v2-alert ${status.tone === "error" ? "v2-alert-danger" : "v2-alert-info"}`} role={status.tone === "error" || status.tone === "conflict" ? "alert" : "status"} style={{ margin: 0 }}>{status.text}</p>}</div>
          </form>
        )}
        <p className="v2-meta" style={{ margin: 0 }}>Weekly themes live only on this site. Notion gets no separate weekly ledger — at most a link back here.</p>
      </section>

      <section className="v2-panel" aria-labelledby="weekly-past-h">
        <h2 id="weekly-past-h" className="v2-h2">Past weeks</h2>
        {!live ? <p className="v2-empty">Past-week history is {WEEKLY_BACKEND.pendingLabel}. Use Previous week above to view each week.</p>
          : loaded.state === "ready" && loaded.past.length === 0 ? <p className="v2-empty">No past weeks.</p>
            : <ul className="v2-settings-list">{loaded.past.map(item => (
              <li key={item.weekStart} className="v2-weekly-past">
                <Link href={nav(item.weekStart)} className="v2-row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
                  <span className="v2-meta v2-num">{weekRangeLabel(item.weekStart)}</span>
                  <span className="v2-text" style={{ fontWeight: 700 }}>{item.title}</span>
                  <span className="v2-meta">{item.provenance === "user_authored" ? "Written by you" : "Source unconfirmed"}</span>
                  {item.retrospective && <span className="v2-meta">Has reflection</span>}
                </Link>
              </li>))}</ul>}
      </section>
    </div>
  );
}
