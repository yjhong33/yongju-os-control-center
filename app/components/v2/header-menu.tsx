"use client";
import { useRouter } from "next/navigation";
import { CalendarPlus, Compass, FolderPlus, NotebookPen, Plus } from "lucide-react";
import PopoverMenu from "./popover-menu";
import { useT } from "./settings/preferences";

/**
 * Top bar "+" (2026-11-22, user: "make the top-right give something more useful"): one place to start an event
 * (Calendar's editor), a project, today's 30 Days reflection or this week's theme. The Task entry went with the Tasks
 * sheet (2026-11-23). New project moved here from the Projects header (2026-11-24), where its pill crowded this bar.
 */
export default function HeaderMenu() {
  const router = useRouter();
  const t = useT();
  const newProject = () => {
    const url = new URL(window.location.href);
    // Already on the Projects list: open its form in place; anywhere else: go there with the form open.
    if (url.pathname === "/projects" && !url.searchParams.has("id") && !url.searchParams.has("module") && !url.searchParams.has("view")) window.dispatchEvent(new Event("yj-new-project"));
    else router.push("/projects?new=1");
  };
  return <PopoverMenu label="Add" triggerClassName="v2-icon-link v2-icon-plain" items={[
    { key: "event", label: t("Event", "일정"), icon: CalendarPlus, href: "/calendar?new=event" },
    { key: "project", label: t("New project", "새 프로젝트"), icon: FolderPlus, onSelect: newProject },
    { key: "reflection", label: t("Daily reflection", "오늘의 회고"), icon: NotebookPen, href: "/projects/30days#reflection", separatorBefore: true },
    { key: "week", label: t("This week’s theme", "이번 주 테마"), icon: Compass, href: "/weekly?edit=1" },
  ]}><Plus size={21} aria-hidden="true" /></PopoverMenu>;
}
