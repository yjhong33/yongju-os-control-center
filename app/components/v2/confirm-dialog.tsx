"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";

/**
 * Clear confirmation for important actions (UX-10), e.g. archiving a project or completing a whole project.
 * Native modal <dialog>: the page behind is inert, focus stays inside, Escape cancels, and focus returns to the control
 * that opened it. Cancel is focused first so a stray Enter never confirms.
 */
export default function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = "Cancel", tone = "default", busy = false, onConfirm, onCancel }: {
  open: boolean; title: string; children?: ReactNode; confirmLabel: string; cancelLabel?: string; tone?: "default" | "danger"; busy?: boolean;
  onConfirm: () => void; onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null), returnTo = useRef<HTMLElement | null>(null), cancel = useRef<HTMLButtonElement>(null);
  const titleId = useId(), bodyId = useId();
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) { returnTo.current = document.activeElement as HTMLElement | null; d.showModal(); cancel.current?.focus(); }
    if (!open && d.open) { d.close(); returnTo.current?.focus(); }
  }, [open]);
  return <dialog ref={ref} className="v2-dialog" aria-labelledby={titleId} aria-describedby={children ? bodyId : undefined}
    onCancel={e => { e.preventDefault(); if (!busy) onCancel(); }}
    onClick={e => { if (e.target === ref.current && !busy) onCancel(); }}>
    <div className="v2-dialog-box">
      <h2 id={titleId} className="v2-h2">{title}</h2>
      {children && <div id={bodyId} className="v2-meta v2-dialog-body">{children}</div>}
      <div className="v2-dialog-actions">
        <button ref={cancel} type="button" className="v2-btn" disabled={busy} onClick={onCancel}>{cancelLabel}</button>
        <button type="button" className={`v2-btn ${tone === "danger" ? "v2-btn-danger" : "v2-btn-primary"}`} disabled={busy} onClick={onConfirm}>{busy ? "Working…" : confirmLabel}</button>
      </div>
    </div>
  </dialog>;
}
