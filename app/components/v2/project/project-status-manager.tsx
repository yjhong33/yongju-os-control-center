"use client";
import { useState, useSyncExternalStore } from "react";
import { Archive, ArchiveRestore, CircleCheck, CirclePause, MoreHorizontal, RotateCcw } from "lucide-react";
import PopoverMenu, { type MenuItem } from "../popover-menu";
import ProjectSwatch from "./project-swatch";
import { notify } from "../notice";
import { keepDots } from "../text";
import { projectDisplayTitle } from "@/lib/mobile-navigation.mjs";

/**
 * Bring projects back from On hold, Complete or Archived (user request 2026-11-12), and move them between those states.
 * Uses the existing contract PATCH /api/projects/:id { expectedVersion, status?, archived? } (lib/life/project-execution-api.mjs):
 * status is active | paused | completed; an archived project only accepts a change that includes archived:false.
 * Nothing is deleted. Archiving had turned off the project's Gmail bindings; restoring does not turn them back on.
 */
export type ManagedProject = { id: string; title: string; status: string; archivedAt: string | null; updatedAt: string };
export type ProjectState = "active" | "paused" | "completed" | "archived";
export const stateOf = (p: Pick<ManagedProject, "status" | "archivedAt">): ProjectState => p.archivedAt ? "archived" : (p.status as ProjectState);
export const STATE_LABEL: Record<ProjectState, string> = { active: "Active", paused: "On hold", completed: "Complete", archived: "Archived" };
const ERRORS: Record<string, string> = {
  version_conflict: "This project changed elsewhere. The list was refreshed; try again.",
  not_found: "This project no longer exists.",
};

// Server answers win once the re-read arrives; until then the latest saved state shows right away.
const overrides = new Map<string, Pick<ManagedProject, "status" | "archivedAt" | "updatedAt">>();
let version = 0;
const listeners = new Set<() => void>();
const emit = () => { version += 1; listeners.forEach(l => l()); };
export function useProjectOverrides() {
  return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, () => version, () => 0);
}
export function withOverrides<T extends ManagedProject>(projects: T[]): T[] {
  return projects.map(p => {
    const o = overrides.get(p.id);
    if (!o) return p;
    if (p.updatedAt >= o.updatedAt) { overrides.delete(p.id); return p; }
    return { ...p, ...o };
  });
}

