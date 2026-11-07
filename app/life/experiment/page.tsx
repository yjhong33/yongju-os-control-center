import { chatGPTSignInPath, requireChatGPTUser } from "@/app/chatgpt-auth";
import MobileNav from "@/app/components/mobile-nav";
import * as M from "@/lib/personal-os/model.mjs";
import PersonalOs from "./personal-os";
import { parseTab } from "./types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type SearchParams = { tab?: string; date?: string };

export default async function PersonalExperimentPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const query = new URLSearchParams(Object.entries(params).filter((entry): entry is [string, string] => (entry[0] === "tab" || entry[0] === "date") && typeof entry[1] === "string")).toString();
  const returnTo = `/life/experiment${query ? `?${query}` : ""}`;
  const user = await requireChatGPTUser(returnTo);
  const now = new Date();
  // Same KST "today" the API uses for record-date validation; it cannot be overridden from the URL.
  const today: string = M.kstToday(now);
  const minDate: string = M.firstNavigableDate();
  const initialDate: string = M.isIsoDate(params.date) ? M.clampDate(params.date, minDate, today) : today;

  return (
    <main className="min-h-screen bg-[#07101f] pb-24 text-slate-100 lg:pb-8">
      <div className="mx-auto max-w-[1180px] px-4 sm:px-7 lg:px-10">
        <h1 className="sr-only">{M.EXPERIMENT.goalTitle} · {M.EXPERIMENT.title}</h1>
        <PersonalOs draftScope={encodeURIComponent(user.userId)} today={today} initialTab={parseTab(params.tab)} initialDate={initialDate} hour={M.kstHour(now)} signInHref={chatGPTSignInPath(returnTo)} />
      </div>
      <MobileNav active="life" />
    </main>
  );
}
