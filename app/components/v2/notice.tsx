"use client";
import { useSyncExternalStore } from "react";

/**
 * UX-06: one short status line that survives the card that sent it. A completed to-do leaves the home list, and the
 * refresh after it briefly re-renders the whole screen (shell included), so the message lives in a module-level store
 * and a remounted <Notice> still shows it until it expires.
 * 2026-11-26: an optional action beside the line ("삭제됨 · 실행 취소"); it stays 8 s so there is time to tap it.
 */
type Action = { label: string; run: () => void };
let current: { text: string; action?: Action } | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(listener => listener());
export function notify(text: string, action?: Action) {
  current = { text, action };
  clearTimeout(timer);
  timer = setTimeout(() => { current = null; emit(); }, action ? 8000 : 5000);
  emit();
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export default function Notice() {
  const item = useSyncExternalStore(subscribe, () => current, () => null);
  return <div className="v2-notice" role="status" aria-live="polite">{item && <p>{item.text}{item.action && <> <button type="button" className="v2-notice-action"
    onClick={() => { const run = item.action!.run; current = null; clearTimeout(timer); emit(); run(); }}>{item.action.label}</button></>}</p>}</div>;
}
