import { requireChatGPTUser } from "@/app/chatgpt-auth";
import MobileNav from "@/app/components/mobile-nav";
import * as M from "@/lib/personal-os/model.mjs";
import PersonalOs from "./personal-os";
import { parseTab } from "./types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type SearchParams = { tab?: string; date?: string; today?: string };

export default async function PersonalExperimentPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const query = new URLSearchParams(Object.entries(params).filter((entry): entry is [string, string] => typeof entry[1] === "string")).toString();
  await requireChatGPTUser(`/life/experiment${query ? `?${query}` : ""}`);
  const now = new Date();
  // Demo-only: ?today=YYYY-MM-DD previews another experiment day. Ignored once a real API is connected.
  const todayOverridden = M.isIsoDate(params.today);
  const today: string = todayOverridden ? (params.today as string) : M.kstToday(now);
  const minDate: string = M.firstNavigableDate();
  const initialDate: string = M.isIsoDate(params.date) ? M.clampDate(params.date, minDate, today) : today;

  return (
    <main className="min-h-screen bg-[#07101f] pb-24 text-slate-100 lg:pb-8">
      <div className="mx-auto max-w-[1180px] px-4 sm:px-7 lg:px-10">
        <h1 className="sr-only">{M.EXPERIMENT.goalTitle} · {M.EXPERIMENT.title}</h1>
        <PersonalOs today={today} initialTab={parseTab(params.tab)} initialDate={initialDate} hour={M.kstHour(now)} todayOverridden={todayOverridden} />
      </div>
      <MobileNav active="life" />
    </main>
  );
}
