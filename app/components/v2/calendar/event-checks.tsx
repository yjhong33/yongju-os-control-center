"use client";
import { useSyncExternalStore } from "react";
import { Check } from "lucide-react";

/*
 * Home "Today" check-offs (user request 2026-11-18): tick a calendar event as done, all-day or timed, to use the
 * schedule as a to-do list. Nothing goes to Google Calendar.
 * Since CAL-CHECK-01 (2026-11-20) the server keeps them (GET/PUT /api/calendar/checks), so every device sees the same
 * ticks. This device keeps a copy ("date|calendarId|eventId" → time, no titles, 30 days) only to show ticks at once;
 * the server's answer replaces it. Ticks made before the server existed are uploaded once (contract
 * docs/contracts/calendar-event-checks.md): each with its own mutation id kept on this device until confirmed.
 */
const KEY = "yj-event-done";
const UPLOAD_KEY = "yj-event-done-upload";   // pending one-time upload: key → clientMutationId
const IMPORTED_KEY = "yj-event-done-imported";
const EVENT = "yj-event-done-change";
type Store = Record<string, number>;
let cache: Store | null = null;
let version = 0;

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);
function readJson<T>(key: string, fallback: T): T { try { const v = JSON.parse(localStorage.getItem(key) ?? "null"); return v && typeof v === "object" ? v as T : fallback; } catch { return fallback; } }
function read(): Store { if (!cache) cache = readJson<Store>(KEY, {}); return cache; }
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
const splitKey = (key: string) => { const parts = key.split("|"); return parts.length === 3 && /^\d{4}-\d{2}-\d{2}$/.test(parts[0]) && parts[1] && parts[2] ? { date: parts[0], calendarId: parts[1], eventId: parts[2] } : null; };

async function put(key: string, done: boolean, clientMutationId = uuid()) {
  const k = splitKey(key); if (!k) throw new Error("invalid_key");
  const r = await fetch("/api/calendar/checks", { method: "PUT", cache: "no-store", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...k, done, clientMutationId }) });
  if (!r.ok) throw Object.assign(new Error("check_failed"), { status: r.status });
}

/** Read the server's ticks for a date range (≤ 62 days) and make them this device's copy for those dates. */
export async function loadEventChecks(from: string, to: string) {
  const r = await fetch(`/api/calendar/checks?from=${from}&to=${to}`, { cache: "no-store", credentials: "same-origin" });
  if (!r.ok) return false;
  const body = await r.json() as { checks?: Array<{ date: string; calendarId: string; eventId: string; checkedAt: number }> };
  const next: Store = Object.fromEntries(Object.entries(read()).filter(([key]) => { const d = key.slice(0, 10); return d < from || d > to; }));
  for (const c of body.checks ?? []) next[eventCheckKey(c.date, c.calendarId, c.eventId)] = c.checkedAt || Date.now();
  // Ticks still waiting for their one-time upload stay visible until it is confirmed.
  for (const key of Object.keys(readJson<Record<string, string>>(UPLOAD_KEY, {}))) if (read()[key]) next[key] = read()[key];
  write(next);
  return true;
}

/** One-time upload of ticks made before the server kept them; safe to call on every visit. */
export async function importLocalEventChecks() {
  try { if (localStorage.getItem(IMPORTED_KEY) === "1") return; } catch { return; }
  const local = read();
  const pending = { ...readJson<Record<string, string>>(UPLOAD_KEY, {}) };
  for (const key of Object.keys(local)) if (!pending[key] && splitKey(key)) pending[key] = uuid();
  try { localStorage.setItem(UPLOAD_KEY, JSON.stringify(pending)); } catch { return; }
  for (const [key, mutationId] of Object.entries(pending)) {
    try { await put(key, true, mutationId); const left = readJson<Record<string, string>>(UPLOAD_KEY, {}); delete left[key]; localStorage.setItem(UPLOAD_KEY, JSON.stringify(left)); }
    catch { return; } // try again on a later visit with the same mutation id
  }
  try { localStorage.setItem(IMPORTED_KEY, "1"); localStorage.removeItem(UPLOAD_KEY); } catch { /* next visit finishes */ }
}

export const eventCheckKey = (date: string, calendarId: string | undefined | null, eventId: string) => `${date}|${calendarId || "primary"}|${eventId}`;
export const subscribeChecks = subscribe;
export const checksVersion = () => version;
export const isEventDone = (key: string) => Boolean(read()[key]);

export function useEventDone(key: string) {
  return useSyncExternalStore(subscribe, () => Boolean(read()[key]), () => false);
}

export function EventCheck({ checkKey, title }: { checkKey: string; title: string }) {
  const done = useEventDone(checkKey);
  const toggle = () => {
    const before = read()[checkKey];
    const next = { ...read() }; if (before) delete next[checkKey]; else next[checkKey] = Date.now(); write(next);
    // Saved on the server for every device; a failure puts the tick back as it was.
    put(checkKey, !before).catch(() => { const back = { ...read() }; if (before) back[checkKey] = before; else delete back[checkKey]; write(back); });
  };
  return <button type="button" className="v2-event-check" aria-pressed={done} aria-label={done ? `Mark not done: ${title}` : `Mark done: ${title}`} onClick={toggle}>
    <span aria-hidden="true">{done && <Check size={12} strokeWidth={3} />}</span>
  </button>;
}
