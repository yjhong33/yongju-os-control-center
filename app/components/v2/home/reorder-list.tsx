"use client";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Menu } from "lucide-react";

export type ReorderItem = { id: string; label: string; lead?: ReactNode; meta?: string };

const LIFT = 1.02;
const SETTLE_MS = 180;

/**
 * Reorderable list for the Home editor (UX-18; drag redesign 2026-11-23, user: "change it to drag to reorder").
 * iOS edit-list pattern: each row ends in a ≡ handle. Press the handle and the row lifts (shadow, slight scale) and
 * follows the finger; the other rows slide out of its way (FLIP animation) and it settles into its slot on release.
 * Only the handle starts a drag (touch-action: none there only), so a normal scroll over the list never reorders.
 * Near the top or bottom of the screen the page scrolls while dragging. Escape or a cancelled pointer puts it back.
 * Keyboard: focus the handle and press ArrowUp/ArrowDown (Home/End to the ends). Every move is announced.
 */
export default function ReorderList({ items, onChange, label, disabled = false }: { items: ReorderItem[]; onChange: (ids: string[]) => void; label: string; disabled?: boolean }) {
  const [said, setSaid] = useState("");
  const [dragging, setDragging] = useState<string | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const drag = useRef<{ id: string; grab: number; y: number; start: string[] } | null>(null);
  const tops = useRef(new Map<string, number>());
  const ids = items.map(i => i.id);
  const key = ids.join("|");
  const name = (id: string) => items.find(i => i.id === id)?.label ?? "";
  const latest = useRef({ ids, onChange, name });
  useEffect(() => { latest.current = { ids, onChange, name }; });

  const rowOf = (id: string) => listRef.current?.querySelector<HTMLElement>(`[data-reorder-id="${CSS.escape(id)}"]`) ?? null;
  /** Keep the lifted row under the finger: its layout slot may have moved, so the offset is measured each time. */
  const place = () => {
    const d = drag.current, list = listRef.current; if (!d || !list) return;
    const row = rowOf(d.id); if (!row) return;
    const offset = d.y - d.grab - (list.getBoundingClientRect().top + row.offsetTop);
    row.style.transform = `translateY(${offset}px) scale(${LIFT})`;
  };

  // FLIP: rows that changed place start from where they were and slide to their new slot.
  useLayoutEffect(() => {
    const list = listRef.current; if (!list) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce";
    for (const row of list.querySelectorAll<HTMLElement>("[data-reorder-row]")) {
      const id = row.dataset.reorderId!, before = tops.current.get(id), now = row.offsetTop;
      tops.current.set(id, now);
      if (id === drag.current?.id || before === undefined || before === now || reduce) continue;
      row.style.transition = "none"; row.style.transform = `translateY(${before - now}px)`;
      void row.offsetHeight;
      row.style.transition = `transform ${SETTLE_MS}ms cubic-bezier(.2,.8,.2,1)`; row.style.transform = "";
    }
    place();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the order changes; place() reads refs only
  }, [key]);

  const move = (id: string, to: number, announce = true) => {
    const from = ids.indexOf(id), target = Math.max(0, Math.min(ids.length - 1, to));
    if (from < 0 || from === target) return;
    const next = [...ids]; next.splice(from, 1); next.splice(target, 0, id);
    onChange(next);
    if (announce) setSaid(`${name(id)} moved to position ${target + 1} of ${ids.length}.`);
  };
  const keys = (id: string) => (event: KeyboardEvent<HTMLButtonElement>) => {
    const i = ids.indexOf(id);
    const to = event.key === "ArrowUp" ? i - 1 : event.key === "ArrowDown" ? i + 1 : event.key === "Home" ? 0 : event.key === "End" ? ids.length - 1 : null;
    if (to === null || disabled) return;
    event.preventDefault(); move(id, to);
    requestAnimationFrame(() => document.getElementById(`grip-${id}`)?.focus());
  };

  const down = (id: string) => (event: PointerEvent<HTMLButtonElement>) => {
    if (disabled || (event.pointerType === "mouse" && event.button !== 0)) return;
    const row = rowOf(id); if (!row) return;
    event.preventDefault();
    drag.current = { id, grab: event.clientY - row.getBoundingClientRect().top, y: event.clientY, start: ids };
    row.style.transition = "box-shadow 160ms ease";
    setDragging(id);
    place();
  };

  useEffect(() => {
    if (!dragging) return;
    const id = dragging;
    let frame = 0;
    /** Slot = how many other rows' middles the lifted row's middle has passed. */
    const reorder = () => {
      const d = drag.current, list = listRef.current; if (!d || !list) return;
      const row = rowOf(id); if (!row) return;
      const listTop = list.getBoundingClientRect().top, middle = d.y - d.grab + row.offsetHeight / 2 - listTop;
      const others = [...list.querySelectorAll<HTMLElement>("[data-reorder-row]")].filter(r => r.dataset.reorderId !== id);
      const to = others.filter(r => middle > r.offsetTop + r.offsetHeight / 2).length;
      const { ids: cur, onChange: change } = latest.current, from = cur.indexOf(id);
      if (from >= 0 && from !== to) { const next = [...cur]; next.splice(from, 1); next.splice(to, 0, id); change(next); }
      place();
    };
    // Near the screen edges (above the tab bar at the bottom) the page scrolls while the finger rests there.
    const edge = () => {
      const d = drag.current; if (!d) return;
      const step = d.y < 96 ? -Math.ceil((96 - d.y) / 8) : d.y > window.innerHeight - 150 ? Math.ceil((d.y - (window.innerHeight - 150)) / 8) : 0;
      if (step) { window.scrollBy(0, step); reorder(); }
      frame = requestAnimationFrame(edge);
    };
    frame = requestAnimationFrame(edge);
    const finish = (cancel: boolean) => {
      const d = drag.current; if (!d) return;
      const { ids: cur, onChange: change, name: label } = latest.current;
      if (cancel) change(d.start);
      else setSaid(`${label(id)} moved to position ${cur.indexOf(id) + 1} of ${cur.length}.`);
      drag.current = null; setDragging(null);
      // Settle into the slot from where it was let go.
      requestAnimationFrame(() => { const row = rowOf(id); if (!row) return; row.style.transition = `transform ${SETTLE_MS}ms cubic-bezier(.2,.8,.2,1), box-shadow 160ms ease`; row.style.transform = ""; });
    };
    const onMove = (e: globalThis.PointerEvent) => { if (!drag.current) return; e.preventDefault(); drag.current.y = e.clientY; reorder(); };
    // iOS: block page scrolling for the whole drag even if a touch-action rule is lost (touchmove must be non-passive).
    const holdScroll = (e: TouchEvent) => { if (drag.current && e.cancelable) e.preventDefault(); };
    document.addEventListener("touchmove", holdScroll, { passive: false });
    const onUp = () => finish(false), onCancel = () => finish(true);
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") finish(true); };
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp); window.addEventListener("pointercancel", onCancel); window.addEventListener("keydown", onKey);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("touchmove", holdScroll); window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp); window.removeEventListener("pointercancel", onCancel); window.removeEventListener("keydown", onKey); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one listener set per drag; the latest order is read from refs
  }, [dragging]);

  return <>
    <ol ref={listRef} className="v2-reorder" aria-label={label} data-dragging={dragging ? "" : undefined}>
      {items.map((item, i) => <li key={item.id} className="v2-reorder-row" data-reorder-row="" data-reorder-id={item.id} data-active={dragging === item.id || undefined}>
        {item.lead}
        <span className="v2-reorder-main"><span className="v2-reorder-label">{item.label}</span>{item.meta && <span className="v2-meta">{item.meta}</span>}</span>
        <button type="button" id={`grip-${item.id}`} className="v2-reorder-grip" disabled={disabled}
          aria-label={`Move ${item.label}, position ${i + 1} of ${items.length}. Drag, or use the arrow keys.`}
          onKeyDown={keys(item.id)} onPointerDown={down(item.id)}>
          <Menu size={20} aria-hidden="true" />
        </button>
      </li>)}
    </ol>
    <span className="v2-sr-only" aria-live="polite">{said}</span>
  </>;
}
