"use client";
import { thirtyDaysApi, type ThirtyDayView } from "../components/v2/personal-os/thirty-days-data";
import { weekStartOf } from "@/lib/integrations/weekly-concept.mjs";
import { kstToday } from "@/lib/personal-os/model.mjs";

/**
 * My page's reads, kept for this tab (2026-11-29, user: "badges appear late and push the page down; load ahead from the
 * other screens"). The same rule as the app's other session memory (private-read.tsx, user decision 2026-11-17): the
 * last answer stays in this tab's memory only — never in storage — for 5 minutes, so My page opens with it at once while
 * a fresh read runs. The dock warms it when the browser is idle and when My page is about to be opened; the reads are
 * this app's own records (profile, weather place, this week's theme, the 30 Days day), no provider calls.
 */
export type AvatarStyle = "initial" | "sprout" | "photo";
export type Profile = { displayName: string | null; bio: string | null; avatarColor: string; joinedAt: number | null; avatarStyle?: AvatarStyle; photoVersion?: number | null };
export type Progress = { view: ThirtyDayView; reflections: number } | null;
export type Place = { label: string; latitude: number; longitude: number; version: number } | null;
type Snapshot = { profile?: Profile; place?: Place; weekTitle?: string | null; progress?: Progress; at: number };

const KEEP_MS = 5 * 60_000;
let memo: Snapshot = { at: 0 };
let inFlight: Promise<void> | null = null;

export async function readJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { credentials: "same-origin", cache: "no-store", ...init });
  if (!response.ok) throw Object.assign(new Error(String(response.status)), { status: response.status });
  return response.json() as Promise<T>;
}

/** What this tab last read (or nothing after 5 minutes). */
export function profileMemo(): Omit<Snapshot, "at"> {
  if (Date.now() - memo.at > KEEP_MS) memo = { at: 0 };
  return memo;
}
export function rememberProfile(patch: Omit<Snapshot, "at">) { memo = { ...memo, ...patch, at: Date.now() }; }

export const readProfile = () => readJson<{ profile: Profile }>("/api/profile").then(d => { rememberProfile({ profile: d.profile }); return d.profile; });
export const readPlace = () => readJson<{ location?: Place }>("/api/weather/location").then(d => { rememberProfile({ place: d.location ?? null }); return d.location ?? null; });
export const readWeekTitle = () => readJson<{ item?: { title?: string } | null }>(`/api/weekly-concepts?weekStart=${encodeURIComponent(weekStartOf(kstToday()))}`)
  .then(d => { const title = d.item?.title ?? null; rememberProfile({ weekTitle: title }); return title; });
export async function readProgress(): Promise<Progress> {
  try {
    const active = await thirtyDaysApi.active();
    const [view, notes] = await Promise.all([thirtyDaysApi.day(active.experiment.id, undefined, 4), thirtyDaysApi.reflections(active.experiment.id).catch(() => ({ reflections: [] }))]);
    const progress = { view, reflections: notes.reflections.length };
    rememberProfile({ progress });
    return progress;
  } catch { rememberProfile({ progress: null }); return null; }
}

/** Read everything ahead, once at a time, unless a fresh copy is already here. */
export function warmProfile(): Promise<void> {
  if (memo.at && Date.now() - memo.at < 60_000 && memo.profile && memo.progress !== undefined) return Promise.resolve();
  inFlight ??= Promise.allSettled([readProfile(), readPlace(), readWeekTitle(), readProgress()]).then(() => undefined).finally(() => { inFlight = null; });
  return inFlight;
}
