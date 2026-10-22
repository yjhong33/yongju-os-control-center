"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";

export type ReorderItem = { id: string; label: string; lead?: ReactNode; meta?: string };

/**
 * Reorderable list for the Home editor (UX-18). Three ways to move a row, all ending in the same order:
 *  - drag the grip (mouse, pen or touch). Only the grip starts a drag (touch-action: none there only), so a normal
 *    finger scroll over the list never reorders. While dragging, the rows themselves reorder live, so what you see
 *    is exactly where the row lands. Escape (or a cancelled pointer) puts it back.
 *  - focus the grip and press ArrowUp/ArrowDown (Home/End to the ends);
 *  - the Up/Down buttons on each row (44px), the primary way on phones.
 * Every move is announced in a polite live region.
 */
export default function ReorderList({ items, onChange, label, disabled = false }: { items: ReorderItem[]; onChange: (ids: string[]) => void; label: string; disabled?: boolean }) {
  const [said, setSaid] = useState("");
  const [dragging, setDragging] = useState<string | null>(null);
  const start = useRef<string[] | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const ids = items.map(i => i.id);
  const name = (id: string) => items.find(i => i.id === id)?.label ?? "";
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
  // While a row is dragged the rows reorder live, which moves the grip's DOM node and would drop element pointer
  // capture, so the drag follows window pointer events instead.
  const latest = useRef({ ids, onChange, name });
  useEffect(() => { latest.current = { ids, onChange, name }; });
  const down = (id: string) => (event: PointerEvent<HTMLButtonElement>) => {
    if (disabled || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.preventDefault();
    start.current = ids; setDragging(id);
  };
  useEffect(() => {
    if (!dragging) return;
    const id = dragging;
    const moveTo = (y: number) => {
      const list = listRef.current; if (!list) return;
      const others = [...list.querySelectorAll<HTMLElement>("[data-reorder-row]")].filter(r => r.dataset.reorderId !== id);
      const to = others.filter(r => { const b = r.getBoundingClientRect(); return y > b.top + b.height / 2; }).length;
      const { ids: cur, onChange: change } = latest.current, from = cur.indexOf(id);
      if (from < 0 || from === to) return;
      const next = [...cur]; next.splice(from, 1); next.splice(to, 0, id); change(next);
    };
    const finish = (cancel: boolean) => {
      const { ids: cur, onChange: change, name: label } = latest.current;
      if (cancel && start.current) change(start.current);
      else setSaid(`${label(id)} moved to position ${cur.indexOf(id) + 1} of ${cur.length}.`);
      start.current = null; setDragging(null);
    };
    const onMove = (e: globalThis.PointerEvent) => { e.preventDefault(); moveTo(e.clientY); };
    const onUp = () => finish(false), onCancel = () => finish(true);
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") finish(true); };
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp); window.addEventListener("pointercancel", onCancel); window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp); window.removeEventListener("pointercancel", onCancel); window.removeEventListener("keydown", onKey); };
  }, [dragging]);
  return <>
    <ol ref={listRef} className="v2-reorder" aria-label={label} data-dragging={dragging ? "" : undefined}>
      {items.map((item, i) => <li key={item.id} className="v2-reorder-row" data-reorder-row="" data-reorder-id={item.id} data-active={dragging === item.id || undefined}>
        <button type="button" id={`grip-${item.id}`} className="v2-reorder-grip" disabled={disabled}
          aria-label={`Move ${item.label}, position ${i + 1} of ${items.length}. Drag, or use the arrow keys.`}
          onKeyDown={keys(item.id)} onPointerDown={down(item.id)}>
          <GripVertical size={18} aria-hidden="true" />
        </button>
        {item.lead}
        <span className="v2-reorder-main"><span className="v2-reorder-label">{item.label}</span>{item.meta && <span className="v2-meta">{item.meta}</span>}</span>
        <span className="v2-reorder-btns">
          <button type="button" className="v2-icon-btn" disabled={disabled || i === 0} aria-label={`Move ${item.label} up`} onClick={() => move(item.id, i - 1)}><ChevronUp size={18} aria-hidden="true" /></button>
          <button type="button" className="v2-icon-btn" disabled={disabled || i === items.length - 1} aria-label={`Move ${item.label} down`} onClick={() => move(item.id, i + 1)}><ChevronDown size={18} aria-hidden="true" /></button>
        </span>
      </li>)}
    </ol>
    <span className="v2-sr-only" aria-live="polite">{said}</span>
  </>;
}
