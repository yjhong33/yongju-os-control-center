"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, ListTodo, LoaderCircle, RotateCw, X } from "lucide-react";
import ConfirmDialog from "../confirm-dialog";
import { StatusBadge, type BadgeTone } from "../ui";
import { notify } from "../notice";
import EarlierNotes, { type EarlierNote } from "./earlier-notes";

type Project = { id: string; title: string; status: string; archivedAt?: string | null };
type Step = { id: string; projectId: string; title: string; note: string | null; status: string; archivedAt: string | null; dueOn: string | null };
type Listed = { project: Pick<Project,"id"|"title">; items: Step[] } | { project: Pick<Project,"id"|"title">; error: string };

/** Open the Tasks dialog from anywhere: `openTasks()` or `openTasks({ projectId })`. Also `/#tasks`; old note links
 * (`/#capture`, `#tasks-notes`) open Earlier notes. */
export const OPEN_TASKS = "yongju-open-tasks";
export const openTasks = (detail?: { projectId?: string; view?: "new" | "all" | "notes" }) => window.dispatchEvent(new CustomEvent(OPEN_TASKS, { detail }));

const STATUS: Record<string, [BadgeTone, string]> = { todo: ["neutral", "To do"], doing: ["primary", "In progress"], waiting: ["waiting", "Waiting"], blocked: ["waiting", "Blocked"], done: ["done", "Done"] };
const ERR: Record<string, string> = {
  unauthenticated: "Your session ended. Sign in again; what you typed is kept.",
  project_archived: "That project is archived. Choose another project.",
  idempotency_conflict: "This request was already saved with different content or a different project. Check All tasks, or discard this draft and start a new task.",
  invalid_contract: "Check the title (up to 160 characters) and the content (up to 1,500).",
  not_found: "That project wasn’t found. Choose it again.",
  invalid_relation: "This note is already linked to another project. Choose that project, or change the note’s project first.",
};
const errText = (code: string) => ERR[code] ?? "Couldn’t save. What you typed is kept — try again.";
const newClientId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { cache: "no-store", credentials: "same-origin", ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  const body = await r.json().catch(() => ({})) as T & { code?: string };
  if (!r.ok) throw new Error(r.status === 401 ? "unauthenticated" : body.code ?? "storage_unavailable");
  return body;
}

/** The current project when the page is a project detail (`/projects?id=…`). */
function projectFromUrl() {
  if (typeof window === "undefined" || window.location.pathname !== "/projects") return null;
  return new URL(window.location.href).searchParams.get("id");
}

/**
 * Tasks (UX-11), replacing the top "Note" entry. Write a task for a chosen project, or see every task with its project and
 * status. Saving uses the existing project steps API (POST /api/tasks into the same project_steps ledger with title + note; idempotent by
 * clientId, so a retry never duplicates). Success is shown only after the task is read back from the server.
 * UX-12: the standalone My Note entries are gone. Notes written before are kept and reachable here (Earlier notes, a
 * secondary view under All tasks), where they can be linked to a project or turned into a task; /archive keeps archived ones.
 */
