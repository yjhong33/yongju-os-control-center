"use client";
import { ListPlus } from "lucide-react";
import { openTasks } from "./task-composer";

/** HIG pass (2026-11-18): "New task" lives in the top bar as a round glass button, not a floating action button. */
export default function TopNewTask() {
  return <button type="button" className="v2-icon-link v2-top-new" aria-label="New task" onClick={() => openTasks()}><ListPlus size={20} aria-hidden="true" /></button>;
}
