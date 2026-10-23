"use client";

import { useEffect, useSyncExternalStore } from "react";
import { BookOpen, Briefcase, FlaskConical, Folder, Target, type LucideIcon } from "lucide-react";

/**
 * Account display settings (UX-18, docs/contracts/ux-18-home-projects.md): Home section order, project order and each
 * project's icon/colour preset. One GET per page, shared like project-store. Saving only succeeds when the server says so —
 * nothing is kept in the browser instead. 404 (route not deployed) and 503 schema_required (table not applied yet) are
 * "waiting for the server": Home keeps its default order and editing is disabled with that reason.
 */
export type SectionKey = "today" | "next-actions" | "needs-attention";
export type IconPreset = "folder" | "briefcase" | "book" | "flask" | "target";
export type ColorPreset = "blue" | "green" | "amber" | "violet" | "rose";
export type Appearance = { iconPreset: IconPreset | null; colorPreset: ColorPreset | null };
export type DisplaySettings = { version: number; sectionOrder: SectionKey[]; projectOrder: string[]; projectAppearance: Record<string, Appearance> };
type Snapshot =
  | { state: "idle" | "loading" }
  | { state: "ready"; item: DisplaySettings }
  | { state: "waiting"; code: "schema_required" | "route_missing" }
  | { state: "failed"; code: string };

export const DEFAULT_SECTIONS: SectionKey[] = ["today", "next-actions", "needs-attention"];
export const ICON_PRESETS: IconPreset[] = ["folder", "briefcase", "book", "flask", "target"];
export const COLOR_PRESETS: ColorPreset[] = ["blue", "green", "amber", "violet", "rose"];
export const SECTION_LABEL: Record<SectionKey, string> = { today: "Today", "next-actions": "Next Actions", "needs-attention": "Needs Attention" };
export const ICON_LABEL: Record<IconPreset, string> = { folder: "Folder", briefcase: "Briefcase", book: "Book", flask: "Flask", target: "Target" };
export const COLOR_LABEL: Record<ColorPreset, string> = { blue: "Blue", green: "Green", amber: "Amber", violet: "Violet", rose: "Rose" };
export const PRESET_ICON: Record<IconPreset, LucideIcon> = { folder: Folder, briefcase: Briefcase, book: BookOpen, flask: FlaskConical, target: Target };

/** Same stable default as the server (project id hash → colour, folder icon). Display only; never saved from here. */
export function defaultAppearance(projectId: string): { iconPreset: IconPreset; colorPreset: ColorPreset } {
  let hash = 0;
  for (const c of projectId) hash = (Math.imul(hash, 31) + c.charCodeAt(0)) >>> 0;
  return { iconPreset: "folder", colorPreset: COLOR_PRESETS[hash % COLOR_PRESETS.length] };
}

let snapshot: Snapshot = { state: "idle" };
let inFlight: Promise<boolean> | null = null;
let readGeneration = 0;
const listeners = new Set<() => void>();
const emit = (next: Snapshot) => { snapshot = next; listeners.forEach(l => l()); };

export class DisplaySettingsError extends Error { constructor(public code: string, public status: number) { super(code); } }

async function call(init?: RequestInit) {
  const r = await fetch("/api/display-settings", { cache: "no-store", credentials: "same-origin", redirect: "error", ...init, headers: init?.body ? { "content-type": "application/json" } : undefined });
  const body = await r.json().catch(() => null) as { ok?: boolean; item?: DisplaySettings; code?: string } | null;
  // The contract defines no 404 for this route, so a 404 means the deployed server doesn't have it yet.
  if (r.status === 404) throw new DisplaySettingsError("route_missing", 404);
  if (!r.ok || !body?.ok || !body.item) throw new DisplaySettingsError(body?.code ?? (r.status === 401 ? "unauthenticated" : "storage_unavailable"), r.status);
  return body.item;
}
const settle = (error: unknown): Snapshot => {
  const code = error instanceof DisplaySettingsError ? error.code : "storage_unavailable";
  return code === "schema_required" || code === "route_missing" ? { state: "waiting", code } : { state: "failed", code };
};

export function refreshDisplaySettings() {
  if (inFlight) return inFlight;
  const generation = readGeneration;
  if (snapshot.state === "idle") emit({ state: "loading" });
  inFlight = call().then(item => {
    if (generation === readGeneration) emit({ state: "ready", item });
    return true;
  }, error => {
    if (generation === readGeneration && (snapshot.state !== "ready" || error instanceof DisplaySettingsError && error.code === "unauthenticated")) emit(settle(error));
    return false;
  }).finally(() => { inFlight = null; });
  return inFlight;
}

/** Full replacement with CAS. On success the store holds the server's answer; on failure the stored settings are untouched. */
export async function saveDisplaySettings(next: Omit<DisplaySettings, "version">, expectedVersion: number) {
  readGeneration++;
  const item = await call({ method: "PUT", body: JSON.stringify({ expectedVersion, sectionOrder: next.sectionOrder, projectOrder: next.projectOrder, projectAppearance: next.projectAppearance }) });
  emit({ state: "ready", item });
  return item;
}
export async function resetDisplaySettings(expectedVersion: number) {
  readGeneration++;
  const item = await call({ method: "PUT", body: JSON.stringify({ reset: true, expectedVersion }) });
  emit({ state: "ready", item });
  return item;
}

export function useDisplaySettings() {
  const value = useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, () => snapshot, () => snapshot);
  useEffect(() => {
    if (snapshot.state === "idle") void refreshDisplaySettings();
    const refresh = () => { void refreshDisplaySettings(); };
    const foreground = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener("yongju-private-refresh", refresh);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", foreground);
    return () => {
      window.removeEventListener("yongju-private-refresh", refresh);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", foreground);
    };
  }, []);
  return value;
}

/** Effective icon/colour for a project: saved value, else the stable default. */
export function appearanceOf(settings: Snapshot, projectId: string) {
  const fallback = defaultAppearance(projectId);
  const saved = settings.state === "ready" ? settings.item.projectAppearance[projectId] : undefined;
  return { iconPreset: saved?.iconPreset ?? fallback.iconPreset, colorPreset: saved?.colorPreset ?? fallback.colorPreset };
}

/** Projects in the saved order; ids the settings don't know yet keep their incoming order at the end. */
export function orderProjects<T extends { id: string }>(projects: T[], settings: Snapshot): T[] {
  if (settings.state !== "ready") return projects;
  const rank = new Map(settings.item.projectOrder.map((id, i) => [id, i]));
  return projects.map((p, i) => ({ p, i })).sort((a, b) => (rank.get(a.p.id) ?? 1e6 + a.i) - (rank.get(b.p.id) ?? 1e6 + b.i)).map(x => x.p);
}

export const DISPLAY_ERROR: Record<string, string> = {
  version_conflict: "Your Home layout changed elsewhere, or a project was added or archived. Reload the latest layout, then try again.",
  invalid_contract: "The server didn’t accept this layout. Reload the latest layout and try again.",
  unauthenticated: "Your session ended. Sign in again, then save.",
  storage_unavailable: "Couldn’t save right now. Your Home is unchanged. Try again shortly.",
  schema_required: "Home editing is being prepared. Your projects are safe; the default order is shown for now.",
  route_missing: "Saving the Home layout isn’t available yet: this server version doesn’t have it. Home uses the default order until then.",
};
export const displayErrorText = (code: string) => DISPLAY_ERROR[code] ?? DISPLAY_ERROR.storage_unavailable;
