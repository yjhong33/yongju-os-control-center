export type ThirtyDayItem = { id: string; label: string; sortOrder: number; done: boolean };
export type ThirtyDayCell = { date: string; rate: number | null; isToday: boolean; isFuture: boolean };
export type ThirtyDayHistory = { itemId: string; label: string; days: ("done" | "missed" | "pending" | "na")[] };
export type ThirtyDayView = {
  experiment: { id: string; title: string; startDate: string; endDate: string; dayNumber: number; totalDays: number };
  date: string;
  items: ThirtyDayItem[];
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
const enc = (value: string) => encodeURIComponent(value);
export const thirtyDaysApi = {
  active: () => request<ThirtyDayActive>("active"),
  bootstrap: () => fetch("/api/life/personal-os/bootstrap", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientMutationId: mutationId() }) }).then(async response => {
    const data = await response.json() as { projectId?: string; error?: { message?: string } };
    if (!response.ok || !data.projectId) { const error = new Error(data.error?.message ?? "The project could not be prepared.") as Error & { status: number }; error.status = response.status; throw error; }
    return data.projectId;
  }),
  day: (projectId: string, date?: string) => request<ThirtyDayView>(`projects/${enc(projectId)}/day${date ? `?date=${enc(date)}` : ""}`),
  addItem: (projectId: string, label: string, clientMutationId = mutationId()) => request<ThirtyDayItem>(`projects/${enc(projectId)}/items`, { method: "POST", body: { label, clientMutationId } }),
  updateItem: (id: string, patch: { label?: string; sort_order?: number }, clientMutationId = mutationId()) => request<{ id: string; label: string; sortOrder: number }>(`items/${enc(id)}`, { method: "PATCH", body: { ...patch, clientMutationId } }),
  archiveItem: (id: string, clientMutationId = mutationId()) => request<{ id: string; archived: true }>(`items/${enc(id)}`, { method: "DELETE", body: { clientMutationId } }),
  restoreItem: (id: string, clientMutationId = mutationId()) => request<{ id: string; restored: true }>(`items/${enc(id)}/restore`, { method: "POST", body: { clientMutationId } }),
  check: (id: string, date: string, done: boolean, clientMutationId = mutationId()) => request<{ itemId: string; date: string; done: boolean }>(`items/${enc(id)}/checks/${enc(date)}`, { method: "PUT", body: { done, clientMutationId } }),
  weekly: (projectId: string, weekStart: string, kept: boolean, clientMutationId = mutationId()) => request<{ weekStart: string; kept: boolean }>(`projects/${enc(projectId)}/weekly/${enc(weekStart)}`, { method: "PUT", body: { kept, clientMutationId } }),
  reflection: (projectId: string, date: string, body: string, clientMutationId = mutationId()) => request<{ body: string; updatedAt: number }>(`projects/${enc(projectId)}/reflections/${enc(date)}`, { method: "PUT", body: { body, clientMutationId } }),
};
