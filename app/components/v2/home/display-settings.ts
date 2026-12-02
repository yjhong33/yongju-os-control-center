"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { LucideIcon } from "lucide-react";
import { ProjectGlyphs } from "../project/project-glyphs";

/**
 * Account display settings (UX-18, Codex contract docs/contracts/ux-18-home-projects.md): Home section order, the order
 * of project cards in Next Actions and each project's icon/colour preset. One GET per page, shared by Home, the Home
 * editor and the project forms. Saving is a whole-document PUT with the version (CAS).
 *
 * Nothing is kept only in this browser: when the route isn't there yet (404) or its table isn't migrated (503
 * schema_required), the screens fall back to the default order and a stable colour per project, and every Save says it
 * isn't available instead of pretending to store anything.
 */
export const SECTION_KEYS = ["today", "next-actions", "needs-attention"] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];
export const SECTION_LABEL: Record<SectionKey, string> = { today: "Today", "next-actions": "Projects", "needs-attention": "Needs Attention" };
export const SECTION_LABEL_KO: Record<SectionKey, string> = { today: "오늘 일정", "next-actions": "프로젝트", "needs-attention": "확인할 메일" };
// Ten icons (2026-11-23, user request): the project form shows them in a row that scrolls sideways.
export const ICON_PRESETS = ["folder", "briefcase", "book", "flask", "target", "sprout", "heart", "dumbbell", "lightbulb", "plane"] as const;
const STORED_COLOR_PRESETS = ["blue", "green", "amber", "violet", "rose"] as const;
export const COLOR_PRESETS = ["blue", "green", "amber", "violet"] as const;
export const visibleColor = (color:ColorPreset):ColorPreset => color === "rose" ? "amber" : color;
export type IconPreset = (typeof ICON_PRESETS)[number];
export type ColorPreset = (typeof STORED_COLOR_PRESETS)[number];
export type Appearance = { iconPreset: IconPreset | null; colorPreset: ColorPreset | null };
export type DisplaySettings = { version: number; sectionOrder: SectionKey[]; projectOrder: string[]; projectAppearance: Record<string, Appearance> };

export const ICONS: Record<IconPreset, { icon: LucideIcon; label: string }> = {
  folder: { icon: ProjectGlyphs.folder, label: "Folder" }, briefcase: { icon: ProjectGlyphs.briefcase, label: "Briefcase" }, book: { icon: ProjectGlyphs.book, label: "Book" },
  flask: { icon: ProjectGlyphs.flask, label: "Flask" }, target: { icon: ProjectGlyphs.target, label: "Target" },
  sprout: { icon: ProjectGlyphs.sprout, label: "Sprout" }, heart: { icon: ProjectGlyphs.heart, label: "Health" }, dumbbell: { icon: ProjectGlyphs.dumbbell, label: "Fitness" },
  lightbulb: { icon: ProjectGlyphs.lightbulb, label: "Idea" }, plane: { icon: ProjectGlyphs.plane, label: "Travel" },
};
/** Colour names as shown to people (the stored enum stays the contract's). */
export const COLORS: Record<ColorPreset, string> = { blue: "Mist", green: "Moss", amber: "Sand", violet: "Stone", rose: "Sand" };

type Phase = "idle" | "loading" | "ready" | "missing" | "schema_required" | "failed";
type Snapshot = { phase: Phase; item: DisplaySettings | null; code?: string };
let snapshot: Snapshot = { phase: "idle", item: null };
const listeners = new Set<() => void>();
const emit = (next: Snapshot) => { snapshot = next; listeners.forEach(l => l()); };

export class DisplaySettingsError extends Error { constructor(public code: string, public status: number) { super(code); } }
const ENDPOINT = "/api/display-settings";

