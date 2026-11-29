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
    const [insights, view, project] = await Promise.all([
      thirtyDaysApi.insights(id), thirtyDaysApi.day(id),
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
