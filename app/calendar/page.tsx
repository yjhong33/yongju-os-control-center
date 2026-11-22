import { requireChatGPTUser } from "@/app/chatgpt-auth";
import { isIsoDate } from "@/lib/integrations/calendar.mjs";
import AppShell from "@/app/components/v2/app-shell";
import CalendarLive from "@/app/components/v2/calendar/calendar-live";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const VIEWS = ["month", "week", "day"] as const;

/**
 * 캘린더 (D2·M2): Google Calendar events from the Calendar API (client). Since 2026-11-21 the page shows Google Calendar only;
 * LAM lessons and study dates are in LAM Onboarding, so no app dates are read here. Old ?show= links still open.
 */
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ date?: string; view?: string; event?: string; calendar?:string; show?: string; new?: string }> }) {
  const { date, view, event, calendar, new: create } = await searchParams;
  const keep = new URLSearchParams();
  if (isIsoDate(date)) keep.set("date", date!);
  if (VIEWS.some(v => v === view)) keep.set("view", view!);
  if(typeof calendar==="string"&&calendar.length<=1024)keep.set("calendar",calendar);
  if(typeof event==="string"&&/^[a-zA-Z0-9_-]{1,1024}$/.test(event))keep.set("event",event);
  if (create === "event") keep.set("new", "event");
  await requireChatGPTUser(keep.toString() ? `/calendar?${keep}` : "/calendar");
  const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return (
    <AppShell active="calendar" maxWidth={1200}>
      <CalendarLive todayIso={todayIso} initialDate={isIsoDate(date) ? date : undefined} initialView={VIEWS.find(v => v === view)} initialNew={create === "event"} initialEventId={typeof event === "string" && /^[a-zA-Z0-9_-]{1,1024}$/.test(event) ? event : undefined} initialCalendarId={typeof calendar==="string"&&calendar.length<=1024?calendar:undefined} />
    </AppShell>
  );
}