export function refreshDisplaySettings() {
  if (snapshot.phase === "idle") emit({ ...snapshot, phase: "loading" });
  return fetch(ENDPOINT, { cache: "no-store", credentials: "same-origin" }).then(async r => {
    const body = await r.json().catch(() => null) as { ok?: boolean; item?: DisplaySettings; code?: string } | null;
    if (r.ok && body?.ok && body.item) return emit({ phase: "ready", item: body.item });
    // Keep a previously loaded document on a later failure; only the phase says it couldn't be refreshed.
    emit({ phase: r.status === 404 ? "missing" : body?.code === "schema_required" ? "schema_required" : "failed", item: snapshot.item, code: body?.code });
  }, () => emit({ phase: "failed", item: snapshot.item }));
}

/** Start the first read on navigation intent without replacing a ready or explicitly unavailable snapshot. */
export function warmDisplaySettings() {
  if (snapshot.phase === "idle" || snapshot.phase === "failed") return refreshDisplaySettings();
  return Promise.resolve();
}

/** The current shared snapshot (for code that just awaited refreshDisplaySettings). */
export const readDisplaySettings = () => snapshot;

export function useDisplaySettings() {
  const value = useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, () => snapshot, () => snapshot);
  useEffect(() => { if (snapshot.phase === "idle") void refreshDisplaySettings(); }, []);
  return value;
}

/** Whole-document save (or `reset`). Resolves with the stored document; never updates the screen before the server says so. */
export async function saveDisplaySettings(body: { expectedVersion: number; sectionOrder?: SectionKey[]; projectOrder?: string[]; projectAppearance?: Record<string, Appearance>; reset?: true }) {
  const r = await fetch(ENDPOINT, { method: "PUT", cache: "no-store", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const payload = await r.json().catch(() => null) as { ok?: boolean; item?: DisplaySettings; code?: string } | null;
  if (!r.ok || !payload?.ok || !payload.item) throw new DisplaySettingsError(r.status === 404 ? "route_missing" : r.status === 401 ? "unauthenticated" : payload?.code ?? "storage_unavailable", r.status);
  emit({ phase: "ready", item: payload.item });
  return payload.item;
}

export const SAVE_ERROR: Record<string, string> = {
  version_conflict: "This changed on another device first. Reload to see the latest order, then edit again.",
  invalid_contract: "The project list changed while you were editing. Reload and try again.",
  unauthenticated: "Your session ended. Sign in again, then save.",
  route_missing: "Saving your layout isn’t available yet.",
  schema_required: "Saving your layout isn’t available yet.",
  storage_unavailable: "Couldn’t save. Your edit is still here — try again.",
};
export const unavailableReason = (phase: Phase) => phase === "missing" || phase === "schema_required" ? "Saving your layout isn’t available yet, so Home uses the default order."
  : phase === "failed" ? "Couldn’t load your saved layout, so Home uses the default order." : null;

/** Stable fallback colour while the server's own default isn't available (a hash of the id, not the title or module). */
export function fallbackColor(id: string): ColorPreset {
  let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return STORED_COLOR_PRESETS[h % STORED_COLOR_PRESETS.length];
}
export function appearanceFor(settings: DisplaySettings | null, id: string): { icon: IconPreset; color: ColorPreset } {
  const a = settings?.projectAppearance?.[id];
  let hash = 0; for (const c of id) hash = (Math.imul(hash, 31) + c.charCodeAt(0)) >>> 0;
  return { icon: a?.iconPreset ?? ICON_PRESETS[hash % ICON_PRESETS.length], color: a?.colorPreset ?? fallbackColor(id) };
}

/** Saved order first (ids that still exist), then anything new in its incoming order. */
export function applyOrder<T extends { id: string }>(items: T[], order: string[] | undefined): T[] {
  if (!order?.length) return items;
  const at = new Map(order.map((id, i) => [id, i]));
  return items.map((item, i) => ({ item, i })).sort((a, b) => (at.get(a.item.id) ?? 1e6 + a.i) - (at.get(b.item.id) ?? 1e6 + b.i)).map(x => x.item);
}
export function sectionOrder(settings: DisplaySettings | null): SectionKey[] {
  const order = settings?.sectionOrder?.filter((k): k is SectionKey => (SECTION_KEYS as readonly string[]).includes(k)) ?? [];
  return order.length === SECTION_KEYS.length ? order : [...SECTION_KEYS];
}
