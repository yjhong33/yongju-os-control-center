"use client";
import { useSyncExternalStore } from "react";

/**
 * Settings preferences (2026-11-22, user: "Settings should hold things a user actually sets, not developer status").
 * Kept on this device (localStorage "yj-prefs"), like Dark mode ("yj-theme"): text size and motion are per-device on iOS
 * too. Account-wide storage is proposed in docs/contracts/settings-preferences.md (Codex).
 * Text size and motion are applied to <html> before first paint by app/layout.tsx (THEME_BOOT) and again on change here.
 */
export type TextSize = "default" | "large"; // "small" retired 2026-11-24 (not tuned); a saved "small" reads as default
export type StartScreen = "home" | "calendar" | "attention" | "projects" | "30days";
export type CalendarDefault = "month" | "week" | "day";
/** displayName: the name in the header next to the app icon (null = the default "Yongju Hong", "" = icon only).
 *  english (2026-11-24): off = Settings and dates in Korean (default in both apps); on = English as before. Stored under
 *  "english", only when the person flips the switch: an earlier build saved "englishFirst" with every other setting, so that
 *  old key is ignored. */
export type WeekStart = "mon" | "sun";
/** weekStart (2026-11-28, user: "default to Sunday"): Sunday unless the person picked Monday. Stored as "weekFirst", only
 *  when picked: every earlier save wrote weekStart "mon" along with any other setting, so that old key is ignored. */
/** mail (2026-11-25, user: "start without Mail; add it when wanted"): the Mail tab, Home's mail section and the Gmail check.
 *  Off by default in the friends' build, on in the personal app. */
export type Prefs = { weekStart: WeekStart; textSize: TextSize; reduceMotion: boolean; startScreen: StartScreen; calendarView: CalendarDefault; displayName: string | null; english: boolean; mail: boolean };

export const DEFAULT_PREFS: Prefs = { weekStart: "sun", textSize: "default", reduceMotion: false, startScreen: "home", calendarView: "month", displayName: null, english: false, mail: __APP_EDITION__ !== "friends" };
export const DEFAULT_NAME = __APP_EDITION__ === "friends" ? "30 Days" : "Yongju Hong";
export const NAME_MAX = 24;
/** The header name to show ("" hides it). */
export const shownName = (p: Prefs) => p.displayName ?? DEFAULT_NAME;
const KEY = "yj-prefs";
const CHANGED = "yj-prefs-changed";

export const START_SCREENS: Array<{ id: StartScreen; label: string; href: string }> = [
  { id: "home", label: "Home", href: "/" },
  { id: "calendar", label: "Calendar", href: "/calendar" },
  { id: "attention", label: "Attention", href: "/attention" },
  { id: "projects", label: "Projects", href: "/projects" },
  { id: "30days", label: "30 Days", href: "/projects/30days" },
];
const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T) => (allowed as readonly unknown[]).includes(value) ? value as T : fallback;

function parse(raw: string | null): Prefs {
  let v: Record<string, unknown> = {};
  try { const parsed = JSON.parse(raw ?? "{}"); if (parsed && typeof parsed === "object") v = parsed as Record<string, unknown>; } catch { /* defaults */ }
  return {
    weekStart: pick(v.weekFirst, ["mon", "sun"] as const, DEFAULT_PREFS.weekStart),
    textSize: pick(v.textSize, ["default", "large"] as const, DEFAULT_PREFS.textSize),
    reduceMotion: v.reduceMotion === true,
    startScreen: pick(v.startScreen, START_SCREENS.map(s => s.id), DEFAULT_PREFS.startScreen),
    calendarView: pick(v.calendarView, ["month", "week", "day"] as const, DEFAULT_PREFS.calendarView),
    displayName: typeof v.displayName === "string" ? v.displayName.trim().slice(0, NAME_MAX) : null,
    english: typeof v.english === "boolean" ? v.english : DEFAULT_PREFS.english,
    mail: typeof v.mail === "boolean" ? v.mail : DEFAULT_PREFS.mail,
  };
}

let cache: Prefs | null = null;
let cacheRaw: string | null = null;
/** Current preferences (defaults on the server, in private mode or with nothing saved). */
export function readPrefs(): Prefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* defaults */ }
  if (!cache || raw !== cacheRaw) { cache = parse(raw); cacheRaw = raw; }
  return cache;
}

export function applyPrefs(p: Prefs) {
  const root = document.documentElement;
  if (p.textSize === "default") delete root.dataset.text; else root.dataset.text = p.textSize;
  if (p.reduceMotion) root.dataset.motion = "reduce"; else delete root.dataset.motion;
  if (p.mail) delete root.dataset.mail; else root.dataset.mail = "off";
  if (/Android/i.test(navigator.userAgent)) root.dataset.os = "android";
}

export function setPref<K extends keyof Prefs>(key: K, value: Prefs[K]) {
  const next = { ...readPrefs(), [key]: value };
  let saved: Record<string, unknown> = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}; } catch { /* nothing saved */ }
  const { weekStart, ...rest } = next;
  const raw = JSON.stringify({ ...rest, ...(key === "weekStart" ? { weekFirst: weekStart } : "weekFirst" in saved ? { weekFirst: saved.weekFirst } : {}) });
  try { localStorage.setItem(KEY, raw); } catch { /* private mode: this visit only */ }
  cache = next; cacheRaw = raw;
  applyPrefs(next);
  window.dispatchEvent(new Event(CHANGED));
}

function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => { if (event.key === KEY) { applyPrefs(readPrefs()); listener(); } };
  window.addEventListener(CHANGED, listener); window.addEventListener("storage", onStorage);
  return () => { window.removeEventListener(CHANGED, listener); window.removeEventListener("storage", onStorage); };
}
export function usePrefs(): Prefs { return useSyncExternalStore(subscribe, readPrefs, () => DEFAULT_PREFS); }

/** Settings language (2026-11-23): `t("English", "한국어")` picks by the English-dominant switch. */
export type Translate = (en: string, ko: string) => string;
export function useT(): Translate { const english = usePrefs().english; return (en, ko) => english ? en : ko; }
/** One word for a connection value (useCalendarValue / useGmailValue) in the chosen language. */
export const connectionWord = (value: string, t: Translate) => ({ On: t("On", "켜짐"), Off: t("Off", "꺼짐"), Reconnect: t("Reconnect", "다시 연결"), Unavailable: t("Unavailable", "사용 불가") } as Record<string, string>)[value] ?? value;

const STARTED = "yj-started";
/** Marks this app session as started (any first page). The start-screen choice applies only to a cold open of "/". */
export function markStarted() { try { sessionStorage.setItem(STARTED, "1"); } catch { /* ignore */ } }
/**
 * Where a cold open of "/" should go instead of Home, or null. Consumed once per session: tapping Home later, a reload or
 * a link to "/" with a query or hash always shows Home.
 */
export function takeStartTarget(): string | null {
  if (typeof window === "undefined") return null;
  try {
    if (sessionStorage.getItem(STARTED)) return null;
    sessionStorage.setItem(STARTED, "1");
  } catch { return null; }
  const { pathname, search, hash } = window.location;
  if (pathname !== "/" || search || hash) return null;
  const target = START_SCREENS.find(s => s.id === readPrefs().startScreen);
  return target && target.href !== "/" ? target.href : null;
}
