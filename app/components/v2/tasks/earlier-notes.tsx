"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Archive, CalendarDays, ListTodo } from "lucide-react";

export type EarlierNote = { id: string; occurredAt: string; title: string; body: string; projectId?: string | null; goalId?: string | null };
type Project = { id: string; title: string; archivedAt?: string | null };

async function readNotes(): Promise<EarlierNote[]> {
  const r = await fetch("/api/life?view=life", { cache: "no-store", credentials: "same-origin" });
  if (!r.ok) throw new Error(r.status === 401 ? "unauthenticated" : "storage_unavailable");
  const body = await r.json() as { life?: { journal?: EarlierNote[] } };
  return body.life?.journal ?? [];
}

/**
 * Earlier notes (UX-12). The standalone My Note screens are gone; notes written before keep living here, inside Tasks, as a
 * secondary view (no menu of its own). Nothing is deleted or converted automatically. Each note can be linked to a project
 * (PATCH /api/life/journal/:id with every existing field kept) or turned into a task (POST /api/tasks with sourceNoteId;
 * the note stays as it is). Archived notes stay at /archive.
 */
export default function EarlierNotes({ projects, onBack, onMakeTask }: { projects: Project[]; onBack: () => void; onMakeTask: (note: EarlierNote) => void }) {
  const [read, setRead] = useState<{ state: "loading" | "ready" | "error"; items: EarlierNote[] }>({ state: "loading", items: [] });
  const [attempt, setAttempt] = useState(0);
  const load = useCallback(() => { setRead(r => ({ ...r, state: "loading" })); setAttempt(n => n + 1); }, []);
  useEffect(() => {
    let alive = true;
    readNotes().then(items => { if (alive) setRead({ state: "ready", items }); }, () => { if (alive) setRead({ state: "error", items: [] }); });
    return () => { alive = false; };
  }, [attempt]);
  const usable = projects.filter(p => !p.archivedAt);
  const titleOf = (id?: string | null) => projects.find(p => p.id === id)?.title ?? null;
  const sorted = [...read.items].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  return <section className="v2-tasks-notes" aria-labelledby="tasks-notes-h">
    <button type="button" className="v2-back v2-link-btn" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" />Tasks</button>
    <div className="v2-home-sec-head"><h3 id="tasks-notes-h" className="v2-section-label">Earlier notes</h3>{read.state === "ready" && <span className="v2-meta v2-num">{read.items.length}</span>}</div>
    <p className="v2-meta" style={{ margin: 0 }}>Notes written before Tasks. They’re kept as they are. Link one to a project, or turn it into a task.</p>
    {read.state === "loading" && <p role="status" className="v2-meta">Loading notes…</p>}
    {read.state === "error" && <p role="alert" className="v2-meta">Couldn’t load your notes. They’re safe. <button type="button" className="v2-link-btn" onClick={load}>Try again</button></p>}
    {read.state === "ready" && sorted.length === 0 && <p className="v2-empty" style={{ margin: 0 }}>No earlier notes.</p>}
    {sorted.length > 0 && <ul className="v2-list">{sorted.map(n => <NoteRow key={n.id} note={n} projects={usable} projectTitle={titleOf(n.projectId)} onLinked={load} onMakeTask={() => onMakeTask(n)} />)}</ul>}
    <Link href="/archive" className="v2-text-link"><Archive size={15} aria-hidden="true" />Archived notes</Link>
  </section>;
}

function NoteRow({ note, projects, projectTitle, onLinked, onMakeTask }: { note: EarlierNote; projects: Project[]; projectTitle: string | null; onLinked: () => void; onMakeTask: () => void }) {
  const [linking, setLinking] = useState(false);
  const [target, setTarget] = useState(note.projectId ?? "");
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const save = async () => {
    setBusy(true); setError(null);
    try {
      // Every existing field is sent back unchanged; only the project link changes.
      const r = await fetch(`/api/life/journal/${encodeURIComponent(note.id)}`, { method: "PATCH", credentials: "same-origin", headers: { "content-type": "application/json" },
        body: JSON.stringify({ occurredAt: note.occurredAt, title: note.title, body: note.body, goalId: note.goalId ?? "", projectId: target }) });
      if (!r.ok) {
        const b = await r.json().catch(() => ({})) as { error?: string };
        // A note that belongs to a goal can only be linked to a project under that same goal (server rule, 422).
        throw new Error(r.status === 422 && note.goalId ? "That project isn’t under this note’s goal, so the note can’t be linked to it. Nothing changed." : b.error ?? "Couldn’t link the note. Nothing changed.");
      }
      setLinking(false); onLinked();
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn’t link the note. Nothing changed."); }
    finally { setBusy(false); }
  };
  return <li className="v2-row v2-tasks-note">
    <span className="v2-row-main">
      <span className="v2-row-title">{note.title}</span>
      {note.body && <span className="v2-meta v2-clamp-2">{note.body}</span>}
      <span className="v2-meta v2-num"><CalendarDays size={12} aria-hidden="true" /> {note.occurredAt} · {note.projectId ? <Link href={`/projects?id=${encodeURIComponent(note.projectId)}&pt=records`}>{projectTitle ?? "Linked project"}</Link> : "Project not assigned"}</span>
      {linking && <span className="v2-tasks-note-link">
        <label className="v2-field"><span>Project</span><select value={target} disabled={busy} onChange={e => setTarget(e.target.value)}><option value="">Project not assigned</option>{projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
        <span className="v2-quick-row"><button type="button" className="v2-btn v2-btn-primary" disabled={busy || target === (note.projectId ?? "")} onClick={() => void save()}>{busy ? "Saving…" : "Save link"}</button><button type="button" className="v2-btn" disabled={busy} onClick={() => { setLinking(false); setTarget(note.projectId ?? ""); setError(null); }}>Cancel</button></span>
      </span>}
      {error && <span role="alert" className="v2-meta" style={{ color: "var(--v2-danger)" }}>{error}</span>}
    </span>
    {!linking && <span className="v2-quick-row v2-tasks-note-actions">
      <button type="button" className="v2-btn" onClick={() => setLinking(true)}>{note.projectId ? "Change project" : "Link to project"}</button>
      <button type="button" className="v2-btn v2-btn-soft" onClick={onMakeTask}><ListTodo size={16} aria-hidden="true" />Make a task</button>
    </span>}
  </li>;
}