export default function TaskComposer() {
  const dialog = useRef<HTMLDialogElement>(null), titleRef = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<"new" | "all" | "notes">("new");
  const [sourceNote, setSourceNote] = useState<EarlierNote | null>(null);
  const [projects, setProjects] = useState<{ state: "idle" | "loading" | "ready" | "error"; items: Project[] }>({ state: "idle", items: [] });
  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState(""), [note, setNote] = useState("");
  const [clientId, setClientId] = useState(newClientId);
  const [phase, setPhase] = useState<{ kind: "idle" | "saving" } | { kind: "error"; code: string } | { kind: "saved"; step: Step; project: Project }>({ kind: "idle" });
  const [confirmClose, setConfirmClose] = useState(false);
  const [list, setList] = useState<{ state: "idle" | "loading" | "ready" | "error"; rows: Listed[] }>({ state: "idle", rows: [] });
  const dirty = phase.kind !== "saved" && (title.trim() !== "" || note.trim() !== "");
  const active = projects.items.filter(p => !p.archivedAt);

  const loadProjects = useCallback(async () => {
    setProjects(p => ({ ...p, state: "loading" }));
    try { const r = await json<{ items: Project[] }>("/api/projects"); setProjects({ state: "ready", items: r.items ?? [] }); return r.items ?? []; }
    catch { setProjects({ state: "error", items: [] }); return []; }
  }, []);
  const loadAll = useCallback(async () => {
    setList({ state: "loading", rows: [] });
    try {
      const data=await json<{items:Array<Step & {projectTitle:string}>}>("/api/tasks");
      const groups=new Map<string,Listed>();
      for(const step of data.items){let group=groups.get(step.projectId);if(!group){group={project:{id:step.projectId,title:step.projectTitle},items:[]};groups.set(step.projectId,group);}if("items" in group)group.items.push(step);}
      setList({state:"ready",rows:[...groups.values()]});
    } catch {setList({state:"error",rows:[]});}
  }, []);

  const open = useCallback(async (detail?: { projectId?: string; view?: "new" | "all" | "notes" }) => {
    const d = dialog.current; if (!d) return;
    if (!d.open) d.showModal();
    const nextView = detail?.view ?? "new";
    setView(nextView);
    const items = projects.state === "ready" ? projects.items : await loadProjects();
    const preferred = detail?.projectId ?? projectFromUrl();
    const usable = items.filter(p => !p.archivedAt);
    setProjectId(cur => (preferred && usable.some(p => p.id === preferred) ? preferred : cur && usable.some(p => p.id === cur) ? cur : usable[0]?.id ?? ""));
    if (nextView === "all") void loadAll(); else requestAnimationFrame(() => titleRef.current?.focus());
  }, [projects, loadProjects, loadAll]);

  useEffect(() => {
    const onOpen = (e: Event) => void open((e as CustomEvent).detail);
    const fromHash = () => {
      const h = window.location.hash;
      if (h === "#tasks") void open();
      else if (h === "#tasks-notes" || h === "#capture") void open({ view: "notes" });
    };
    window.addEventListener(OPEN_TASKS, onOpen); window.addEventListener("hashchange", fromHash); fromHash();
    return () => { window.removeEventListener(OPEN_TASKS, onOpen); window.removeEventListener("hashchange", fromHash); };
  }, [open]);

  const reallyClose = () => {
    setConfirmClose(false); dialog.current?.close();
    if (["#tasks", "#tasks-notes", "#capture"].includes(window.location.hash)) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  };
  const requestClose = () => (dirty && phase.kind !== "saving" ? setConfirmClose(true) : reallyClose());
  const discard = () => { setTitle(""); setNote(""); setSourceNote(null); setClientId(newClientId()); setPhase({ kind: "idle" }); reallyClose(); };
  /** Earlier note → task: prefilled, editable draft for the note's project (or the current choice). The note stays as it is. */
  const makeTask = (n: EarlierNote) => {
    setSourceNote(n); setTitle(n.title.slice(0, 160)); setNote(n.body.slice(0, 1500)); setPhase({ kind: "idle" });
    if (n.projectId && active.some(p => p.id === n.projectId)) setProjectId(n.projectId);
    setView("new"); requestAnimationFrame(() => titleRef.current?.focus());
  };

  const save = async () => {
    const project = active.find(p => p.id === projectId);
    if (!project || !title.trim()) return;
    setPhase({ kind: "saving" });
    try {
      // From an earlier note, the server derives the retry key from the note and links the note to the project.
      const body = { ...(sourceNote ? { sourceNoteId: sourceNote.id } : { clientId }), title: title.trim(), ...(note.trim() ? { note: note.trim() } : {}), makeNext: false };
      const created = await json<{ item: Step }>("/api/tasks", { method: "POST", body: JSON.stringify({...body,projectId:project.id}) });
      // Read back before saying it is saved.
      const check = await json<{ items: Step[] }>(`/api/projects/${encodeURIComponent(project.id)}/steps`);
      const stored = (check.items ?? []).find(s => s.id === created.item?.id);
      if (!stored) throw new Error("storage_unavailable");
      setPhase({ kind: "saved", step: stored, project });
      setTitle(""); setNote(""); setSourceNote(null); setClientId(newClientId());
      notify(`Task added to “${project.title}”.`);
      window.dispatchEvent(new Event("yongju-private-refresh"));
    } catch (e) { setPhase({ kind: "error", code: e instanceof Error ? e.message : "storage_unavailable" }); }
  };

  const saving = phase.kind === "saving";
  return <>
    <dialog ref={dialog} className="v2-capture v2-tasks" aria-labelledby="tasks-title" onCancel={e => { e.preventDefault(); requestClose(); }}>
      <div className="v2-capture-head"><h2 id="tasks-title" className="v2-h2">Tasks</h2><button type="button" className="v2-icon-btn" aria-label="Close tasks" onClick={requestClose}><X size={20} aria-hidden="true" /></button></div>
      {view !== "notes" && <div className="v2-seg" role="tablist" aria-label="Tasks view">
        <button type="button" role="tab" className="v2-seg-btn" aria-selected={view === "new"} onClick={() => { setView("new"); requestAnimationFrame(() => titleRef.current?.focus()); }}>New task</button>
        <button type="button" role="tab" className="v2-seg-btn" aria-selected={view === "all"} onClick={() => { setView("all"); void loadAll(); }}>All tasks</button>
      </div>}

      {view === "new" && <form className="v2-form v2-tasks-form" onSubmit={e => { e.preventDefault(); void save(); }} aria-busy={saving || undefined}>
        {projects.state === "error" && <p role="alert" className="v2-alert v2-alert-danger" style={{ margin: 0 }}>Couldn’t load your projects. <button type="button" className="v2-link-btn" onClick={() => void loadProjects()}>Try again</button></p>}
        {projects.state === "ready" && active.length === 0 && <p className="v2-empty" style={{ margin: 0 }}>No project yet. <Link href="/projects?new=1">Create a project</Link> first; tasks always belong to one.</p>}
        {sourceNote && <p className="v2-meta v2-tasks-source" style={{ margin: 0 }}>From the note “{sourceNote.title}” ({sourceNote.occurredAt}). The note stays as it is and is linked to the project you choose. <button type="button" className="v2-link-btn" disabled={saving} onClick={() => { setSourceNote(null); setTitle(""); setNote(""); setPhase({ kind: "idle" }); }}>Start a blank task</button></p>}
        <label className="v2-field"><span>Project</span>
          <select value={projectId} disabled={saving || projects.state !== "ready" || active.length === 0} onChange={e => { setProjectId(e.target.value); if (phase.kind !== "saving") setPhase({ kind: "idle" }); }}>
            {projects.state !== "ready" && <option value="">Loading projects…</option>}
            {active.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </label>
        <label className="v2-field"><span>Title</span><input ref={titleRef} value={title} maxLength={160} required disabled={saving} onChange={e => { setTitle(e.target.value); if (phase.kind === "saved" || phase.kind === "error") setPhase({ kind: "idle" }); }} /></label>
        <label className="v2-field"><span>Details (optional)</span><textarea value={note} maxLength={1500} rows={4} disabled={saving} onChange={e => setNote(e.target.value)} /></label>
        <div className="v2-form-actions">
          <button type="submit" className="v2-btn v2-btn-primary" disabled={saving || !title.trim() || !active.some(p => p.id === projectId)}>{saving ? <><LoaderCircle size={16} className="animate-spin" aria-hidden="true" />Saving…</> : phase.kind === "error" ? <><RotateCw size={16} aria-hidden="true" />Try again</> : "Save task"}</button>
        </div>
        <p role="status" aria-live="polite" className="v2-meta" style={{ margin: 0 }}>
          {phase.kind === "error" && <span className="v2-tasks-error" role="alert">{errText(phase.code)}</span>}
          {phase.kind === "saved" && <>Saved to <Link href={`/projects?id=${encodeURIComponent(phase.project.id)}&pt=todo`} onClick={reallyClose}>{phase.project.title}</Link> · {STATUS[phase.step.status]?.[1] ?? phase.step.status}.</>}
        </p>
      </form>}

      {view === "all" && <div className="v2-tasks-all" aria-busy={list.state === "loading" || undefined}>
        {list.state === "loading" && <p role="status" className="v2-meta">Loading tasks…</p>}
        {list.state === "error" && <p role="alert" className="v2-meta">Couldn’t load your tasks. <button type="button" className="v2-link-btn" onClick={() => void loadAll()}>Try again</button></p>}
        {list.state === "ready" && list.rows.length === 0 && <p className="v2-empty">No tasks yet.</p>}
        {list.rows.map(row => <section key={row.project.id} className="v2-tasks-group" aria-labelledby={`tg-${row.project.id}`}>
          <div className="v2-home-sec-head"><h3 id={`tg-${row.project.id}`} className="v2-section-label">{row.project.title}</h3>
            <Link href={`/projects?id=${encodeURIComponent(row.project.id)}&pt=todo`} className="v2-text-link" onClick={reallyClose} aria-label={`Open ${row.project.title}`}><ExternalLink size={15} aria-hidden="true" />Open</Link></div>
          {"error" in row ? <p role="alert" className="v2-meta">Couldn’t load this project’s tasks. <button type="button" className="v2-link-btn" onClick={() => void loadAll()}>Try again</button></p>
            : row.items.length === 0 ? <p className="v2-meta" style={{ margin: 0 }}>No tasks.</p>
            : <ul className="v2-list">{[...row.items].sort((a, b) => Number(a.status === "done") - Number(b.status === "done")).map(s => <li key={s.id} className="v2-row">
              <ListTodo size={16} aria-hidden="true" className="v2-row-chevron" />
              <span className="v2-row-main"><span className="v2-row-title">{s.title}</span>{s.note && <span className="v2-meta v2-clamp-2">{s.note}</span>}</span>
              <StatusBadge tone={STATUS[s.status]?.[0] ?? "neutral"}>{STATUS[s.status]?.[1] ?? s.status}</StatusBadge>
            </li>)}</ul>}
        </section>)}
        {list.state !== "loading" && <button type="button" className="v2-link-btn v2-tasks-notes-link" onClick={() => setView("notes")}>Earlier notes</button>}
      </div>}

      {view === "notes" && <EarlierNotes projects={projects.items} onBack={() => { setView("all"); void loadAll(); }} onMakeTask={makeTask} />}
    </dialog>
    <ConfirmDialog open={confirmClose} title="Discard this task?" confirmLabel="Discard" cancelLabel="Keep editing" tone="danger" onCancel={() => setConfirmClose(false)} onConfirm={discard}>
      The title and details you typed haven’t been saved.
    </ConfirmDialog>
  </>;
}
