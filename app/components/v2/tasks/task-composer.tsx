"use client";
import PreservedRecords from "./preserved-records";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronRight, LoaderCircle, Plus, RotateCcw, X } from "lucide-react";
import ConfirmDialog from "../confirm-dialog";
import { StatusBadge, type BadgeTone } from "../ui";

type Project = { id: string; title: string; status: string; archivedAt?: string | null };
type Step = { id: string; projectId: string; title: string; note: string | null; status: string; archivedAt: string | null; dueOn: string | null; version?: string | number };
type Row = Step & { projectTitle: string };

/** Open the Tasks sheet from anywhere: `openTasks()` or `openTasks({ projectId })`. Also `/#tasks`. */
export const OPEN_TASKS = "yongju-open-tasks";
export const openTasks = (detail?: { projectId?: string; view?: "new" | "all" | "records" }) => window.dispatchEvent(new CustomEvent(OPEN_TASKS, { detail }));

const STATUS: Record<string, [BadgeTone, string]> = { doing: ["primary", "In progress"], waiting: ["waiting", "Waiting"], blocked: ["waiting", "Blocked"] };
const ERR: Record<string, string> = {
  unauthenticated: "Your session ended. Sign in again; what you typed is kept.",
  project_archived: "That project is archived. Choose another project.",
  idempotency_conflict: "This was already saved with different content. Start a new task.",
  invalid_contract: "Check the title (up to 160 characters) and the details (up to 1,500).",
  not_found: "That project wasn’t found. Choose it again.",
  version_conflict: "It changed elsewhere first. The list is updated; try again.",
};
const errText = (code: string) => ERR[code] ?? "Couldn’t save. What you typed is kept — try again.";
const newClientId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const dueLabel = (iso: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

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
 * Tasks (redesigned 2026-11-17 after "I can't tell what this screen is for"): one to-do list across projects.
 * - A fixed header (title, what it is, close) that never scrolls away; on phones a bottom sheet clear of the status bar.
 * - Add in one line at the top: project + title, Enter. Details are optional.
 * - Open / Done lists grouped by project; tap the circle to complete (or reopen) — the existing step PATCH with the
 *   step's version, so a change made elsewhere is never overwritten. Each group opens its project.
 * - Earlier independent records stay reachable from the footer (read-only, explicit project linking).
 * Saving still uses POST /api/tasks (idempotent by clientId) and is shown only after the list read back contains it.
 */
export default function TaskComposer() {
  const dialog = useRef<HTMLDialogElement>(null), titleRef = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<"list" | "records">("list");
  const [show, setShow] = useState<"open" | "done">("open");
  const [projects, setProjects] = useState<{ state: "idle" | "loading" | "ready" | "error"; items: Project[] }>({ state: "idle", items: [] });
  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState(""), [note, setNote] = useState(""), [withNote, setWithNote] = useState(false);
  const [clientId, setClientId] = useState(newClientId);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean; undo?: () => void } | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [list, setList] = useState<{ state: "idle" | "loading" | "ready" | "error"; rows: Row[] }>({ state: "idle", rows: [] });
  const [busy, setBusy] = useState<Set<string>>(() => new Set());
  const messageTimer = useRef(0);
  const dirty = title.trim() !== "" || note.trim() !== "";
  const active = projects.items.filter(p => !p.archivedAt);

  const say = (next: { text: string; error?: boolean; undo?: () => void } | null) => {
    window.clearTimeout(messageTimer.current); setMessage(next);
    if (next && !next.error) messageTimer.current = window.setTimeout(() => setMessage(null), next.undo ? 6000 : 3500);
  };
  useEffect(() => () => window.clearTimeout(messageTimer.current), []);

  const loadProjects = useCallback(async () => {
    setProjects(p => ({ ...p, state: "loading" }));
    try { const r = await json<{ items: Project[] }>("/api/projects"); setProjects({ state: "ready", items: r.items ?? [] }); return r.items ?? []; }
    catch { setProjects({ state: "error", items: [] }); return []; }
  }, []);
  const loadAll = useCallback(async (quiet = false) => {
    if (!quiet) setList(l => ({ state: l.rows.length ? "ready" : "loading", rows: l.rows }));
    try { const data = await json<{ items: Row[] }>("/api/tasks"); setList({ state: "ready", rows: data.items ?? [] }); return data.items ?? []; }
    catch { setList(l => ({ state: l.rows.length ? "ready" : "error", rows: l.rows })); return null; }
  }, []);

  const open = useCallback(async (detail?: { projectId?: string; view?: "new" | "all" | "records" }) => {
    const d = dialog.current; if (!d) return;
    if (!d.open) d.showModal();
    setView(detail?.view === "records" ? "records" : "list");
    setShow("open"); say(null);
    void loadAll();
    const items = projects.state === "ready" ? projects.items : await loadProjects();
    const preferred = detail?.projectId ?? projectFromUrl();
    const usable = items.filter(p => !p.archivedAt);
    setProjectId(cur => (preferred && usable.some(p => p.id === preferred) ? preferred : cur && usable.some(p => p.id === cur) ? cur : usable[0]?.id ?? ""));
    // "New task" entry points focus the add field; on phones that also opens the keyboard, which is what they asked for.
    if (detail?.view !== "records" && detail?.view !== "all") requestAnimationFrame(() => titleRef.current?.focus());
  }, [projects, loadProjects, loadAll]);

  const latestOpen = useRef(open);
  useEffect(() => { latestOpen.current = open; }, [open]);
  useEffect(() => {
    const onOpen = (e: Event) => void latestOpen.current((e as CustomEvent).detail);
    const fromHash = () => { if (window.location.hash === "#tasks") void latestOpen.current(); else if (["#tasks-records", "#tasks-notes", "#capture", "#memo-h", "#records"].includes(window.location.hash)) void latestOpen.current({ view: "records" }); };
    window.addEventListener(OPEN_TASKS, onOpen); window.addEventListener("hashchange", fromHash); fromHash();
    return () => { window.removeEventListener(OPEN_TASKS, onOpen); window.removeEventListener("hashchange", fromHash); };
  }, []);

  const reallyClose = () => {
    setConfirmClose(false); dialog.current?.close();
    if (["#tasks", "#tasks-records", "#tasks-notes", "#capture", "#memo-h", "#records"].includes(window.location.hash)) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  };
  const requestClose = () => (dirty && !saving ? setConfirmClose(true) : reallyClose());
  const discard = () => { setTitle(""); setNote(""); setWithNote(false); setClientId(newClientId()); reallyClose(); };

  const add = async () => {
    const project = active.find(p => p.id === projectId);
    const value = (titleRef.current?.value ?? title).trim();
    if (!project || !value || saving) { titleRef.current?.focus(); return; }
    setSaving(true); say(null);
    try {
      const body = { clientId, projectId: project.id, title: value, ...(note.trim() ? { note: note.trim() } : {}), makeNext: false };
      const created = await json<{ item: Step }>("/api/tasks", { method: "POST", body: JSON.stringify(body) });
      // Read back before saying it is saved.
      const rows = await loadAll(true);
      if (!rows?.some(r => r.id === created.item?.id)) throw new Error("storage_unavailable");
      setTitle(""); setNote(""); setWithNote(false); setClientId(newClientId()); setShow("open");
      say({ text: `Added to ${project.title}` });
      window.dispatchEvent(new Event("yongju-private-refresh"));
      requestAnimationFrame(() => titleRef.current?.focus());
    } catch (e) { say({ text: errText(e instanceof Error ? e.message : "storage_unavailable"), error: true }); }
    finally { setSaving(false); }
  };

  const setStatus = async (row: Row, status: "done" | "todo", fromUndo = false) => {
    if (busy.has(row.id)) return;
    setBusy(s => new Set(s).add(row.id));
    setList(l => ({ ...l, rows: l.rows.map(r => r.id === row.id ? { ...r, status } : r) }));
    try {
      const res = await json<{ item?: Step }>(`/api/projects/${encodeURIComponent(row.projectId)}/steps/${encodeURIComponent(row.id)}`, { method: "PATCH", body: JSON.stringify({ expectedUpdatedAt: row.version, status }) });
      const after = { ...row, ...(res.item ?? {}), status, projectTitle: row.projectTitle } as Row;
      setList(l => ({ ...l, rows: l.rows.map(r => r.id === row.id ? after : r) }));
      if (!fromUndo) say({ text: status === "done" ? `Done: ${row.title}` : `Back to open: ${row.title}`, undo: () => void setStatus(after, status === "done" ? "todo" : "done", true) });
      else say(null);
      window.dispatchEvent(new Event("yongju-private-refresh"));
    } catch (e) {
      setList(l => ({ ...l, rows: l.rows.map(r => r.id === row.id ? row : r) }));
      const code = e instanceof Error ? e.message : "storage_unavailable";
      say({ text: errText(code), error: true });
      if (code === "version_conflict") void loadAll(true);
    } finally { setBusy(s => { const n = new Set(s); n.delete(row.id); return n; }); }
  };

  const openCount = list.rows.filter(r => r.status !== "done").length, doneCount = list.rows.length - openCount;
  const groups = useMemo(() => {
    const out = new Map<string, { id: string; title: string; rows: Row[] }>();
    for (const r of list.rows) {
      if ((show === "done") !== (r.status === "done")) continue;
      const g = out.get(r.projectId) ?? { id: r.projectId, title: r.projectTitle, rows: [] };
      g.rows.push(r); out.set(r.projectId, g);
    }
    for (const g of out.values()) g.rows.sort((a, b) => (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999"));
    return [...out.values()];
  }, [list.rows, show]);

  return <>
    <dialog ref={dialog} className="v2-capture v2-tasks" aria-labelledby="tasks-title" onCancel={e => { e.preventDefault(); requestClose(); }}>
      <header className="v2-tasks-head">
        <div className="v2-tasks-titlebar">
          {view === "records" && <button type="button" className="v2-icon-btn" aria-label="Back to tasks" onClick={() => setView("list")}><ArrowLeft size={20} aria-hidden="true" /></button>}
          <div className="v2-tasks-titles">
            <h2 id="tasks-title" className="v2-h2">{view === "records" ? "Preserved records" : "Tasks"}</h2>
            <p className="v2-meta">{view === "records" ? "Earlier notes, read-only. Link one to a project." : "To-dos across your projects"}</p>
          </div>
          <button type="button" className="v2-icon-btn v2-tasks-close" aria-label="Close tasks" onClick={requestClose}><X size={20} aria-hidden="true" /></button>
        </div>

        {view === "list" && <>
          <form className="v2-tasks-add" onSubmit={e => { e.preventDefault(); void add(); }} aria-busy={saving || undefined}>
            <div className="v2-tasks-add-row">
              <label className="v2-sr-only" htmlFor="tasks-new-title">New task</label>
              <input id="tasks-new-title" ref={titleRef} className="v2-tasks-add-input" value={title} maxLength={160} placeholder="Add a task…" enterKeyHint="done" autoComplete="off"
                readOnly={saving} onChange={e => setTitle(e.target.value)} onCompositionEnd={e => setTitle(e.currentTarget.value)} />
              <button type="submit" className="v2-tasks-add-btn" aria-label="Add task" disabled={!active.some(p => p.id === projectId)} onPointerDown={e => e.preventDefault()}>
                {saving ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}</button>
            </div>
            <div className="v2-tasks-add-meta">
              <label className="v2-tasks-project"><span className="v2-sr-only">Project</span>
                <select value={projectId} disabled={saving || projects.state !== "ready" || active.length === 0} onChange={e => setProjectId(e.target.value)}>
                  {projects.state !== "ready" && <option value="">Loading projects…</option>}
                  {active.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select><ChevronRight size={14} aria-hidden="true" />
              </label>
              {!withNote && <button type="button" className="v2-link-btn v2-tasks-note-toggle" onClick={() => setWithNote(true)}>+ Details</button>}
            </div>
            {withNote && <textarea className="v2-control v2-tasks-note-field" value={note} maxLength={1500} rows={3} placeholder="Details (optional)" readOnly={saving} onChange={e => setNote(e.target.value)} />}
            {projects.state === "error" && <p role="alert" className="v2-meta v2-tasks-error">Couldn’t load your projects. <button type="button" className="v2-link-btn" onClick={() => void loadProjects()}>Try again</button></p>}
            {projects.state === "ready" && active.length === 0 && <p className="v2-meta">No project yet. <Link href="/projects?new=1" onClick={reallyClose}>Create a project</Link> first; every task belongs to one.</p>}
          </form>
          <div className="v2-seg v2-tasks-seg" role="tablist" aria-label="Show">
            <button type="button" role="tab" className="v2-seg-btn" aria-selected={show === "open"} onClick={() => setShow("open")}>Open<span className="v2-num v2-tasks-count">{list.state === "ready" ? openCount : ""}</span></button>
            <button type="button" role="tab" className="v2-seg-btn" aria-selected={show === "done"} onClick={() => setShow("done")}>Done<span className="v2-num v2-tasks-count">{list.state === "ready" ? doneCount : ""}</span></button>
          </div>
        </>}
      </header>

      <div className="v2-tasks-body">
        {view === "records" && <PreservedRecords projects={active} onNavigate={reallyClose} />}
        {view === "list" && <>
          {list.state === "loading" && <div className="v2-tasks-skel" aria-busy="true"><span className="v2-sr-only" role="status">Loading tasks…</span><i /><i /><i /></div>}
          {list.state === "error" && <p role="alert" className="v2-meta">Couldn’t load your tasks. <button type="button" className="v2-link-btn" onClick={() => void loadAll()}>Try again</button></p>}
          {list.state === "ready" && groups.length === 0 && <div className="v2-tasks-empty">
            <span className="v2-tasks-empty-ico" aria-hidden="true"><Check size={20} /></span>
            <p>{show === "open" ? "Nothing open. Add a task above." : "No finished tasks yet."}</p>
          </div>}
          {groups.map(g => <section key={g.id} className="v2-tasks-group" aria-labelledby={`tg-${g.id}`}>
            <div className="v2-tasks-group-head">
              <h3 id={`tg-${g.id}`}>{g.title}<span className="v2-num">{g.rows.length}</span></h3>
              <Link href={`/projects?id=${encodeURIComponent(g.id)}&pt=todo`} className="v2-tasks-group-link" onClick={reallyClose} aria-label={`Open project ${g.title}`}>Project<ChevronRight size={14} aria-hidden="true" /></Link>
            </div>
            <ul className="v2-tasks-list">{g.rows.map(r => <li key={r.id} className="v2-tasks-row" data-done={r.status === "done" || undefined}>
              <button type="button" className="v2-tasks-check" aria-pressed={r.status === "done"} aria-busy={busy.has(r.id) || undefined}
                aria-label={r.status === "done" ? `Reopen: ${r.title}` : `Mark done: ${r.title}`} onClick={() => void setStatus(r, r.status === "done" ? "todo" : "done")}>
                <span aria-hidden="true">{r.status === "done" && <Check size={13} strokeWidth={3} />}</span>
              </button>
              <span className="v2-tasks-row-main">
                <span className="v2-tasks-row-title">{r.title}</span>
                {(r.note || r.dueOn || STATUS[r.status]) && <span className="v2-tasks-row-meta">
                  {STATUS[r.status] && <StatusBadge tone={STATUS[r.status][0]}>{STATUS[r.status][1]}</StatusBadge>}
                  {r.dueOn && <span className="v2-num">Due {dueLabel(r.dueOn)}</span>}
                  {r.note && <span className="v2-tasks-row-note">{r.note}</span>}
                </span>}
              </span>
            </li>)}</ul>
          </section>)}
          <button type="button" className="v2-link-btn v2-tasks-records-link" onClick={() => setView("records")}>Preserved records<ChevronRight size={14} aria-hidden="true" /></button>
        </>}
      </div>

      <div className="v2-tasks-toast" role="status" aria-live="polite" data-show={message ? "" : undefined} data-error={message?.error || undefined}>
        {message && <><span>{message.text}</span>{message.undo && <button type="button" onClick={() => { const u = message.undo; say(null); u?.(); }}><RotateCcw size={14} aria-hidden="true" />Undo</button>}
          {message.error && <button type="button" aria-label="Dismiss" onClick={() => say(null)}><X size={14} aria-hidden="true" /></button>}</>}
      </div>
    </dialog>
    <ConfirmDialog open={confirmClose} title="Discard this task?" confirmLabel="Discard" cancelLabel="Keep editing" tone="danger" onCancel={() => setConfirmClose(false)} onConfirm={discard}>
      The task you typed hasn’t been added.
    </ConfirmDialog>
  </>;
}
