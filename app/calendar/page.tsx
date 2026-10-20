import { env } from "cloudflare:workers";
import { requireChatGPTUser } from "@/app/chatgpt-auth";
import { createLifeDataStore } from "@/lib/life/life-data-store.mjs";
import { createLamJournalStore } from "@/lib/lam/lam-journal-store.mjs";
import { buildAppDateItems, isIsoDate } from "@/lib/integrations/calendar.mjs";
import AppShell from "@/app/components/v2/app-shell";
import { type AppDateItem } from "@/app/components/v2/calendar/calendar-view";
import CalendarLive from "@/app/components/v2/calendar/calendar-live";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const VIEWS = ["month", "week", "day"] as const;

/** 캘린더 (D2·M2). App dates (server) + Google events from the Calendar API when connected (client). */
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ date?: string; view?: string; event?: string }> }) {
  const { date, view, event } = await searchParams;
  const keep = new URLSearchParams();
  if (isIsoDate(date)) keep.set("date", date!);
  if (VIEWS.some(v => v === view)) keep.set("view", view!);
  const user = await requireChatGPTUser(keep.toString() ? `/calendar?${keep}` : "/calendar");
  const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  let items: AppDateItem[] = [];
  let loadFailed = !env.DB;
  if (env.DB) {
    try {
      const [life, lam] = await Promise.all([
        createLifeDataStore(env.DB).listByUser(user.userId),
        createLamJournalStore(env.DB).listByUser(user.userId, 200),
      ]);
      items = buildAppDateItems({ goals: life.goals, lamEntries: lam }) as AppDateItem[];
    } catch (error) {
      loadFailed = true;
      console.error("Calendar app dates failed", error);
    }
  }
  return (
    <AppShell active="calendar" maxWidth={1200}>
      <CalendarLive todayIso={todayIso} initialDate={isIsoDate(date) ? date : undefined} initialView={VIEWS.find(v => v === view) ?? "week"} initialEventId={typeof event === "string" && /^[a-zA-Z0-9_-]{1,1024}$/.test(event) ? event : undefined} items={items} loadFailed={loadFailed} />
    </AppShell>
  );
}
