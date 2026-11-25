import { addDays } from "@/lib/integrations/calendar.mjs";
import { weekStartOf } from "@/lib/integrations/weekly-concept.mjs";

/** Today in Asia/Seoul (YYYY-MM-DD). */
export function kstToday(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}
/** Every private read Home makes on first render (UX-15). One list, so priming and the screen always ask the same URLs. */
export const HOME_URLS = {
  life: "/api/life?view=home",
  // Home Needs Attention (2026-11-12): the Attention tab's own read — mail to confirm, Promotions excluded, newest first.
  // Its summary.total is the dock badge count. (The weekly library/Gmail lists are no longer read on Home.)
  attention: "/api/gmail/attention?range=week&status=open&category=all&limit=5",
  tasks: "/api/tasks?status=open",
  // Yesterday through tomorrow (the Today section swipes one day either way); `to` is exclusive.
  calendar: (today: string) => `/api/calendar/events?from=${addDays(today, -1)}&to=${addDays(today, 2)}`,
  week: (today: string) => `/api/weekly-concepts?weekStart=${weekStartOf(today)}`,
};
export function homeReadUrls(today = kstToday()) {
  return [HOME_URLS.life, HOME_URLS.attention, HOME_URLS.tasks, HOME_URLS.calendar(today), HOME_URLS.week(today)];
}

/**
 * The 30 Days section of the Home bootstrap (HOME-BOOTSTRAP-01), shared by the cards that need it (Home 지킨 일 and the
 * Next Actions 30 Days card) so neither reads active → day again. Used only while fresh (20 s); undefined = no bootstrap.
 */
type BootThirtyDays = { section: unknown; failed: boolean };
let bootThirtyDays: { at: number; promise: Promise<BootThirtyDays> } | null = null;
export function setHomeBootThirtyDays(promise: Promise<BootThirtyDays>) { bootThirtyDays = { at: Date.now(), promise }; }
export function homeBootThirtyDays(): Promise<BootThirtyDays> | null {
  return bootThirtyDays && Date.now() - bootThirtyDays.at < 20_000 ? bootThirtyDays.promise : null;
}
