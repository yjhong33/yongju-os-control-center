"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Check, ExternalLink, Mail, Pencil, Plus, RotateCcw, X } from "lucide-react";
import { StatusBadge } from "../ui";
import { refreshProjects } from "./project-store";
import DateChip from "../date-chip";

type Step = { id: string; title: string; note: string | null; status: string; dueOn: string | null; evidence: { kind: string; ref: string | null; note: string | null } | null; archivedAt: string | null; doneAt: string | null; version: string };
export type TodoCandidate = { key: string; title: string; due: string | null; basis: string; url: string; certainty: string };
type Undo = { text: string; run: () => Promise<void> };
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
const isMail = (s: Step) => s.evidence?.kind === "url" && /^https:\/\/mail\.google\.com\//.test(s.evidence.ref ?? "");
const ERR: Record<string, string> = {
  version_conflict: "It changed elsewhere first. The latest list was reloaded and what you typed is kept.",
  project_archived: "Tasks can’t change in an archived project.",
  unauthenticated: "Your sign-in expired. Use “Sign in again” at the top; what you typed is kept, then save again.",
};
const errText = (code: string) => ERR[code] ?? "Couldn’t save. What you typed is kept; please try again.";

async function call(url: string, method: string, body?: unknown) {
  const r = await fetch(url, { method, cache: "no-store", credentials: "same-origin", headers: body === undefined ? undefined : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const payload = await r.json().catch(() => ({})) as { code?: string; item?: Step; items?: Step[] };
  if (!r.ok) throw new Error(r.status === 401 ? "unauthenticated" : payload.code ?? "request_failed");
  return payload;
}

/**
 * 할 일 (UX-04): the project's steps (existing /api/projects/:id/steps) as a to-do list. Completing a to-do never
 * completes the project. Mail/plan requests are only candidates until the user registers one; the registered to-do keeps
 * the original mail link as its evidence. Every change has undo; failures keep what was typed.
 */
export default function TodoPanel({ projectId, candidates = [], refreshKey = 0 }: { projectId: string; candidates?: TodoCandidate[]; refreshKey?: number }) {
  const endpoint = `/api/projects/${encodeURIComponent(projectId)}/steps`;
  const [items, setItems] = useState<Step[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [editing, setEditing] = useState<Record<string, { title: string; dueOn: string }>>({});
  const [draft, setDraft] = useState({ title: "", dueOn: "", clientId: "" });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const load = useCallback(() => call(endpoint, "GET").then(b => { setItems(b.items ?? []); setLoadError(false); return b.items ?? []; }, () => { setLoadError(true); return null; }), [endpoint]);
  // refreshKey: the tab was opened again (UX-09 keeps tabs mounted), so re-read without losing what is typed.
  useEffect(() => { void load(); }, [load, refreshKey]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const offerUndo = (u: Undo) => { setUndo(u); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setUndo(null), 6000); };
  const patch = async (step: Step, changes: Record<string, unknown>, done: { text: string; undo?: Record<string, unknown> }) => {
    setBusy(step.id); setNote(null);
    try {
      const res = await call(`${endpoint}/${encodeURIComponent(step.id)}`, "PATCH", { expectedUpdatedAt: step.version, ...changes });
      await load(); setNote({ text: done.text });
      if (done.undo && res.item) { const after = res.item; offerUndo({ text: done.text, run: async () => { await call(`${endpoint}/${encodeURIComponent(after.id)}`, "PATCH", { expectedUpdatedAt: after.version, ...done.undo }); await load(); setNote({ text: "Undone." }); } }); }
      return true;
    } catch (e) { const code = e instanceof Error ? e.message : "request_failed"; setNote({ text: errText(code), error: true }); if (code === "version_conflict") await load(); return false; }
    finally { setBusy(null); void refreshProjects(); }
  };

  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.title.trim()) return;
    const clientId = draft.clientId || crypto.randomUUID();
    setDraft(d => ({ ...d, clientId })); setBusy("new"); setNote(null);
    try {
      await call(endpoint, "POST", { clientId, title: draft.title.trim(), ...(draft.dueOn ? { dueOn: draft.dueOn } : {}), makeNext: !(items ?? []).some(s => !s.archivedAt && s.status !== "done") });
      setDraft({ title: "", dueOn: "", clientId: "" }); await load(); void refreshProjects(); setNote({ text: "Task added." });
    } catch (e) { setNote({ text: errText(e instanceof Error ? e.message : ""), error: true }); }
    finally { setBusy(null); }
  };

  const register = async (c: TodoCandidate) => {
    setBusy(c.key); setNote(null);
    try {
      const created = await call(endpoint, "POST", { clientId: `candidate:${projectId}:${c.key}`, title: c.title, note: `Basis: ${c.basis}`, ...(c.due ? { dueOn: c.due } : {}), makeNext: false });
      if (created.item) await call(`${endpoint}/${encodeURIComponent(created.item.id)}`, "PATCH", { expectedUpdatedAt: created.item.version, evidence: { kind: "url", ref: c.url, note: "Request original" } });
      await load(); setNote({ text: `Added “${c.title}” as a task. You can cancel it if it’s not needed.` });
    } catch (e) { setNote({ text: errText(e instanceof Error ? e.message : ""), error: true }); await load(); }
    finally { setBusy(null); }
  };

  if (loadError && !items) return <div className="v2-alert v2-alert-danger" role="alert">Couldn’t load tasks. Saved tasks are safe. <button type="button" className="v2-link-btn" onClick={() => void load()}>Try again</button></div>;
  if (!items) return <p role="status" className="v2-meta">Loading tasks…</p>;
  const open = items.filter(s => !s.archivedAt && s.status !== "done").sort((a, b) => (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999"));
  const done = items.filter(s => !s.archivedAt && s.status === "done");
  const registered = (c: TodoCandidate) => items.some(s => s.title === c.title && s.evidence?.ref === c.url);
  const pending = candidates.filter(c => !registered(c));
  const t = today();

  return <div className="v2-todo">
    {open.length === 0 ? <p className="v2-empty">No open tasks.</p> : <ul className="v2-todo-list">{open.map(s => {
      const e = editing[s.id];
      const overdue = s.dueOn && s.dueOn < t;
      return <li key={s.id} className="v2-todo-item" aria-busy={busy === s.id || undefined}>
        <button type="button" className="v2-todo-check" aria-label={`Done: ${s.title}`} disabled={busy !== null} onClick={() => void patch(s, { status: "done" }, { text: `Completed “${s.title}”.`, undo: { status: "todo" } })}><Check size={16} aria-hidden="true" /></button>
        {e ? <form className="v2-todo-edit" onSubmit={ev => { ev.preventDefault(); void patch(s, { title: e.title.trim(), dueOn: e.dueOn || null }, { text: "Updated." }).then(ok => { if (ok) setEditing(cur => { const n = { ...cur }; delete n[s.id]; return n; }); }); }}>
            <span className="v2-todo-line">
              <label className="v2-todo-field"><span className="v2-sr-only">Task</span><input className="v2-control" value={e.title} required maxLength={160} onChange={ev => setEditing(cur => ({ ...cur, [s.id]: { ...e, title: ev.target.value } }))} /></label>
              <DateChip label="Due date" value={e.dueOn} onChange={dueOn => setEditing(cur => ({ ...cur, [s.id]: { ...e, dueOn } }))} />
            </span>
            <span className="v2-quick-row"><button type="submit" className="v2-btn v2-btn-primary" disabled={busy !== null}>Save</button><button type="button" className="v2-btn" onClick={() => setEditing(cur => { const n = { ...cur }; delete n[s.id]; return n; })}>Close</button></span>
          </form>
          : <div className="v2-todo-main">
            <span className="v2-row-title">{s.title}</span>
            <span className="v2-todo-meta">
              {s.dueOn && <StatusBadge tone={overdue ? "danger" : s.dueOn === t ? "deadline" : "neutral"}>{overdue ? "Overdue " : s.dueOn === t ? "Today " : ""}{md(s.dueOn)}</StatusBadge>}
              {isMail(s) && <a href={s.evidence!.ref!} target="_blank" rel="noopener noreferrer" className="v2-todo-src"><Mail size={13} aria-hidden="true" />Mail original</a>}
              {s.status === "waiting" || s.status === "blocked" ? <StatusBadge tone="waiting">{s.status === "waiting" ? "Waiting" : "Blocked"}</StatusBadge> : null}
            </span>
            {s.note && <span className="v2-meta v2-clamp-2">{s.note}</span>}
          </div>}
        {!e && <span className="v2-todo-actions">
          <button type="button" className="v2-icon-btn" aria-label={`Edit: ${s.title}`} onClick={() => setEditing(cur => ({ ...cur, [s.id]: { title: s.title, dueOn: s.dueOn ?? "" } }))}><Pencil size={16} aria-hidden="true" /></button>
          <button type="button" className="v2-icon-btn" aria-label={`Cancel: ${s.title}`} disabled={busy !== null} onClick={() => void patch(s, { archived: true }, { text: `Cancelled “${s.title}”. It is kept in the record.`, undo: { archived: false } })}><X size={16} aria-hidden="true" /></button>
        </span>}
      </li>;
    })}</ul>}

    <form className="v2-todo-add" onSubmit={add}>
      <label className="v2-todo-field"><span className="v2-sr-only">New task</span><input className="v2-control" value={draft.title} maxLength={160} placeholder="New task" onChange={e => setDraft(d => ({ ...d, title: e.target.value }))} /></label>
      <DateChip label="Due date" value={draft.dueOn} onChange={dueOn => setDraft(d => ({ ...d, dueOn }))} />
      <button type="submit" className="v2-btn v2-btn-primary v2-todo-add-btn" disabled={busy !== null || !draft.title.trim()}><Plus size={16} aria-hidden="true" />{busy === "new" ? "Saving…" : "Add"}</button>
    </form>

    {(note || undo) && <p className="v2-meta v2-todo-note" aria-live="polite" style={{ color: note?.error ? "var(--v2-danger)" : undefined }}>{note?.text}{undo && <> <button type="button" className="v2-link-btn" onClick={() => { const u = undo; setUndo(null); setBusy("undo"); u.run().catch(() => setNote({ text: "Couldn’t undo. Please check the list.", error: true })).finally(() => setBusy(null)); }}><RotateCcw size={13} aria-hidden="true" />Undo</button></>}</p>}

    {pending.length > 0 && <div className="v2-todo-candidates">
      <p className="v2-section-label">Requests found in mail and plans <span className="v2-meta">Candidates · not tasks until added</span></p>
      <ul className="v2-list">{pending.map(c => <li key={c.key} className="v2-row v2-todo-candidate">
        <span className="v2-row-main">
          <span className="v2-row-title">{c.title}</span>
          <span className="v2-meta">{c.due ? `Expected ${md(c.due)} · ` : ""}{c.basis}</span>
          <a href={c.url} target="_blank" rel="noopener noreferrer" className="v2-todo-src"><ExternalLink size={13} aria-hidden="true" />Original</a>
        </span>
        <button type="button" className="v2-btn" disabled={busy !== null} onClick={() => void register(c)}>{busy === c.key ? "Adding…" : "Add as task"}</button>
      </li>)}</ul>
    </div>}

    {done.length > 0 && <details className="v2-details"><summary>Done · {done.length}</summary><ul className="v2-list">{done.map(s => <li key={s.id} className="v2-row"><span className="v2-row-main"><span className="v2-row-title v2-todo-done">{s.title}</span>{s.doneAt && <span className="v2-meta v2-num">Done {md(s.doneAt.slice(0, 10))}</span>}</span><button type="button" className="v2-btn v2-btn-ghost" disabled={busy !== null} onClick={() => void patch(s, { status: "todo" }, { text: `"${s.title}"” was reopened.` })}>Reopen</button></li>)}</ul></details>}
    <p className="v2-meta" style={{ margin: 0 }}>Finishing every task doesn’t complete the project.</p>
  </div>;
}
