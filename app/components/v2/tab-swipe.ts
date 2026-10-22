"use client";
import { useRef, type RefObject, type TouchEvent } from "react";

const EDGE = 24, LOCK = 10, MIN = 56, FLICK = 0.45;

/**
 * Left/right swipe on tab content moves to the neighbouring tab (UX-09; shared by project tabs and Settings since UX-11;
 * a real pager gesture since UX-12).
 * - The area is `touch-action: pan-y pinch-zoom` (see [data-swipe] in v2.css): the browser keeps vertical scrolling and
 *   pinch-zoom, and leaves horizontal pans to us, so a slightly diagonal swipe isn't swallowed by a touchcancel.
 *   Inner scrollers (wide tables, chip rows, carousels) are their own scroll containers and still pan sideways.
 * - Direction is decided once, after 10px: clearly horizontal (|dx| > 1.5·|dy|) follows the finger with damping (more
 *   resistance where there is no next tab); anything else is left to vertical scrolling.
 * - It changes tab after ≥56px or a quick flick, and never wraps around past the first or last tab.
 * - Ignored when it starts within 24px of a screen edge (browser back/forward), in a text field, slider or switch,
 *   inside sideways-scrolling content, or while text is selected. Taps and links are untouched.
 * - The new panel slides in briefly; with prefers-reduced-motion nothing moves.
 */
export function useTabSwipe(area: RefObject<HTMLElement | null>, enabled: boolean, go: (dir: 1 | -1) => void, canGo: (dir: 1 | -1) => boolean = () => true) {
  const g = useRef<{ x: number; y: number; t: number; lock: "x" | "y" | null; dx: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduce = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sideways = (el: Element | null) => {
    for (let node = el; node && node !== area.current; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (/(auto|scroll)/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 1) return true;
    }
    return false;
  };
  const setDrag = (px: number | null) => {
    const el = area.current; if (!el) return;
    if (px === null) { el.removeAttribute("data-dragging"); el.style.removeProperty("--v2-drag"); return; }
    el.setAttribute("data-dragging", ""); el.style.setProperty("--v2-drag", `${px}px`);
  };
  const enter = (dir: 1 | -1) => {
    const el = area.current; if (!el || reduce()) return;
    el.setAttribute("data-enter", dir > 0 ? "next" : "prev");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => el.removeAttribute("data-enter"), 240);
  };
  return {
    "data-swipe": "",
    onTouchStart: (event: TouchEvent<HTMLElement>) => {
      g.current = null;
      if (!enabled || event.touches.length !== 1) return;
      const p = event.touches[0], target = event.target as Element;
      if (p.clientX < EDGE || p.clientX > window.innerWidth - EDGE) return;
      if (target.closest("input, textarea, select, [contenteditable='true'], [role='slider'], [role='switch'], [data-no-swipe]") || sideways(target)) return;
      g.current = { x: p.clientX, y: p.clientY, t: Date.now(), lock: null, dx: 0 };
    },
    onTouchMove: (event: TouchEvent<HTMLElement>) => {
      const s = g.current; if (!s || event.touches.length !== 1) return;
      const p = event.touches[0], dx = p.clientX - s.x, dy = p.clientY - s.y;
      if (!s.lock && (Math.abs(dx) > LOCK || Math.abs(dy) > LOCK)) s.lock = Math.abs(dx) > 1.5 * Math.abs(dy) ? "x" : "y";
      if (s.lock !== "x") return;
      s.dx = dx;
      if (reduce()) return;
      const dir: 1 | -1 = dx < 0 ? 1 : -1;
      setDrag(Math.max(-96, Math.min(96, dx * (canGo(dir) ? 0.5 : 0.18))));
    },
    onTouchEnd: (event: TouchEvent<HTMLElement>) => {
      const s = g.current; g.current = null; setDrag(null);
      if (!s || s.lock === "y" || event.changedTouches.length !== 1) return;
      const p = event.changedTouches[0], dx = p.clientX - s.x, dy = p.clientY - s.y, dt = Math.max(1, Date.now() - s.t);
      if (Math.abs(dx) <= 2 * Math.abs(dy) || window.getSelection()?.toString()) return;
      const dir: 1 | -1 = dx < 0 ? 1 : -1;
      if ((Math.abs(dx) >= MIN || (Math.abs(dx) >= 24 && Math.abs(dx) / dt > FLICK)) && dt < 900 && canGo(dir)) { go(dir); enter(dir); }
    },
    onTouchCancel: () => { g.current = null; setDrag(null); },
  };
}
