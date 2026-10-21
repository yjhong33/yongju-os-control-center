"use client";
import { ListTodo } from "lucide-react";
import { openTasks } from "./task-composer";

/** Desktop sidebar entry for Tasks (UX-11). On a project page the dialog preselects that project. */
export default function SidebarTaskButton() {
  return <button type="button" className="v2-nav v2-nav-button" onClick={() => openTasks()}><ListTodo size={20} aria-hidden="true" />New task</button>;
}
