"use client";
import { useRef } from "react";
import { FlaskConical, ListTodo, LogOut, MoreHorizontal } from "lucide-react";
import { openTasks } from "./tasks/task-composer";
import PopoverMenu from "./popover-menu";

/** Mobile header ⋯ (UX-10): secondary destinations and Sign out in a popover. Sign out still posts the existing form.
 * UX-11: New task (opens Tasks; on a project page that project is preselected). UX-12: no separate Notes or Note archive
 * entries — earlier notes are inside Tasks (All tasks › Earlier notes). */
export default function HeaderMenu() {
  const form = useRef<HTMLFormElement>(null);
  return <>
    <PopoverMenu label="More" triggerClassName="v2-icon-link v2-icon-plain" items={[
      { key: "task", label: "New task", icon: ListTodo, onSelect: () => openTasks() },
      { key: "test", label: "Test data", icon: FlaskConical, href: "/test-data", separatorBefore: true },
      { key: "out", label: "Sign out", icon: LogOut, separatorBefore: true, onSelect: () => form.current?.requestSubmit() },
    ]}><MoreHorizontal size={20} aria-hidden="true" /></PopoverMenu>
    <form ref={form} action="/auth/logout" method="post" hidden />
  </>;
}
