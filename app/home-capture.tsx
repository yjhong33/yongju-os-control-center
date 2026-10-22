"use client";

import { ListTodo } from "lucide-react";
import { openTasks } from "./components/v2/tasks/task-composer";
import { useHydrated } from "./components/v2/use-hydrated";

/**
 * Home header entry: **Tasks** (UX-11). UX-12 removes the separate notes dialog and its quick note form; notes written
 * before are kept and open from Tasks › All tasks › Earlier notes (the old `/#capture` link lands there too).
 */
export default function HomeCapture() {
  const ready = useHydrated();
  return <button type="button" disabled={!ready} className="v2-btn v2-btn-soft v2-capture-btn" aria-label="New task" onClick={() => openTasks()}><ListTodo size={16} aria-hidden="true" />Tasks</button>;
}
