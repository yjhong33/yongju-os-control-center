import { addDays } from "@/lib/integrations/calendar.mjs";
import { weekStartOf } from "@/lib/integrations/weekly-concept.mjs";

/** Today in Asia/Seoul (YYYY-MM-DD). */
export function kstToday(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}
/** Every private read Home makes on first render (UX-15). One list, so priming and the screen always ask the same URLs. */
export const HOME_URLS = {
  life: "/api/life?view=home",
  // MAIL-CONFIRM: this week's attention cohort with the server's confirmation summary (docs/contracts/mail-confirmation.md).
  library: "/api/library?view=attention",
  tasks: "/api/tasks?status=open",
  calendar: (today: string) => `/api/calendar/events?from=${today}&to=${addDays(today, 1)}`,
  week: (today: string) => `/api/weekly-concepts?weekStart=${weekStartOf(today)}`,
};
export function homeReadUrls(today = kstToday()) {
  return [HOME_URLS.life, HOME_URLS.library, HOME_URLS.tasks, HOME_URLS.calendar(today), HOME_URLS.week(today)];
}
