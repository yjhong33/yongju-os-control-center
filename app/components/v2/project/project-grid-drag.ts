"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

const HOLD_MS = 450, SLOP = 8, LIFT = 1.04, SETTLE_MS = 200;

/**
 * Projects gallery: press and hold a card to pick it up, then drag it to another place (2026-11-24, user: "long-press a
 * project card to move it by dragging"). Same gesture as tasks on Home's cards: hold 450 ms without moving more than
 * 8 px (moving earlier is a normal scroll); a lifted card follows the finger in two dimensions, the card whose centre
 * is nearest takes its place (other cards slide, FLIP), and page scrolling is held until release. Release saves via
 * `commit`; a failed save puts the order back. The click that ends a drag never opens the card.
 * Cells carry `data-drag-id`; keyboard reordering stays in "Reorder projects".
 */
export function useGridDrag(ids: string[], commit: (next: string[]) => Promise<boolean>) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [order, setOrder] = useState<string[] | null>(null);
  const [lifted, setLifted] = useState<string | null>(null);
  const [pressing, setPressing] = useState<string | null>(null);
  const press = useRef<{ id: string; pointerId: number; x: number; y: number; grabX: number; grabY: number; timer: ReturnType<typeof setTimeout> | null; active: boolean; start: string[] } | null>(null);
  const suppressClick = useRef(false);
  const slots = useRef(new Map<string, { x: number; y: number }>());
  const shown = order ?? ids;
  const key = shown.join("|");
  const latest = useRef({ shown, commit });
  useEffect(() => { latest.current = { shown, commit }; });

  const cellOf = (id: string) => gridRef.current?.querySelector<HTMLElement>(`[data-drag-id="${CSS.escape(id)}"]`) ?? null;
  /** Keep the lifted card under the finger: its layout slot may have moved, so it is measured each time. */
  const place = useCallback(() => {
    const p = press.current, grid = gridRef.current; if (!p?.active || !grid) return;
    const cell = cellOf(p.id); if (!cell) return;
    const box = grid.getBoundingClientRect();
    cell.style.transform = `translate(${p.x - p.grabX - (box.left + cell.offsetLeft)}px, ${p.y - p.grabY - (box.top + cell.offsetTop)}px) scale(${LIFT})`;
  }, []);

  // FLIP: cards that changed slot start from where they were and slide to the new one.
  useLayoutEffect(() => {
    const grid = gridRef.current; if (!grid) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce";
    for (const cell of grid.querySelectorAll<HTMLElement>("[data-drag-id]")) {
      const id = cell.dataset.dragId!, before = slots.current.get(id), now = { x: cell.offsetLeft, y: cell.offsetTop };
      slots.current.set(id, now);
      if (id === press.current?.id && press.current.active) continue;
      if (!before || reduce || (before.x === now.x && before.y === now.y)) continue;
      cell.style.transition = "none"; cell.style.transform = `translate(${before.x - now.x}px, ${before.y - now.y}px)`;
      void cell.offsetHeight;
      cell.style.transition = `transform ${SETTLE_MS}ms cubic-bezier(.2,.8,.2,1)`; cell.style.transform = "";
    }
    place();
  }, [key, place]);

  const reorder = () => {
    const p = press.current, grid = gridRef.current; if (!p?.active || !grid) return;
    const box = grid.getBoundingClientRect();
    let best: string | null = null, bestD = Infinity;
    for (const cell of grid.querySelectorAll<HTMLElement>("[data-drag-id]")) {
      const cx = box.left + cell.offsetLeft + cell.offsetWidth / 2, cy = box.top + cell.offsetTop + cell.offsetHeight / 2;
      const d = Math.hypot(p.x - cx, p.y - cy);
      if (d < bestD) { bestD = d; best = cell.dataset.dragId!; }
    }
    const cur = latest.current.shown, from = cur.indexOf(p.id), to = best ? cur.indexOf(best) : -1;
    if (from >= 0 && to >= 0 && from !== to) { const next = [...cur]; next.splice(from, 1); next.splice(to, 0, p.id); setOrder(next); }
    place();
  };

  const finish = async (drop: boolean) => {
    const p = press.current; press.current = null; setPressing(null);
    if (!p) return;
    if (p.timer) clearTimeout(p.timer);
    if (!p.active) return;
    suppressClick.current = true;
    setTimeout(() => { suppressClick.current = false; }, 400); // a touch drag may end without a click
    setLifted(null);
    const cell = cellOf(p.id);
    if (cell) { cell.style.transition = `transform ${SETTLE_MS}ms cubic-bezier(.2,.8,.2,1)`; cell.style.transform = ""; }
    const next = latest.current.shown;
    if (!drop || next.join("|") === p.start.join("|")) { setOrder(null); return; }
    const ok = await latest.current.commit(next);
    setOrder(null);
    if (!ok) slots.current.clear();
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const cell = (event.target as Element).closest<HTMLElement>("[data-drag-id]");
    if (!cell || shown.length < 2) return;
    const rect = cell.getBoundingClientRect(), id = cell.dataset.dragId!;
    press.current = { id, pointerId: event.pointerId, x: event.clientX, y: event.clientY, grabX: event.clientX - rect.left, grabY: event.clientY - rect.top, active: false, start: shown,
      timer: setTimeout(() => {
        const p = press.current; if (!p || p.id !== id) return;
        p.active = true; p.timer = null;
        navigator.vibrate?.(12);
        setPressing(null); setLifted(id); place();
      }, HOLD_MS) };
    setPressing(id);
  };

  // While pressed: a move beyond 8 px before the hold ends cancels (it was a scroll); once lifted, follow the finger.
  useEffect(() => {
    if (!pressing && !lifted) return;
    const move = (e: PointerEvent) => {
      const p = press.current; if (!p || p.pointerId !== e.pointerId) return;
      if (!p.active) { if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLOP) void finish(false); return; }
      e.preventDefault(); p.x = e.clientX; p.y = e.clientY; reorder();
    };
    const up = () => void finish(true), cancel = () => void finish(false);
    // iOS: a lifted card must not scroll the page (touchmove has to be non-passive to be held).
    const hold = (e: TouchEvent) => { if (press.current?.active && e.cancelable) e.preventDefault(); };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up); window.addEventListener("pointercancel", cancel);
    document.addEventListener("touchmove", hold, { passive: false });
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", cancel); document.removeEventListener("touchmove", hold); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- listeners read refs; one set per press
  }, [pressing, lifted]);

  // The click that ends a drag (or a long press) must not open the card; nor may a long press open a context menu.
  useEffect(() => {
    const grid = gridRef.current; if (!grid) return;
    const click = (e: MouseEvent) => { if (suppressClick.current) { suppressClick.current = false; e.preventDefault(); e.stopPropagation(); } };
    const menu = (e: Event) => { if (press.current) e.preventDefault(); };
    grid.addEventListener("click", click, true); grid.addEventListener("contextmenu", menu);
    return () => { grid.removeEventListener("click", click, true); grid.removeEventListener("contextmenu", menu); };
  }, []);

  return { gridRef, shown, lifted, pressing, onPointerDown };
}
