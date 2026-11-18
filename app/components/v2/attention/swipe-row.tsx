"use client";
import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Check, Trash2 } from "lucide-react";

const ACTION_W = 74; // each revealed action (64 px pill + gap)

/**
 * A mail row that swipes like iOS / Gmail (Home since 2026-11-12, the mailbox since 2026-11-18): swipe left to reveal
 * Confirm (optional) and Delete; a long swipe past 60% deletes at once (the caller offers Undo). A tap on an open row
 * closes it; the click that ends a swipe never opens the mail. The same actions exist in the reader as buttons.
 */
export default function SwipeRow({ id, open, onOpen, onClose, onConfirm, onDelete, children, className }: {
  id: string; open: boolean; onOpen: () => void; onClose: () => void; onConfirm?: () => void; onDelete: () => void; children: ReactNode; className?: string;
}) {
  const openX = -ACTION_W * (onConfirm ? 2 : 1);
  const [dx, setDx] = useState<number | null>(null);
  const [long, setLong] = useState(false);
  const g = useRef<{ x: number; y: number; base: number; lock: "x" | "y" | null; moved: boolean; width: number } | null>(null);
  const suppressClick = useRef(false);
  const offset = dx ?? (open ? openX : 0);

  const down = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    g.current = { x: event.clientX, y: event.clientY, base: open ? openX : 0, lock: null, moved: false, width: event.currentTarget.clientWidth };
  };
  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const s = g.current; if (!s) return;
    const mx = event.clientX - s.x, my = event.clientY - s.y;
    if (!s.lock) { if (Math.abs(mx) < 8 && Math.abs(my) < 8) return; s.lock = Math.abs(mx) > Math.abs(my) * 1.4 ? "x" : "y"; if (s.lock === "x") event.currentTarget.setPointerCapture(event.pointerId); }
    if (s.lock !== "x") return;
    s.moved = true;
    const raw = s.base + mx, limit = -s.width;
    const next = raw > 0 ? raw * 0.2 : raw < limit ? limit + (raw - limit) * 0.2 : raw;
    setDx(next); setLong(next < -s.width * 0.6);
  };
  const up = () => {
    const s = g.current; g.current = null;
    setLong(false);
    if (!s || s.lock !== "x") { setDx(null); return; }
    suppressClick.current = s.moved;
    const end = dx ?? s.base;
    setDx(null);
    if (end < -s.width * 0.6) { onDelete(); return; }
    if (end < openX / 2) onOpen(); else onClose();
  };

  return <li className={`v2-swipe${className ? ` ${className}` : ""}`} data-swipe-id={id} data-open={open || undefined} data-dragging={dx !== null || undefined} data-long={long || undefined} data-single={onConfirm ? undefined : ""}>
    <div className="v2-swipe-actions" aria-hidden={!open}>
      {onConfirm && <button type="button" className="v2-swipe-btn" data-kind="confirm" tabIndex={open ? 0 : -1} onClick={onConfirm}><Check aria-hidden="true" /><span>Confirm</span></button>}
      <button type="button" className="v2-swipe-btn" data-kind="delete" tabIndex={open ? 0 : -1} onClick={onDelete}><Trash2 aria-hidden="true" /><span>Delete</span></button>
    </div>
    <div className="v2-swipe-front" style={{ transform: offset ? `translateX(${offset}px)` : undefined }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { g.current = null; setDx(null); setLong(false); }}
      onClickCapture={event => {
        if (suppressClick.current) { event.preventDefault(); event.stopPropagation(); suppressClick.current = false; return; }
        if (open) { event.preventDefault(); event.stopPropagation(); onClose(); }
      }}>
      {children}
    </div>
  </li>;
}
