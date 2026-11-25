"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { useT } from "./settings/preferences";

/**
 * Clear confirmation for important actions (UX-10), e.g. archiving a project or completing a whole project.
 * Native modal <dialog>: the page behind is inert, focus stays inside, Escape cancels, and focus returns to the control
 * that opened it.
 *
 * 2026-11-25 (user screenshot, archive dialog pinned to the top-left under the status bar, Cancel with a double ring):
 * the dialog is centred (Tailwind's reset had removed the UA `margin: auto`), and focus goes to the dialog box rather
 * than Cancel, so a tap no longer paints a focus ring and a stray Enter still confirms nothing; Tab reaches Cancel first.
 * The two buttons share the row at equal width, as in an iOS alert.
 */
export default function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel, tone = "default", busy = false, onConfirm, onCancel }: {
  open: boolean; title: string; children?: ReactNode; confirmLabel: string; cancelLabel?: string; tone?: "default" | "danger"; busy?: boolean;
  onConfirm: () => void; onCancel: () => void;
}) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null), returnTo = useRef<HTMLElement | null>(null), box = useRef<HTMLDivElement>(null);
  const titleId = useId(), bodyId = useId();
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) { returnTo.current = document.activeElement as HTMLElement | null; d.showModal(); box.current?.focus(); }
    if (!open && d.open) { d.close(); returnTo.current?.focus(); }
  }, [open]);
  return <dialog ref={ref} className="v2-dialog" aria-labelledby={titleId} aria-describedby={children ? bodyId : undefined}
    onCancel={e => { e.preventDefault(); if (!busy) onCancel(); }}
    onClick={e => { if (e.target === ref.current && !busy) onCancel(); }}>
    <div ref={box} className="v2-dialog-box" tabIndex={-1}>
      <h2 id={titleId} className="v2-h2">{title}</h2>
      {children && <div id={bodyId} className="v2-meta v2-dialog-body">{children}</div>}
      <div className="v2-dialog-actions">
        <button type="button" className="v2-btn" disabled={busy} onClick={onCancel}>{cancelLabel ?? t("Cancel", "취소")}</button>
        <button type="button" className={`v2-btn ${tone === "danger" ? "v2-btn-danger" : "v2-btn-primary"}`} disabled={busy} onClick={onConfirm}>{busy ? t("Working…", "처리 중…") : confirmLabel}</button>
      </div>
    </div>
  </dialog>;
}
