"use client";

import { ListTodo } from "lucide-react";
import { openTasks } from "./components/v2/tasks/task-composer";
import { useHydrated } from "./components/v2/use-hydrated";

/**
 * Home header entry: **Tasks** (UX-11). UX-12 removes the separate notes dialog and its quick note form; notes written
 * before are kept and open from Tasks › All tasks › Earlier notes (the old `/#capture` link lands there too).
 */
export default function HomeCapture({ open = null }: { open?: number | null }) {
  const ready = useHydrated();
  // 2026-11-22: the button also says how many tasks are open (from Home's one task read), so it is worth a glance.
  return <button type="button" disabled={!ready} className="v2-btn v2-btn-soft v2-capture-btn" aria-label={open ? `Tasks, ${open} open` : "Tasks"} onClick={() => openTasks()}>
    <ListTodo size={16} aria-hidden="true" />Tasks{open ? <span className="v2-capture-count v2-num" aria-hidden="true">{open > 99 ? "99+" : open}</span> : null}
  </button>;
}
