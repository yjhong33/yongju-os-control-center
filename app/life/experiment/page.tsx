import { requireChatGPTUser } from "@/app/chatgpt-auth";
import { kstDateKey, isIsoDate } from "@/lib/personal-os/kst";
import PersonalOsScreen from "./personal-os-screen";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function PersonalOsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireChatGPTUser("/life/experiment");
  // Server request time anchors KST day and Day N for this request.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const today = kstDateKey(now);
  const params = await searchParams;
  const sectionParam = typeof params.pt === "string" ? params.pt : "today";
  const sections = ["today", "tasks", "habits", "reflection", "insights"] as const;
  const section = sections.includes(sectionParam as (typeof sections)[number]) ? sectionParam as (typeof sections)[number] : "today";
  const dateParam = typeof params.date === "string" && isIsoDate(params.date) && params.date >= "2026-11-06" && params.date <= "2026-12-05" ? params.date : today;
  return <PersonalOsScreen today={today} initialNow={now} initialDate={dateParam} initialSection={section} />;
}
