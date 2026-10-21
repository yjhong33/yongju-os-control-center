"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { CalendarDays, LoaderCircle, Pencil, Plus, X } from "lucide-react";
import Link from "next/link";
import { ArchiveNoteButton, useNoteArchive } from "./note-archive-actions";
import { useHydrated } from "@/app/components/v2/use-hydrated";

type Note = { id: string; occurredAt: string; title: string; body: string };

export default function NotesPanel({ notes, today }: { notes: Note[]; today: string }) {
  const router = useRouter();
  const ready = useHydrated();
  const archiveState = useNoteArchive();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch("/api/life", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...values, type: "journal" }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) { setMessage(result.error ?? "Couldn’t save."); return; }
      form.reset();
      router.refresh(); window.dispatchEvent(new Event("yongju-private-refresh"));
    } catch {
      setMessage("Check the connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <form onSubmit={create} className="v2-form">
        <label className="v2-label">Title<input name="title" required maxLength={160} placeholder="Title for today" className="v2-control" /></label>
        <label className="v2-label">Note<textarea name="body" required maxLength={5000} rows={3} placeholder="What did you do? Write freely." className="v2-control" /></label>
        <input type="hidden" name="occurredAt" value={today} />
        <div className="v2-form-actions">
          <button type="submit" disabled={!ready || pending} className="v2-btn v2-btn-primary">{pending ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}Save for today</button>
          {message && <p role="status" aria-live="polite" className="v2-status v2-status-error">{message}</p>}
        </div>
      </form>

      {archiveState.feedback}
      <Link href="/archive" className="v2-notes-archive" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontSize: 14 }}>Note archive</Link>
      <div style={{ marginTop: 8 }}>
        {notes.length === 0 && <p className="v2-empty">No notes yet.</p>}
        {notes.map((note) => <NoteRow key={note.id} note={note} archiveState={archiveState} />)}
      </div>
    </div>
  );
}

function NoteRow({ note, archiveState }: { note: Note; archiveState: ReturnType<typeof useNoteArchive> }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState<"save" | null>(null);
  const [message, setMessage] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("save");
    setMessage("");
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const response = await fetch(`/api/life/journal/${encodeURIComponent(note.id)}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(values) });
      const result = await response.json() as { error?: string };
      if (!response.ok) { setMessage(result.error ?? "Couldn’t update."); return; }
      setEditing(false);
      router.refresh(); window.dispatchEvent(new Event("yongju-private-refresh"));
    } catch {
      setMessage("Check the connection and try again.");
    } finally {
      setPending(null);
    }
  }

  if (editing) {
    return (
      <form onSubmit={save} className="v2-form v2-row" style={{ alignItems: "stretch", flexDirection: "column", gap: 8 }}>
        <label className="v2-label">Date<input name="occurredAt" type="date" defaultValue={note.occurredAt} required className="v2-control" /></label>
        <label className="v2-label">Title<input name="title" defaultValue={note.title} required maxLength={160} className="v2-control" /></label>
        <label className="v2-label">Note<textarea name="body" defaultValue={note.body} required maxLength={5000} rows={3} className="v2-control" /></label>
        <div className="v2-form-actions">
          <button type="submit" disabled={pending !== null} className="v2-btn v2-btn-primary">{pending === "save" && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}Save</button>
          <button type="button" className="v2-btn" onClick={() => setEditing(false)} disabled={pending !== null}><X size={16} aria-hidden="true" />Cancel</button>
          {message && <p role="status" className="v2-status v2-status-error">{message}</p>}
        </div>
      </form>
    );
  }

  return (
    <div className="v2-row" style={{ alignItems: "flex-start" }}>
      <div className="v2-row-main">
        <time className="v2-meta v2-num" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><CalendarDays size={12} aria-hidden="true" />{note.occurredAt}</time>
        <p className="v2-text" style={{ fontWeight: 500 }}>{note.title}</p>
        <p className="v2-body" style={{ marginTop: 2 }}>{note.body}</p>
        {message && <p role="status" className="v2-status v2-status-error">{message}</p>}
      </div>
      <div style={{ display: "flex", flexShrink: 0, gap: 4 }}>
        <button type="button" className="v2-icon-btn" onClick={() => setEditing(true)} disabled={pending !== null || archiveState.pendingId !== null} aria-label={`${note.title} Edit note`}><Pencil size={16} aria-hidden="true" /></button>
        <ArchiveNoteButton id={note.id} title={note.title} {...archiveState} />
      </div>
    </div>
  );
}
