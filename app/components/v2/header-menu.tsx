"use client";
import { CalendarPlus, Compass, NotebookPen, Plus } from "lucide-react";
import PopoverMenu from "./popover-menu";
import { IS_FRIENDS } from "@/lib/app-edition.mjs";

/**
 * Top bar "+" (2026-11-22, user: "make the top-right give something more useful"): one place to start an event
 * (Calendar's editor), today's 30 Days reflection or this week's theme. The Task entry went with the Tasks sheet
 * (2026-11-23). Sign out and Test data are in Settings (bottom row / Advanced).
 */
export default function HeaderMenu() {
  return <PopoverMenu label="Add" triggerClassName="v2-icon-link v2-icon-plain" items={[
    ...(IS_FRIENDS ? [] : [{ key: "event", label: "Event", icon: CalendarPlus, href: "/calendar?new=event" }]),
    { key: "reflection", label: "Daily reflection", icon: NotebookPen, href: "/projects/30days#reflection" },
    { key: "week", label: "This week’s theme", icon: Compass, href: "/weekly" },
  ]}><Plus size={21} aria-hidden="true" /></PopoverMenu>;
}
