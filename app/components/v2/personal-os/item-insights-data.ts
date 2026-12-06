"use client";
import { thirtyDaysApi, type ThirtyDaysInsightsResponse, type ThirtyDayView } from "./thirty-days-data";

/**
 * 현황 보기's reads for one challenge, kept for this tab (2026-11-29, user: "load ahead so screens don't fill in late").
 * Started as soon as a habit's ⋮ (or a 항목별 달성률 row) is touched, so the page usually opens complete. Same session-memory
 * rule as private-read.tsx: this tab's memory only, 5 minutes.
 */
export type ChallengeRead = { id: string; insights: ThirtyDaysInsightsResponse; view: ThirtyDayView; title: string | null };
const KEEP_MS = 5 * 60_000;
const memo = new Map<string, { data: ChallengeRead; at: number }>();
const flight = new Map<string, Promise<ChallengeRead>>();

export function rememberedChallenge(projectId: string): ChallengeRead | null {
  const hit = memo.get(projectId);
  return hit && Date.now() - hit.at < KEEP_MS ? hit.data : null;
}
/** A fresh read, unless one is running (joined) or one finished in the last 10 seconds (that one is fresh enough). */
export function readChallenge(projectId: string): Promise<ChallengeRead> {
  const running = flight.get(projectId);
  if (running) return running;
  const hit = memo.get(projectId);
  if (hit && Date.now() - hit.at < 10_000) return Promise.resolve(hit.data);
  const task = (async () => {
    const id = projectId || (await thirtyDaysApi.active()).experiment.id;
    // After a period ends, today is outside it and the day read is refused (422); read its last day instead (2026-12-06).
    const insightsRead = thirtyDaysApi.insights(id);
    const dayRead = thirtyDaysApi.day(id).catch(async (error: { status?: number }) => {
      const last = error?.status === 422 ? (await insightsRead).daily?.at(-1)?.date : undefined;
      if (!last) throw error;
      return thirtyDaysApi.day(id, last);
    });
    const [insights, view, project] = await Promise.all([
      insightsRead, dayRead,
      fetch(`/api/projects/${encodeURIComponent(id)}`, { credentials: "same-origin", cache: "no-store" }).then(r => (r.ok ? r.json() : null)).catch(() => null) as Promise<{ item?: { title?: string } } | null>,
    ]);
    const data = { id, insights, view, title: project?.item?.title ?? null };
    memo.set(projectId, { data, at: Date.now() }); if (id !== projectId) memo.set(id, { data, at: Date.now() });
    return data;
  })().finally(() => flight.delete(projectId));
  flight.set(projectId, task);
  return task;
}
/** Warm it unless a copy under a minute old is already here. */
export function warmChallenge(projectId: string) {
  const hit = memo.get(projectId);
  if (hit && Date.now() - hit.at < 60_000) return;
  void readChallenge(projectId).catch(() => undefined);
}
export function forgetChallenge(projectId: string) { memo.delete(projectId); }

/**
 * Back to exactly where you were (2026-11-29, user: "back should return to the previous screen, not detour through the
 * project"). Opening 현황 remembers the address and scroll position it was opened from; going back, that screen opens on
 * the same tab and scrolls to the same place, and 현황's back button is named after it.
 */
export const cameFrom: { href: string | null; y: number; at: number } = { href: null, y: 0, at: 0 };
export function rememberReturn() {
  if (typeof window === "undefined") return;
  cameFrom.href = window.location.pathname + window.location.search; cameFrom.y = window.scrollY; cameFrom.at = Date.now();
}
/** The scroll position to restore on this address, once. */
export function takeReturnScroll(): number | null {
  if (typeof window === "undefined" || !cameFrom.href || Date.now() - cameFrom.at > 10 * 60_000) return null;
  if (cameFrom.href !== window.location.pathname + window.location.search) return null;
  const y = cameFrom.y; cameFrom.href = null; return y;
}
