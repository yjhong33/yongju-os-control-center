"use client";
import { useSyncExternalStore } from "react";

/**
 * UX-06: one short status line that survives the card that sent it. A completed to-do leaves the home list, and the
 * refresh after it briefly re-renders the whole screen (shell included), so the message lives in a module-level store
 * and a remounted <Notice> still shows it until it expires.
 */
let current: string | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(listener => listener());
export function notify(text: string) {
  current = text;
  clearTimeout(timer);
  timer = setTimeout(() => { current = null; emit(); }, 5000);
  emit();
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export default function Notice() {
  const text = useSyncExternalStore(subscribe, () => current, () => null);
  return <div className="v2-notice" role="status" aria-live="polite">{text && <p>{text}</p>}</div>;
}
