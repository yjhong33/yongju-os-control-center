"use client";
import { CalendarPlus, Compass, ListTodo, NotebookPen, Plus } from "lucide-react";
import { openTasks } from "./tasks/task-composer";
import PopoverMenu from "./popover-menu";

/**
 * Top bar "+" (2026-11-22, user: "make the top-right give something more useful"): one place to start what you add most —
 * a task (Tasks sheet; on a project page that project is preselected), an event (Calendar's editor), today's 30 Days
 * reflection and this week's theme. Sign out and Test data moved to Settings (bottom row / Advanced).
 */
export default function HeaderMenu() {
  return <PopoverMenu label="Add" triggerClassName="v2-icon-link v2-icon-plain" items={[
    { key: "task", label: "Task", icon: ListTodo, onSelect: () => openTasks() },
    { key: "event", label: "Event", icon: CalendarPlus, href: "/calendar?new=event" },
    { key: "reflection", label: "Daily reflection", icon: NotebookPen, href: "/projects/30days#reflection", separatorBefore: true },
    { key: "week", label: "This week’s theme", icon: Compass, href: "/weekly" },
  ]}><Plus size={21} aria-hidden="true" /></PopoverMenu>;
}
