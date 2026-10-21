"use client";
import { useId, useRef } from "react";
import { CalendarDays, X } from "lucide-react";

const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

/**
 * Small date control (UX-08) in place of a labelled yyyy-mm-dd box: a calendar icon, then the short date once chosen
 * (e.g. "10/24") and a × to clear it. The real <input type="date"> covers the icon, so a tap opens the platform picker on
 * iOS/Android; on desktop a click calls showPicker(). Keyboard users tab to the same input and type or use arrows.
 * The input's accessible name carries the meaning (`label`, e.g. "기한"); the visible date is its value.
 */
export default function DateChip({ label, value, onChange, disabled = false, min }: { label: string; value: string; onChange: (iso: string) => void; disabled?: boolean; min?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const hint = useId();
  const open = () => { try { input.current?.showPicker?.(); } catch { /* not allowed here; the native input still opens on tap */ } };
  return (
    <span className="v2-date-chip" data-set={value ? "" : undefined} title={value ? `${label} ${value}` : `Choose ${label.toLowerCase()}`}>
      <span className="v2-date-chip-hit">
        <span className="v2-date-chip-face" aria-hidden="true"><CalendarDays size={16} />{value && <span className="v2-num">{md(value)}</span>}</span>
        <input ref={input} type="date" className="v2-date-chip-input" aria-label={value ? `${label} ${md(value)}, change` : `Choose ${label.toLowerCase()}`} aria-describedby={hint}
          value={value} min={min} disabled={disabled} onClick={open} onChange={event => onChange(event.target.value)} />
      </span>
      <span id={hint} className="v2-sr-only">{value ? `${label}: ${value}` : `No ${label.toLowerCase()}`}</span>
      {value && <button type="button" className="v2-date-chip-clear" aria-label={`Clear ${label.toLowerCase()}`} disabled={disabled} onClick={() => onChange("")}><X size={14} aria-hidden="true" /></button>}
    </span>
  );
}
