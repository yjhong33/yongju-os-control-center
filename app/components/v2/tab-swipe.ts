"use client";
import { useRef, type RefObject, type TouchEvent } from "react";

/**
 * Left/right swipe on the tab content switches to the neighbouring tab (UX-09; shared with Settings in UX-11). It only counts a clearly horizontal,
 * quick gesture (≥56px, |dx| > 2|dy|, < 800ms) so vertical scrolling never changes the tab. Ignored when it starts within
 * 24px of the screen edge (the browser's back/forward gesture), in a text field, slider or switch, or inside anything that scrolls sideways
 * (wide tables, chip rows, the tab header). Taps, links and buttons are unaffected: nothing is prevented.
 */
export function useTabSwipe(area: RefObject<HTMLElement | null>, enabled: boolean, go: (dir: 1 | -1) => void) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  const sideways = (el: Element | null) => {
    for (let node = el; node && node !== area.current; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (/(auto|scroll)/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 1) return true;
    }
    return false;
  };
  return {
    onTouchStart: (event: TouchEvent<HTMLElement>) => {
      start.current = null;
      if (!enabled || event.touches.length !== 1) return;
      const p = event.touches[0], target = event.target as Element;
      if (p.clientX < 24 || p.clientX > window.innerWidth - 24) return;
      if (target.closest("input, textarea, select, [contenteditable='true'], [role='slider'], [role='switch'], [data-no-swipe]") || sideways(target)) return;
      start.current = { x: p.clientX, y: p.clientY, t: Date.now() };
    },
    onTouchEnd: (event: TouchEvent<HTMLElement>) => {
      const s = start.current; start.current = null;
      if (!s || event.changedTouches.length !== 1) return;
      const p = event.changedTouches[0], dx = p.clientX - s.x, dy = p.clientY - s.y;
      if (Math.abs(dx) >= 56 && Math.abs(dx) > 2 * Math.abs(dy) && Date.now() - s.t < 800 && !window.getSelection()?.toString()) go(dx < 0 ? 1 : -1);
    },
    onTouchCancel: () => { start.current = null; },
  };
}
