"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { TopLayer } from "../attention/attention-sheet";

const FOCUSABLE = "button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex='-1'])";

/**
 * Calendar detail on phones (2026-11-21): the selected event / lesson or the event form slides up as a bottom sheet over the
 * full-height month instead of being pushed below the grid. Reuses the shared sheet look (.v2-sheet). Closes on the scrim,
 * Escape, a downward drag on the handle or the sheet's own Close; focus moves in and is trapped while it is open. While
 * `locked` (a save is in flight) it can't be dismissed, so a result is never hidden half-way.
 */
export default function CalendarSheet({ label, onClose, locked = false, className = "v2-cal-sheet v2-cal-detail", children }: { label: string; onClose: () => void; locked?: boolean; className?: string; children: ReactNode }) {
  const sheet = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ y: number; dy: number } | null>(null);
  const [dragY, setDragY] = useState(0);
  // Dismissed by a drag (2026-11-25, user: "pull the bar down and the sheet should glide away"): it slides down from where
  // the finger left it and the scrim fades, then it closes. The scrim tap glides away the same way. The sheet's entrance
  // animation (fill: both) would otherwise hold its transform, so it is switched off while dragging and leaving.
  const [leaving, setLeaving] = useState(false);
  const glideAway = () => {
    if (locked || leaving) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce") { onClose(); return; }
    setLeaving(true); window.setTimeout(() => close.current(), 260);
  };
  const close = useRef(onClose);
  const isLocked = useRef(locked);
  useEffect(() => { close.current = onClose; isLocked.current = locked; }, [onClose, locked]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const node = sheet.current;
    const first = node?.querySelector<HTMLElement>("[data-autofocus], h2, h3") ?? node;
    if (first && !first.matches(FOCUSABLE)) first.setAttribute("tabindex", "-1");
    first?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { if (document.querySelector("dialog[open]")) return; event.preventDefault(); if (!isLocked.current) close.current(); return; }
      if (event.key !== "Tab" || !sheet.current) return;
      const items = [...sheet.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => el.offsetParent !== null);
      if (!items.length) return;
      const [head, tail] = [items[0], items[items.length - 1]];
      if (event.shiftKey && (document.activeElement === head || !sheet.current.contains(document.activeElement))) { event.preventDefault(); tail.focus(); }
      else if (!event.shiftKey && document.activeElement === tail) { event.preventDefault(); head.focus(); }
    };
    document.addEventListener("keydown", onKey);
    const html = document.documentElement; html.dataset.sheetOpen = "1";
    return () => {
      document.removeEventListener("keydown", onKey); delete html.dataset.sheetOpen;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return <TopLayer><div className="v2-sheet-layer v2-cal-sheet-layer" data-no-swipe data-leaving={leaving || undefined}>
    <div className="v2-sheet-scrim" aria-hidden="true" onClick={glideAway} />
    <div ref={sheet} className={`v2-sheet ${className}`} role="dialog" aria-modal="true" aria-label={label}
      style={leaving ? { transform: "translateY(105%)", transition: "transform 260ms cubic-bezier(.4, 0, 1, 1)", animation: "none" } : dragY ? { transform: `translateY(${dragY}px)`, transition: "none", animation: "none" } : undefined}>
      <div className="v2-sheet-grip" aria-hidden="true"
        onPointerDown={event => { drag.current = { y: event.clientY, dy: 0 }; event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={event => { if (!drag.current) return; drag.current.dy = Math.max(0, event.clientY - drag.current.y); setDragY(drag.current.dy); }}
        onPointerUp={() => { const dy = drag.current?.dy ?? 0; drag.current = null; if (dy > 70 && !locked) glideAway(); else setDragY(0); }}
        onPointerCancel={() => { drag.current = null; setDragY(0); }}><span /></div>
      <div className="v2-cal-sheet-body">{children}</div>
    </div>
  </div></TopLayer>;
}
