"use client";
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { openTasks } from "./task-composer";

/**
 * Light theme "Siren": a floating green "New task" pill above the bottom bar on phones (Home · Calendar · Projects). It shrinks
 * to its icon while scrolling down and opens again on the way up. Only theme-light.css shows it (Midnight hides it), it is
 * hidden on wide screens (the sidebar has New task) and while a dialog is open. It opens the same Tasks dialog as every
 * other New task control.
 */
export default function NewTaskFab() {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 8) return;
      setCompact(y > last && y > 80);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return <button type="button" className="v2-fab" data-compact={compact || undefined} aria-label="New task" onClick={() => openTasks()}>
    <Plus size={22} aria-hidden="true" /><span className="v2-fab-label" aria-hidden="true">New task</span>
  </button>;
}