export async function changeProjectState(project: ManagedProject, next: ProjectState) {
  const body: Record<string, unknown> = { expectedVersion: project.updatedAt };
  if (next === "archived") body.archived = true;
  else { body.status = next; if (project.archivedAt) body.archived = false; }
  const response = await fetch(`/api/projects/${encodeURIComponent(project.id)}`, { method: "PATCH", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  // The response's `version` is the project's new updated_at (the next expectedVersion).
  const result = await response.json().catch(() => ({})) as { ok?: boolean; code?: string; item?: { status: string; archivedAt: string | null; version: string } };
  if (!response.ok || !result.ok || !result.item?.version) {
    window.dispatchEvent(new Event("yongju-private-refresh"));
    throw new Error(ERRORS[result.code ?? ""] ?? "Couldn’t change the project. Nothing was changed.");
  }
  overrides.set(project.id, { status: result.item.status, archivedAt: result.item.archivedAt, updatedAt: result.item.version });
  emit();
  window.dispatchEvent(new Event("yongju-private-refresh"));
  return result.item;
}

function menuFor(state: ProjectState, run: (next: ProjectState) => void): MenuItem[] {
  if (state === "archived") return [
    { key: "paused", label: "Restore as on hold", icon: CirclePause, onSelect: () => run("paused") },
    { key: "completed", label: "Restore as complete", icon: CircleCheck, onSelect: () => run("completed") },
  ];
  return [
    ...(state !== "paused" ? [{ key: "paused", label: "Move to on hold", icon: CirclePause, onSelect: () => run("paused") }] : []),
    ...(state !== "completed" ? [{ key: "completed", label: "Mark complete", icon: CircleCheck, onSelect: () => run("completed") }] : []),
    { key: "archived", label: "Archive", icon: Archive, separatorBefore: true, onSelect: () => run("archived") },
  ];
}

const FILTERS: { id: "all" | Exclude<ProjectState, "active">; label: string }[] = [
  { id: "all", label: "All" }, { id: "paused", label: "On hold" }, { id: "completed", label: "Complete" }, { id: "archived", label: "Archived" },
];

/** The Projects list's hidden group: filter by state, Restore in one tap, other moves in ⋯. */
export function InactiveProjects<T extends ManagedProject>({ projects, href, onOpen, onChanged }: { projects: T[]; href: (p: T) => string; onOpen: (p: T, event: React.MouseEvent<HTMLAnchorElement>) => void; onChanged?: (id: string, next: ProjectState) => void }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const counts = { paused: 0, completed: 0, archived: 0 } as Record<Exclude<ProjectState, "active">, number>;
  for (const p of projects) { const s = stateOf(p); if (s !== "active") counts[s] += 1; }
  const shown = projects.filter(p => filter === "all" || stateOf(p) === filter);
  const run = async (project: T, next: ProjectState) => {
    if (busy) return;
    setBusy(project.id); setError(null);
    try {
      await changeProjectState(project, next); onChanged?.(project.id, next);
      notify(next === "active" ? `“${projectDisplayTitle(project.title)}” is active again.` : `“${projectDisplayTitle(project.title)}” moved to ${STATE_LABEL[next].toLowerCase()}.`);
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn’t change the project."); }
    finally { setBusy(null); }
  };
  return <div className="v2-inactive">
    <div className="v2-inactive-filters" role="group" aria-label="Show">
      {FILTERS.map(f => { const n = f.id === "all" ? projects.length : counts[f.id]; return (f.id === "all" || n > 0) && <button key={f.id} type="button" className="v2-inactive-chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}<span className="v2-num">{n}</span></button>; })}
    </div>
    {error && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>{error}</p>}
    <ul className="v2-inactive-list">
      {shown.map(project => {
        const state = stateOf(project);
        const title = projectDisplayTitle(project.title);
        return <li key={project.id} className="v2-inactive-row" aria-busy={busy === project.id || undefined}>
          <ProjectSwatch projectId={project.id} size={14} />
          <span className="v2-inactive-main">
            <a href={href(project)} className="v2-inactive-title" onClick={event => onOpen(project, event)}>{keepDots(title)}</a>
            <span className="v2-inactive-tag" data-state={state}>{STATE_LABEL[state]}</span>
          </span>
          <button type="button" className="v2-inactive-restore" disabled={Boolean(busy)} onClick={() => void run(project, "active")} aria-label={`Restore ${title} to active`}>
            {state === "archived" ? <ArchiveRestore size={15} aria-hidden="true" /> : <RotateCcw size={15} aria-hidden="true" />}{busy === project.id ? "Saving…" : "Restore"}
          </button>
          <PopoverMenu label={`More for ${title}`} triggerClassName="v2-icon-btn v2-inactive-more" items={menuFor(state, next => void run(project, next))}><MoreHorizontal size={18} aria-hidden="true" /></PopoverMenu>
        </li>;
      })}
    </ul>
  </div>;
}

/** Project detail: when the project is on hold, complete or archived, say so and offer Restore right there. */
export function ProjectStateBanner({ project, onChanged }: { project: ManagedProject; onChanged?: (id: string, next: ProjectState) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const state = stateOf(project);
  if (state === "active") return null;
  const run = async (next: ProjectState) => {
    if (busy) return;
    setBusy(true); setError(null);
    try { await changeProjectState(project, next); onChanged?.(project.id, next); notify(next === "active" ? "This project is active again." : `Moved to ${STATE_LABEL[next].toLowerCase()}.`); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn’t change the project."); }
    finally { setBusy(false); }
  };
  return <div className="v2-state-banner" data-state={state} role="status">
    <span className="v2-state-banner-text">{state === "archived" ? "Notes and records are kept. Restore to work on it again." : "Hidden from active projects. Restore to bring it back."}</span>
    <button type="button" className="v2-inactive-restore" disabled={busy} onClick={() => void run("active")}>{state === "archived" ? <ArchiveRestore size={15} aria-hidden="true" /> : <RotateCcw size={15} aria-hidden="true" />}{busy ? "Saving…" : "Restore"}</button>
    <PopoverMenu label="More status options" triggerClassName="v2-icon-btn v2-inactive-more" items={menuFor(state, next => void run(next))}><MoreHorizontal size={18} aria-hidden="true" /></PopoverMenu>
    {error && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0, flexBasis: "100%" }}>{error}</p>}
  </div>;
}
