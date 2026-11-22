import Link from "next/link";
import { env } from "cloudflare:workers";
import { ArrowLeft, BookOpenCheck, NotebookPen, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/current-user";
import { getAppConfig } from "@/lib/app/config";
import { dateInZone } from "@/lib/time/zoned-date.mjs";
import { createLamJournalStore } from "@/lib/lam/lam-journal-store.mjs";
import { createLifeDataStore } from "@/lib/life/life-data-store.mjs";
import LifeWorkspace from "./life-workspace";
import MobileNav from "@/app/components/mobile-nav";
import MobilePageHeader from "@/app/components/mobile-page-header";
import SearchLink from "@/app/components/search-link";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type LifeJournal = { id: string; occurredAt: string; title: string; body: string; goalId: string | null; projectId: string | null; sourceType: string; createdAt: string };
type LamEntry = { id: string; studyDate: string; topic: string; answer: string; keyMistake: string | null; hardestPart: string | null; createdAt: string };

export default async function LifePage() {
  const user = await requireUser("/life");
  const config = getAppConfig();
  let data = { domains: [], goals: [], projects: [], journal: [] } as Awaited<ReturnType<ReturnType<typeof createLifeDataStore>["listByUser"]>>;
  let lamEntries: LamEntry[] = [];
  let storageAvailable = Boolean(env.DB);
  if (env.DB) {
    try {
      const [lifeData, learningEntries] = await Promise.all([
        createLifeDataStore(env.DB).listByUser(user.userId),
        createLamJournalStore(env.DB).listByUser(user.userId, 100),
      ]);
      data = lifeData;
      lamEntries = learningEntries as LamEntry[];
    } catch (error) {
      storageAvailable = false;
      console.error("Life workspace load failed", error);
    }
  }
  const footprint: LifeJournal[] = [
    ...data.journal,
    ...lamEntries.map((entry) => ({
      id: `lam-${entry.id}`,
      occurredAt: entry.studyDate,
      title: `${config.learningEntryPrefix} · ${entry.topic}`,
      body: entry.answer,
      goalId: null,
      projectId: null,
      sourceType: "lam_journal",
      createdAt: entry.createdAt,
    })),
  ].sort((a, b) => `${b.occurredAt}${b.createdAt}`.localeCompare(`${a.occurredAt}${a.createdAt}`));

  return (
    <main className="min-h-screen bg-[#07101f] pb-24 text-slate-100 lg:pb-0">
      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-7 lg:px-10">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-5">
          <div className="flex items-center gap-3">
            <Link href="/" aria-label="홈으로 돌아가기" className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5"><ArrowLeft className="h-4 w-4" /></Link>
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-400 text-[#07101f]"><Sparkles className="h-5 w-5" /></div>
            <div><p className="text-xs font-medium tracking-[.18em] text-cyan-300">{config.appName} · LIFE</p><h1 className="text-xl font-semibold">나의 삶 작업공간</h1></div>
          </div>
          <div className="flex items-center gap-2"><SearchLink /><Button asChild variant="outline" className="border-white/10 bg-white/[.03] text-slate-200"><Link href="/lam-journal"><BookOpenCheck className="mr-2 h-4 w-4" />{config.learningLabel}</Link></Button></div>
        </header>

        <div className="my-5 sm:my-6"><MobilePageHeader icon={<Sparkles className="h-5 w-5" />} eyebrow="현재 위치 · 나의 삶" title="목표와 기록을 연결하는 곳" description="삶의 영역, 목표, 프로젝트를 만들고 실제로 한 일과 배운 점을 발자취로 남깁니다." action={{ href: "#goals", label: "첫 목표 만들기" }} /></div>

        <section className="hidden py-7 sm:block sm:py-9">
          <p className="text-sm text-slate-400">목표와 프로젝트를 직접 만들고, 실제로 쌓인 기록으로 나아간 과정을 확인하세요.</p>
          <div className="mt-5 flex flex-wrap gap-2" aria-label="작업공간 섹션">
            <a href="#goals" className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-300 hover:border-cyan-300/40 hover:text-cyan-200">영역과 목표</a>
            <a href="#projects" className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-300 hover:border-cyan-300/40 hover:text-cyan-200">프로젝트</a>
            <a href="#footsteps" className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-300 hover:border-cyan-300/40 hover:text-cyan-200">발자취</a>
          </div>
        </section>

        {!storageAvailable ? <section className="rounded-2xl border border-rose-300/20 bg-rose-400/[.05] p-5 text-rose-100"><h2 className="font-semibold">기록 저장소를 불러오지 못했습니다</h2><p className="mt-2 text-sm text-rose-100/70">화면을 새로고침해 다시 시도해 주세요. 기존 {config.learningLabel}는 별도 화면에서 확인할 수 있습니다.</p><Button asChild variant="outline" className="mt-4 border-rose-200/20"><Link href="/lam-journal">{config.learningLabel}로 이동</Link></Button></section> : <LifeWorkspace data={data} footprint={footprint} today={dateInZone(new Date(), user.timeZone)} />}
        <footer className="mt-12 flex items-center gap-2 border-t border-white/8 py-5 text-xs text-slate-500"><NotebookPen className="h-4 w-4" />개인 기록은 사용자 계정 범위에서 저장됩니다.</footer>
      </div>
      <MobileNav active="life" />
    </main>
  );
}
