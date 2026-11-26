"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createProjectExecutionSource } from "@/lib/integrations/project-execution.mjs";

export type ExecutionItem = { id: string; kind?: string; periodStart?: string | null; progress?: { done: number; total: number } | null; title: string; status: string; description?: string | null; goalId?: string | null; nextAction: string | null; plannedOn: string | null; targetDate?: string | null; archivedAt?: string | null; pinned?: boolean; version: string };
type Snapshot = { state: "idle" | "loading" | "ready" | "unavailable" | "failed"; items: Record<string, ExecutionItem> };

let snapshot: Snapshot = { state: "idle", items: {} };
const listeners = new Set<() => void>();
const emit = (next: Snapshot) => { snapshot = next; listeners.forEach(l => l()); };
const source = createProjectExecutionSource();

/** One GET /api/projects per page, shared by rows, home and panels. `refresh()` after a save. */
export function refreshProjects() {
  if (snapshot.state === "idle") emit({ ...snapshot, state: "loading" });
  return source.list().then(
    (items: ExecutionItem[] | null) => emit(items ? { state: "ready", items: Object.fromEntries(items.map(i => [i.id, i])) } : { state: "unavailable", items: {} }),
    () => emit({ state: "failed", items: snapshot.items }),
  );
}

/** Start the first read before a destination mounts, without refreshing already-ready page data. */
export function warmProjects() {
  if (snapshot.state === "idle" || snapshot.state === "failed") return refreshProjects();
  return Promise.resolve();
}

export function putProject(item: ExecutionItem) {
  emit({ ...snapshot, items: { ...snapshot.items, [item.id]: item } });
}

export function useProjects() {
  const value = useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, () => snapshot, () => snapshot);
  useEffect(() => { if (snapshot.state === "idle") void refreshProjects(); }, []);
  return value;
}

export { source as projectExecutionSource };
