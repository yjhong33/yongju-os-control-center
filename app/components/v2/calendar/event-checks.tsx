"use client";
import { useSyncExternalStore } from "react";
import { Check } from "lucide-react";

/*
 * Home "Today" check-offs (user request 2026-11-18): tick a calendar event as done today, all-day or timed, to use the
 * schedule as a to-do list. Nothing goes to Google Calendar. Kept on this device only (localStorage), as
 * "date|calendarId|eventId" keys — no titles — and pruned after 30 days. A server ledger can replace this later.
 */
const KEY = "yj-event-done";
const EVENT = "yj-event-done-change";
type Store = Record<string, number>;
let cache: Store | null = null;
let version = 0;

function read(): Store {
  if (cache) return cache;
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}"); cache = v && typeof v === "object" ? v as Store : {}; } catch { cache = {}; }
  return cache;
}
function write(next: Store) {
  const cutoff = Date.now() - 30 * 86_400_000;
  cache = Object.fromEntries(Object.entries(next).filter(([, at]) => at > cutoff));
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* still works for this visit */ }
  version += 1;
  window.dispatchEvent(new Event(EVENT));
}
const subscribe = (listener: () => void) => {
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; version += 1; listener(); } };
  window.addEventListener(EVENT, listener); window.addEventListener("storage", onStorage);
  return () => { window.removeEventListener(EVENT, listener); window.removeEventListener("storage", onStorage); };
};

export const eventCheckKey = (date: string, calendarId: string | undefined | null, eventId: string) => `${date}|${calendarId || "primary"}|${eventId}`;

export const subscribeChecks = subscribe;
export const checksVersion = () => version;
export const isEventDone = (key: string) => Boolean(read()[key]);

export function useEventDone(key: string) {
  return useSyncExternalStore(subscribe, () => Boolean(read()[key]), () => false);
}

export function EventCheck({ checkKey, title }: { checkKey: string; title: string }) {
  const done = useEventDone(checkKey);
  const toggle = () => { const next = { ...read() }; if (next[checkKey]) delete next[checkKey]; else next[checkKey] = Date.now(); write(next); };
  return <button type="button" className="v2-event-check" aria-pressed={done} aria-label={done ? `Mark not done: ${title}` : `Mark done: ${title}`} onClick={toggle}>
    <span aria-hidden="true">{done && <Check size={12} strokeWidth={3} />}</span>
  </button>;
}
