"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import PreservedRecords from "./preserved-records";

type Project = { id: string; title: string; status: string; archivedAt?: string | null };

/**
 * The cross-project Tasks sheet was removed (2026-11-23, user: "remove the Task feature"); tasks live on Home's Next
 * Actions cards and each project's 할 일 tab. What stays is the read-only sheet of earlier notes (Preserved records),
 * which old links still open: /#tasks-notes, /#tasks-records, /#capture, /settings#records and #memo-h.
 * `openTasks({ view: "records" })` keeps its name so those callers don't change.
 */
export const OPEN_TASKS = "yongju-open-tasks";
export const openTasks = (detail?: { projectId?: string; view?: "new" | "all" | "records" }) => window.dispatchEvent(new CustomEvent(OPEN_TASKS, { detail }));
const RECORD_HASHES = ["#tasks-records", "#tasks-notes", "#capture", "#memo-h", "#records"];

export default function TaskComposer() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [shown, setShown] = useState(false);

  const open = useCallback(async () => {
    const d = dialog.current; if (!d) return;
    if (!d.open) d.showModal();
    setShown(true);
    try {
      const r = await fetch("/api/projects", { cache: "no-store", credentials: "same-origin" });
      const body = await r.json().catch(() => ({})) as { items?: Project[] };
      if (r.ok) setProjects((body.items ?? []).filter(p => !p.archivedAt));
    } catch { /* linking offers no projects until the next open */ }
  }, []);
  const close = () => {
    dialog.current?.close(); setShown(false);
    if (RECORD_HASHES.includes(window.location.hash) || window.location.hash === "#tasks") window.history.replaceState(null, "", window.location.pathname + window.location.search);
  };

  useEffect(() => {
    const onOpen = (e: Event) => { if ((e as CustomEvent<{ view?: string } | undefined>).detail?.view === "records") void open(); };
    const fromHash = () => { if (RECORD_HASHES.includes(window.location.hash)) void open(); };
    window.addEventListener(OPEN_TASKS, onOpen); window.addEventListener("hashchange", fromHash); fromHash();
    return () => { window.removeEventListener(OPEN_TASKS, onOpen); window.removeEventListener("hashchange", fromHash); };
  }, [open]);

  return <dialog ref={dialog} className="v2-capture v2-tasks" aria-labelledby="tasks-title" onCancel={e => { e.preventDefault(); close(); }}>
    <header className="v2-tasks-head">
      <div className="v2-tasks-titlebar">
        <div className="v2-tasks-titles"><h2 id="tasks-title" className="v2-h2">Preserved records</h2></div>
        <button type="button" className="v2-icon-btn v2-tasks-close" aria-label="Close" onClick={close}><X size={20} aria-hidden="true" /></button>
      </div>
    </header>
    <div className="v2-tasks-body">{shown && <PreservedRecords projects={projects} onNavigate={close} />}</div>
  </dialog>;
}
