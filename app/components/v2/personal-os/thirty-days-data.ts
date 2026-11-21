export type ThirtyDayItem = { id: string; label: string; sortOrder: number; done: boolean; weekdays?: number };
/** Every item on the list that day, including ones not counted on that weekday (for editing; 2026-11-21). */
export type ThirtyDayListItem = { id: string; label: string; sortOrder: number; weekdays: number; scheduled: boolean };
// Weekdays an item counts on: bitmask Mon=1 … Sun=64 (server: lib/personal-os/thirty-days.mjs).
export const EVERY_DAY = 127, WEEKDAYS_ONLY = 31, WEEKEND_ONLY = 96;

export type ThirtyDayCell = { date: string; rate: number | null; isToday: boolean; isFuture: boolean };
export type ThirtyDayHistory = { itemId: string; label: string; days: ("done" | "missed" | "pending" | "na")[] };
export type ThirtyDayView = {
  experiment: { id: string; title: string; startDate: string; endDate: string; dayNumber: number; totalDays: number };
  date: string;
  items: ThirtyDayItem[];
  listItems?: ThirtyDayListItem[];
  summary: { cumulativeRate: number; longestStreak: number };
  weekly: { weekStart: string; kept: boolean | null };
  calendar: ThirtyDayCell[];
  history: ThirtyDayHistory[];
  reflection: { body: string; updatedAt: number | null };
};
export type ThirtyDayActive = { experiment: ThirtyDayView["experiment"]; date: string };
type RequestOptions = { method?: string; body?: unknown };

async function request<T>(path: string, { method = "GET", body }: RequestOptions = {}): Promise<T> {
  const response = await fetch(`/api/life/30days/${path}`, {
    method, credentials: "same-origin", cache: "no-store",
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const result = await response.json().catch(() => null) as (T & { error?: { code?: string; message?: string } }) | null;
  if (!response.ok) {
    const error = new Error(result?.error?.message ?? "The request could not be completed.") as Error & { status: number; code: string };
    error.status = response.status; error.code = result?.error?.code ?? "request_failed";
    throw error;
  }
  return result as T;
}

export const mutationId = () => crypto.randomUUID();

/** Experiment period change: existing `PATCH /api/life/projects/:id` (docs/contracts/personal-os.md). Records are kept. */
async function updatePeriod(projectId: string, periodStart: string, periodEnd: string, clientMutationId = mutationId()) {
  const response = await fetch(`/api/life/projects/${encodeURIComponent(projectId)}`, {
    method: "PATCH", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ periodStart, periodEnd, clientMutationId }),
  });
  const result = await response.json().catch(() => null) as { periodStart?: string; periodEnd?: string; error?: { message?: string; code?: string } } | null;
  if (!response.ok) {
    const error = new Error(result?.error?.message ?? "The period could not be saved.") as Error & { status: number; code: string };
    error.status = response.status; error.code = result?.error?.code ?? "request_failed";
    throw error;
  }
  return result as { id: string; periodStart: string; periodEnd: string };
}

/** The day endpoint accepts dates from 3 days before the start through the end; keep requests inside that window. */
export const clampToPeriod = (date: string, startDate: string, endDate: string, addDays: (d: string, n: number) => string) => {
  const min = addDays(startDate, -3);
  return date < min ? startDate : date > endDate ? endDate : date;
};
const enc = (value: string) => encodeURIComponent(value);
export const thirtyDaysApi = {
  active: () => request<ThirtyDayActive>("active"),
  bootstrap: () => fetch("/api/life/personal-os/bootstrap", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientMutationId: mutationId() }) }).then(async response => {
    const data = await response.json() as { projectId?: string; error?: { message?: string } };
    if (!response.ok || !data.projectId) { const error = new Error(data.error?.message ?? "The project could not be prepared.") as Error & { status: number }; error.status = response.status; throw error; }
    return data.projectId;
  }),
  // historyDays (4–14, 30D-READ-01): how many days history[].days covers, ending at the date; default 4.
  day: (projectId: string, date?: string, historyDays?: number) => {
    const q = new URLSearchParams(); if (date) q.set("date", date); if (historyDays) q.set("historyDays", String(historyDays));
    return request<ThirtyDayView>(`projects/${enc(projectId)}/day${q.size ? `?${q}` : ""}`);
  },
  /** Every written day reflection in a range (newest first); defaults to the experiment period (30D-READ-01). */
  reflections: (projectId: string, from?: string, to?: string) => {
    const q = new URLSearchParams(); if (from) q.set("from", from); if (to) q.set("to", to);
    return request<{ reflections: Array<{ date: string; dayNumber: number; body: string; updatedAt: number }> }>(`projects/${enc(projectId)}/reflections${q.size ? `?${q}` : ""}`);
  },
  addItem: (projectId: string, label: string, clientMutationId = mutationId(), weekdays?: number) => request<ThirtyDayItem>(`projects/${enc(projectId)}/items`, { method: "POST", body: { label, ...(weekdays !== undefined && weekdays !== EVERY_DAY ? { weekdays } : {}), clientMutationId } }),
  updateItem: (id: string, patch: { label?: string; sort_order?: number; weekdays?: number }, clientMutationId = mutationId()) => request<{ id: string; label: string; sortOrder: number; weekdays?: number }>(`items/${enc(id)}`, { method: "PATCH", body: { ...patch, clientMutationId } }),
  archiveItem: (id: string, clientMutationId = mutationId()) => request<{ id: string; archived: true }>(`items/${enc(id)}`, { method: "DELETE", body: { clientMutationId } }),
  restoreItem: (id: string, clientMutationId = mutationId()) => request<{ id: string; restored: true }>(`items/${enc(id)}/restore`, { method: "POST", body: { clientMutationId } }),
  check: (id: string, date: string, done: boolean, clientMutationId = mutationId()) => request<{ itemId: string; date: string; done: boolean }>(`items/${enc(id)}/checks/${enc(date)}`, { method: "PUT", body: { done, clientMutationId } }),
  weekly: (projectId: string, weekStart: string, kept: boolean, clientMutationId = mutationId()) => request<{ weekStart: string; kept: boolean }>(`projects/${enc(projectId)}/weekly/${enc(weekStart)}`, { method: "PUT", body: { kept, clientMutationId } }),
  updatePeriod,
  reflection: (projectId: string, date: string, body: string, clientMutationId = mutationId()) => request<{ body: string; updatedAt: number }>(`projects/${enc(projectId)}/reflections/${enc(date)}`, { method: "PUT", body: { body, clientMutationId } }),
};
