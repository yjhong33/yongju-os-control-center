"use client";
import { useState, useSyncExternalStore } from "react";
import { Archive, ArchiveRestore, CircleCheck, CirclePause, MoreHorizontal, RotateCcw, Trash2 } from "lucide-react";
import { useT, type Translate } from "../settings/preferences";
import { useProjectDelete } from "./project-trash";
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
const STATE_KO: Record<ProjectState, string> = { active: "진행 중", paused: "보류", completed: "완료", archived: "보관됨" };
// Korean by default (2026-11-26): the list and banner were still English in the Korean app.
export const stateLabel = (t: Translate, s: ProjectState) => t(STATE_LABEL[s], STATE_KO[s]);
const ERRORS: Record<string, [string, string]> = {
  version_conflict: ["This project changed elsewhere. The list was refreshed; try again.", "다른 곳에서 바뀌어 목록을 새로 고쳤어요. 다시 시도해 주세요."],
  not_found: ["This project no longer exists.", "이 프로젝트는 더 이상 없어요."],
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

export async function changeProjectState(project: ManagedProject, next: ProjectState, t: Translate = en => en) {
  const body: Record<string, unknown> = { expectedVersion: project.updatedAt };
  if (next === "archived") body.archived = true;
  else { body.status = next; if (project.archivedAt) body.archived = false; }
  const response = await fetch(`/api/projects/${encodeURIComponent(project.id)}`, { method: "PATCH", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  // The response's `version` is the project's new updated_at (the next expectedVersion).
  const result = await response.json().catch(() => ({})) as { ok?: boolean; code?: string; item?: { status: string; archivedAt: string | null; version: string } };
  if (!response.ok || !result.ok || !result.item?.version) {
    window.dispatchEvent(new Event("yongju-private-refresh"));
    const e = ERRORS[result.code ?? ""];
    throw new Error(e ? t(e[0], e[1]) : t("Couldn’t change the project.", "프로젝트를 바꾸지 못했어요."));
  }
  overrides.set(project.id, { status: result.item.status, archivedAt: result.item.archivedAt, updatedAt: result.item.version });
  emit();
  window.dispatchEvent(new Event("yongju-private-refresh"));
  return result.item;
}

function menuFor(t: Translate, state: ProjectState, run: (next: ProjectState) => void, remove?: () => void): MenuItem[] {
  const del: MenuItem[] = remove ? [{ key: "delete", label: t("Delete", "삭제"), icon: Trash2, danger: true, separatorBefore: true, onSelect: remove }] : [];
  if (state === "archived") return [
    { key: "paused", label: t("Restore as on hold", "보류로 복원"), icon: CirclePause, onSelect: () => run("paused") },
    { key: "completed", label: t("Restore as complete", "완료로 복원"), icon: CircleCheck, onSelect: () => run("completed") },
    ...del,
  ];
  return [
    ...(state !== "paused" ? [{ key: "paused", label: t("Move to on hold", "보류로 옮기기"), icon: CirclePause, onSelect: () => run("paused") }] : []),
    ...(state !== "completed" ? [{ key: "completed", label: t("Mark complete", "완료로 표시"), icon: CircleCheck, onSelect: () => run("completed") }] : []),
    { key: "archived", label: t("Archive", "보관하기"), icon: Archive, separatorBefore: true, onSelect: () => run("archived") },
    ...del,
  ];
}

const FILTERS: { id: "all" | Exclude<ProjectState, "active">; label: [string, string] }[] = [
  { id: "all", label: ["All", "전체"] }, { id: "paused", label: ["On hold", "보류"] }, { id: "completed", label: ["Complete", "완료"] }, { id: "archived", label: ["Archived", "보관됨"] },
];

/** The Projects list's hidden group: filter by state, Restore in one tap, other moves in ⋯. */
export function InactiveProjects<T extends ManagedProject>({ projects, href, onOpen, onChanged }: { projects: T[]; href: (p: T) => string; onOpen: (p: T, event: React.MouseEvent<HTMLAnchorElement>) => void; onChanged?: (id: string, next: ProjectState) => void }) {
  const t = useT();
  const remover = useProjectDelete(() => {});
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
      await changeProjectState(project, next, t); onChanged?.(project.id, next);
      const title = projectDisplayTitle(project.title);
      notify(next === "active" ? t(`“${title}” is active again.`, `‘${title}’ 다시 진행 중이에요.`) : t(`“${title}” moved to ${STATE_LABEL[next].toLowerCase()}.`, `‘${title}’ → ${STATE_KO[next]}`));
    } catch (e) { setError(e instanceof Error ? e.message : t("Couldn’t change the project.", "프로젝트를 바꾸지 못했어요.")); }
    finally { setBusy(null); }
  };
  return <div className="v2-inactive">
    {remover.dialog}
    <div className="v2-inactive-filters" role="group" aria-label={t("Show", "보기")}>
      {FILTERS.map(f => { const n = f.id === "all" ? projects.length : counts[f.id]; return (f.id === "all" || n > 0) && <button key={f.id} type="button" className="v2-inactive-chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{t(f.label[0], f.label[1])}<span className="v2-num">{n}</span></button>; })}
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
            <span className="v2-inactive-tag" data-state={state}>{stateLabel(t, state)}</span>
          </span>
          <button type="button" className="v2-inactive-restore" disabled={Boolean(busy)} onClick={() => void run(project, "active")} aria-label={t(`Restore ${title} to active`, `${title} 다시 진행`)}>
            {state === "archived" ? <ArchiveRestore size={15} aria-hidden="true" /> : <RotateCcw size={15} aria-hidden="true" />}{busy === project.id ? t("Saving…", "저장 중…") : t("Restore", "복원")}
          </button>
          <PopoverMenu label={t(`More for ${title}`, `${title} 메뉴`)} triggerClassName="v2-icon-btn v2-inactive-more" items={menuFor(t, state, next => void run(project, next), () => remover.ask(project))}><MoreHorizontal size={18} aria-hidden="true" /></PopoverMenu>
        </li>;
      })}
    </ul>
  </div>;
}

/** Project detail: when the project is on hold, complete or archived, say so and offer Restore right there. */
export function ProjectStateBanner({ project, onChanged }: { project: ManagedProject; onChanged?: (id: string, next: ProjectState) => void }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const state = stateOf(project);
  if (state === "active") return null;
  const run = async (next: ProjectState) => {
    if (busy) return;
    setBusy(true); setError(null);
    try { await changeProjectState(project, next, t); onChanged?.(project.id, next); notify(next === "active" ? t("This project is active again.", "다시 진행 중이에요.") : t(`Moved to ${STATE_LABEL[next].toLowerCase()}.`, `${STATE_KO[next]}(으)로 옮겼어요.`)); }
    catch (e) { setError(e instanceof Error ? e.message : t("Couldn’t change the project.", "프로젝트를 바꾸지 못했어요.")); }
    finally { setBusy(false); }
  };
  return <div className="v2-state-banner" data-state={state} role="status">
    {/* State only, no explanation (ui-review §1). */}
    <span className="v2-state-banner-text">{stateLabel(t, state)}</span>
    <button type="button" className="v2-inactive-restore" disabled={busy} onClick={() => void run("active")}>{state === "archived" ? <ArchiveRestore size={15} aria-hidden="true" /> : <RotateCcw size={15} aria-hidden="true" />}{busy ? t("Saving…", "저장 중…") : t("Restore", "복원")}</button>
    <PopoverMenu label={t("More status options", "상태 메뉴")} triggerClassName="v2-icon-btn v2-inactive-more" items={menuFor(t, state, next => void run(next))}><MoreHorizontal size={18} aria-hidden="true" /></PopoverMenu>
    {error && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0, flexBasis: "100%" }}>{error}</p>}
  </div>;
}
