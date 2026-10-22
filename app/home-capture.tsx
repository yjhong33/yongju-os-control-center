"use client";

import { useEffect, useRef } from "react";
import { ListTodo, X } from "lucide-react";
import { openTasks } from "./components/v2/tasks/task-composer";
import NotesPanel from "./components/notes-panel";
import { useHydrated } from "./components/v2/use-hydrated";

type Note = { id: string; title: string; body: string; occurredAt: string };

/**
 * Home header entry. UX-11: the top button is now **Tasks** (opens Tasks to write a task for a project). The notes dialog
 * is kept: `/#capture` still opens it, and Notes are also in ⋯ › Notes and Settings › More.
 */
export default function HomeCapture({ notes, today, available }: { notes: Note[]; today: string; available: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const ready = useHydrated();
  useEffect(() => {
    const openFromHash = () => { if (window.location.hash === "#capture" && !dialog.current?.open) dialog.current?.showModal(); };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, []);
  const close = () => {
    dialog.current?.close();
    if (window.location.hash === "#capture") window.history.replaceState(null, "", window.location.pathname + window.location.search);
  };
  return <>
    <button type="button" disabled={!ready} className="v2-btn v2-btn-soft v2-capture-btn" aria-label="New task" onClick={() => openTasks()}><ListTodo size={16} aria-hidden="true" />Tasks</button>
    <dialog ref={dialog} className="v2-capture" aria-labelledby="capture-title" onCancel={close}>
      <div className="v2-capture-head"><h2 id="capture-title" className="v2-h2">Notes</h2><button type="button" className="v2-icon-btn" aria-label="Close notes" onClick={close}><X size={20} aria-hidden="true" /></button></div>
      <p className="v2-meta" style={{ margin: 0 }}>Write today’s note, or edit and archive earlier ones. Archived notes can be restored from the Archive.</p>
      {available ? <NotesPanel notes={notes} today={today} /> : <p role="alert" className="v2-alert v2-alert-danger" style={{ margin: 0 }}>Couldn’t load your notes. They are safe; refresh to try again.</p>}
      <a href="/settings#memo-h" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontSize: 14 }}>All notes</a>
    </dialog>
  </>;
}
