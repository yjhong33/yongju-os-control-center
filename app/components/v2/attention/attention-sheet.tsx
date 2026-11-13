"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { EyeOff, RotateCcw, ShieldCheck, ToggleLeft, Trash2, type LucideIcon } from "lucide-react";
import { allowDeleteUrl } from "./attention-api";

export type SheetTone = "danger" | "primary" | "neutral" | "info";

/**
 * Bottom action sheet for the Attention reader (2026-11-12 redesign of Later / Hide / Delete).
 * Slides up over a dimmed page; closes on the scrim, Escape, a downward swipe on the handle, or a button. Focus moves into
 * the sheet and returns to the button that opened it. Reduced motion: no slide.
 */
export default function AttentionSheet({ open, onClose, icon: Icon, tone, title, description, children, footer, labelledBy }: {
  open: boolean; onClose: () => void; icon: LucideIcon; tone: SheetTone; title: string; description?: ReactNode;
  children?: ReactNode; footer?: ReactNode; labelledBy: string;
}) {
  const sheet = useRef<HTMLDivElement | null>(null);
  const opener = useRef<Element | null>(null);
  const drag = useRef<{ y: number; dy: number } | null>(null);
  const [dragY, setDragY] = useState(0);

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    const first = sheet.current?.querySelector<HTMLElement>("[data-autofocus], button, a[href]");
    first?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
      if (event.key !== "Tab" || !sheet.current) return;
      const items = [...sheet.current.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]")];
      if (!items.length) return;
      const [head, tail] = [items[0], items[items.length - 1]];
      if (event.shiftKey && document.activeElement === head) { event.preventDefault(); tail.focus(); }
      else if (!event.shiftKey && document.activeElement === tail) { event.preventDefault(); head.focus(); }
    };
    document.addEventListener("keydown", onKey);
    const html = document.documentElement; html.dataset.sheetOpen = "1";
    return () => {
      document.removeEventListener("keydown", onKey); delete html.dataset.sheetOpen;
      (opener.current as HTMLElement | null)?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  if (!open) return null;
  return <TopLayer><div className="v2-sheet-layer">
    <div className="v2-sheet-scrim" aria-hidden="true" onClick={onClose} />
    <div ref={sheet} className="v2-sheet" role="dialog" aria-modal="true" aria-labelledby={labelledBy} data-tone={tone}
      style={dragY ? { transform: `translateY(${dragY}px)`, transition: "none" } : undefined}>
      <div className="v2-sheet-grip" aria-hidden="true"
        onPointerDown={event => { drag.current = { y: event.clientY, dy: 0 }; event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={event => { if (!drag.current) return; drag.current.dy = Math.max(0, event.clientY - drag.current.y); setDragY(drag.current.dy); }}
        onPointerUp={() => { const dy = drag.current?.dy ?? 0; drag.current = null; setDragY(0); if (dy > 70) onClose(); }}
        onPointerCancel={() => { drag.current = null; setDragY(0); }}><span /></div>
      <div className="v2-sheet-head">
        <span className="v2-sheet-icon" aria-hidden="true"><Icon size={24} strokeWidth={2} /></span>
        <h2 id={labelledBy} className="v2-sheet-title">{title}</h2>
        {description && <p className="v2-sheet-desc">{description}</p>}
      </div>
      {children && <div className="v2-sheet-body">{children}</div>}
      {footer && <div className="v2-sheet-foot">{footer}</div>}
    </div>
  </div></TopLayer>;
}

/**
 * Renders fixed overlays (sheets, toasts) at the app root. Inside a screen they could be trapped by an ancestor that
 * creates a containing block (the screen's entrance transform, glass panels), which left the sheet boxed in and the dock
 * on top. The app root keeps the theme tokens (.v2-root), unlike <body>.
 */
export function TopLayer({ children }: { children: ReactNode }) {
  if (typeof document === "undefined") return null;
  const root = document.querySelector(".v2-root") ?? document.body;
  return createPortal(children, root);
}

/** A row with a leading icon used inside sheets: an explanatory point, or (with onClick) a choice. */
export function SheetRow({ icon: Icon, title, detail, onClick, disabled }: { icon: LucideIcon; title: string; detail?: string; onClick?: () => void; disabled?: boolean }) {
  const inner = <>
    <span className="v2-sheet-row-icon" aria-hidden="true"><Icon size={18} /></span>
    <span className="v2-sheet-row-text"><span className="v2-sheet-row-title">{title}</span>{detail && <span className="v2-sheet-row-detail">{detail}</span>}</span>
  </>;
  return onClick
    ? <button type="button" className="v2-sheet-row" data-choice="" disabled={disabled} onClick={onClick}>{inner}</button>
    : <div className="v2-sheet-row">{inner}</div>;
}

/** Shown when Delete is tapped but Gmail edit access is off: explains it, then Google consent and back to `returnTo`. */
export function AllowDeleteSheet({ open, onClose, returnTo, busy, onHide }: { open: boolean; onClose: () => void; returnTo: string; busy?: boolean; onHide: () => void }) {
  return <AttentionSheet open={open} onClose={onClose} icon={ShieldCheck} tone="primary" labelledBy="sheet-allow" title="Delete mail right from Curlio"
    description="Allow it once with Google, and Delete will move mail to your Gmail Trash."
    footer={<><a className="v2-sheet-btn" data-kind="primary" data-autofocus="" href={allowDeleteUrl(returnTo)}><GoogleMark />Continue with Google</a>
      <button type="button" className="v2-sheet-btn" data-kind="secondary" disabled={busy} onClick={onHide}><EyeOff size={18} aria-hidden="true" />Just hide it here</button>
      <button type="button" className="v2-sheet-btn" data-kind="quiet" onClick={onClose}>Not now</button></>}>
    <SheetRow icon={Trash2} title="Only mail you delete" detail="Nothing else in Gmail is touched." />
    <SheetRow icon={RotateCcw} title="Undo or restore" detail="Undo right away, or restore from Gmail Trash within 30 days." />
    <SheetRow icon={ToggleLeft} title="Turn it off anytime" detail="Settings › Gmail › Delete from Attention." />
    <p className="v2-sheet-note">Google may say the app isn’t verified. It’s your own app: choose Advanced, then continue.</p>
  </AttentionSheet>;
}

/** Google "G" mark for the consent button (brand colours, decorative). */
function GoogleMark() {
  return <svg className="v2-google-mark" width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>;
}
