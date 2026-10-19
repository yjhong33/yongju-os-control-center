"use client";

import { useEffect, useEffectEvent } from "react";

export type ToastAction = { label: string; onClick?: () => void; href?: string };

/** Bottom toast (aria-live polite). Auto-dismisses after `durationMs` (5s default per D-9). */
export function Toast({ message, actions = [], onDismiss, durationMs = 5000 }: { message: string; actions?: ToastAction[]; onDismiss: () => void; durationMs?: number }) {
  const dismiss = useEffectEvent(() => onDismiss());
  useEffect(() => {
    const timer = setTimeout(() => dismiss(), durationMs);
    return () => clearTimeout(timer);
  }, [message, durationMs]);
  return (
    <div role="status" aria-live="polite" className="v2-toast">
      <span className="v2-toast-msg">{message}</span>
      {actions.map(action => action.href
        ? <a key={action.label} href={action.href}>{action.label}</a>
        : <button key={action.label} type="button" onClick={action.onClick}>{action.label}</button>)}
    </div>
  );
}
