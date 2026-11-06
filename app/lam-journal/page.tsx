import { env } from "cloudflare:workers";
import Link from "next/link";
import { BookOpenCheck, CalendarCheck2, ChevronLeft, ChevronRight, Clock3, History, LockKeyhole, NotebookPen, Sparkles, Target } from "lucide-react";
import { requireChatGPTUser } from "@/app/chatgpt-auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createLamJournalStore } from "@/lib/lam/lam-journal-store.mjs";
import { LamJournalForm } from "./lam-journal-form";
import MobileNav from "@/app/components/mobile-nav";
import MobilePageHeader from "@/app/components/mobile-page-header";
import CountUp from "@/app/components/count-up";
import SearchLink from "@/app/components/search-link";
import SidebarNav from "@/app/components/sidebar-nav";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type JournalEntry = {
  id: string;
  studyDate: string;
  dayNumber: number | null;
  topic: string;
  answer: string;
  quizScore: number | null;
  keyMistake: string | null;
  understanding: number | null;
  studyMinutes: number | null;
  hardestPart: string | null;
  reviewDate: string | null;
  nextDepth: "lighter" | "same" | "deeper" | null;
  createdAt: string;
};

const depthLabels = { lighter: "조금 더 쉽게", same: "같은 깊이로", deeper: "더 깊게" } as const;

export default async function LamJournalPage() {
  const user = await requireChatGPTUser("/lam-journal");
  const today = kstDate(new Date());
  let entries: JournalEntry[] = [];
  let storageAvailable = Boolean(env.DB);

  if (env.DB) {
    try {
      entries = await createLamJournalStore(env.DB).listByUser(user.userId, 100) as JournalEntry[];
    } catch (error) {
      storageAvailable = false;
      console.error("Lam journal history load failed", error);
    }
  }

  const totalMinutes = entries.reduce((sum, entry) => sum + (entry.studyMinutes ?? 0), 0);
  const reviewCount = entries.filter((entry) => entry.reviewDate && entry.reviewDate <= today).length;

  return (
    <main className="min-h-screen bg-[#07101f] pb-24 text-slate-100 lg:pb-0">
      <div className="grid min-h-screen lg:grid-cols-[258px_minmax(0,1fr)]">
        <aside className="hidden border-r border-white/8 bg-[#091426] px-5 py-6 lg:flex lg:flex-col">
          <Link href="/" className="flex items-center gap-3 px-2">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-400 text-[#07101f] shadow-[0_0_30px_rgba(34,211,238,.24)]"><Sparkles className="h-5 w-5" /></span>
            <span><span className="block font-semibold tracking-tight">YONGJU OS</span><span className="block text-xs text-slate-500">CONTROL CENTER</span></span>
          </Link>
          <SidebarNav active="lam" />
          <div className="mt-auto rounded-2xl border border-white/8 bg-white/[.03] p-4">
            <div className="flex items-center gap-2 text-sm text-slate-300"><LockKeyhole className="h-4 w-4 text-emerald-400" />Owner-only</div>
            <p className="mt-2 text-xs leading-5 text-slate-500">학습 기록은 개인 D1 원장에만 보존됩니다.</p>
          </div>
        </aside>

        <section className="min-w-0">
          <header className="flex min-h-16 items-center justify-between gap-3 border-b border-white/8 px-4 py-3 sm:px-7">
            <div className="flex min-w-0 items-center gap-3">
              <Button asChild variant="ghost" size="icon" className="shrink-0 text-slate-400 lg:hidden"><Link href="/" aria-label="Mission Control로 돌아가기"><ChevronLeft /></Link></Button>
              <div className="min-w-0"><h1 className="truncate text-base font-semibold sm:text-lg">Lam 학습일지</h1><p className="hidden text-xs text-slate-500 sm:block">답하고 · 틀리고 · 다시 이해한 기록</p></div>
            </div>
            <div className="flex items-center gap-2"><SearchLink /><Badge className={storageAvailable ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300" : "border-rose-400/20 bg-rose-400/10 text-rose-300"}>{storageAvailable ? "저장소 연결" : "저장소 확인 필요"}</Badge></div>
          </header>

          <div className="mx-auto max-w-[1320px] px-4 pt-5 sm:px-7 sm:pt-6"><MobilePageHeader icon={<NotebookPen className="h-5 w-5" />} eyebrow="현재 위치 · Lam 학습일지" title="오늘 배운 것을 남기는 곳" description="답변·오답·막힌 지점과 다음 복습을 한 번에 기록해 학습 흐름을 이어갑니다." action={{ href: "#new-entry-title", label: "오늘 학습 기록 시작" }} /></div>

          <div className="mx-auto max-w-[1320px] space-y-6 p-4 sm:p-7">
            <section className="motion-reveal overflow-hidden rounded-3xl border border-cyan-400/15 bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,.14),transparent_45%),linear-gradient(145deg,#0d1c33,#0a1629)] p-5 sm:p-7">
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[.18em] text-cyan-300/70">Lam Learning Log</p>
                  <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">지금까지의 학습 현황</h2>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">정해진 커리큘럼 총량이 없어 진행률(%)은 계산하지 않습니다. 실제 기록된 횟수와 시간만 보여줍니다.</p>
                </div>
                <div className="motion-stagger grid grid-cols-3 gap-2 sm:gap-3">
                  <Metric icon={BookOpenCheck} label="기록" value={<CountUp value={entries.length} suffix="회" />} />
                  <Metric icon={Clock3} label="학습" value={<CountUp value={totalMinutes} suffix="분" />} />
                  <Metric icon={CalendarCheck2} label="복습" value={<CountUp value={reviewCount} suffix="건" />} />
                </div>
              </div>
            </section>

            <details className="motion-reveal group rounded-3xl border border-white/8 bg-[#0b1729] p-5 sm:p-6">
              <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden" id="new-entry-title">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cyan-400/10 text-cyan-300"><NotebookPen className="h-5 w-5" /></span>
                <div className="flex-1"><h2 className="font-semibold">오늘의 답변 직접 기록하기</h2><p className="mt-1 text-sm text-slate-500">자동 수집 전까지는 직접 남겨야 history에 쌓입니다. 필수 항목은 날짜, 주제, 내 답변.</p></div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-500 transition group-open:rotate-90" />
              </summary>
              <div className="mt-5">
                {storageAvailable ? <LamJournalForm defaultDate={today} /> : <p className="rounded-2xl border border-rose-400/15 bg-rose-400/[.05] p-4 text-sm text-rose-200">저장소 연결을 확인한 뒤 기록할 수 있습니다. 기존 입력 화면은 데이터 유실을 막기 위해 잠시 비활성화했습니다.</p>}
              </div>
            </details>

            <section aria-labelledby="history-title">
              <div className="mb-4 flex items-end justify-between gap-3">
                <div><p className="text-xs font-medium uppercase tracking-[.16em] text-cyan-400/70">History</p><h2 id="history-title" className="mt-1 text-xl font-semibold">나의 학습 히스토리</h2></div>
                <span className="text-xs text-slate-500">최신순 · 최대 100건</span>
              </div>
              <div className="space-y-4">
                {entries.map((entry) => <JournalCard key={entry.id} entry={entry} today={today} />)}
                {entries.length === 0 && storageAvailable && (
                  <div className="rounded-3xl border border-dashed border-white/10 bg-white/[.02] px-5 py-12 text-center">
                    <History className="mx-auto h-8 w-8 text-slate-600" />
                    <p className="mt-4 font-medium text-slate-300">아직 저장된 학습일지가 없습니다.</p>
                    <p className="mt-1 text-sm text-slate-500">첫 답변을 남기면 이곳에 날짜순으로 쌓입니다.</p>
                  </div>
                )}
              </div>
            </section>
          </div>
        </section>
      </div>
      <MobileNav active="lam" />
    </main>
  );
}

function Metric({ icon: Icon, label, value }: { icon: typeof BookOpenCheck; label: string; value: React.ReactNode }) {
  return <div className="min-w-20 rounded-2xl border border-white/8 bg-black/10 p-3 sm:min-w-28"><Icon className="h-4 w-4 text-cyan-300" /><p className="mt-3 text-lg font-semibold text-slate-100">{value}</p><p className="text-xs text-slate-500">{label}</p></div>;
}

function JournalCard({ entry, today }: { entry: JournalEntry; today: string }) {
  const reviewDue = Boolean(entry.reviewDate && entry.reviewDate <= today);
  return (
    <article className="motion-reveal rounded-3xl border border-white/8 bg-[#0b1729] p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <time dateTime={entry.studyDate}>{formatStudyDate(entry.studyDate)}</time>
            {entry.dayNumber && <span>Day {entry.dayNumber}</span>}
            {reviewDue && <span className="rounded-full bg-amber-400/10 px-2 py-0.5 text-amber-300">복습할 시간</span>}
          </div>
          <h3 className="mt-2 text-lg font-semibold text-slate-100">{entry.topic}</h3>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {entry.quizScore !== null && <span className="rounded-full border border-cyan-400/15 bg-cyan-400/[.06] px-2.5 py-1 text-cyan-300">퀴즈 {entry.quizScore}/6</span>}
          {entry.understanding !== null && <span className="rounded-full border border-sky-400/15 bg-sky-400/[.06] px-2.5 py-1 text-sky-300">이해도 {entry.understanding}/5</span>}
          {entry.studyMinutes !== null && <span className="rounded-full border border-white/8 bg-white/[.03] px-2.5 py-1 text-slate-400">{entry.studyMinutes}분</span>}
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-white/7 bg-black/10 p-4">
        <p className="text-xs font-medium uppercase tracking-[.14em] text-cyan-300/70">My Answer</p>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-300">{entry.answer}</p>
      </div>

      {(entry.keyMistake || entry.hardestPart) && <div className="mt-3 grid gap-3 lg:grid-cols-2">
        {entry.keyMistake && <Note title="핵심 오답·교정" body={entry.keyMistake} tone="rose" />}
        {entry.hardestPart && <Note title="가장 어려웠던 점" body={entry.hardestPart} tone="amber" />}
      </div>}

      {(entry.reviewDate || entry.nextDepth) && <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-white/7 pt-4 text-xs text-slate-500">
        {entry.reviewDate && <span className="inline-flex items-center gap-1.5"><CalendarCheck2 className="h-3.5 w-3.5 text-amber-300" />복습 {formatStudyDate(entry.reviewDate)}</span>}
        {entry.nextDepth && <span className="inline-flex items-center gap-1.5"><Target className="h-3.5 w-3.5 text-cyan-300" />다음 {depthLabels[entry.nextDepth]}</span>}
      </div>}
    </article>
  );
}

function Note({ title, body, tone }: { title: string; body: string; tone: "rose" | "amber" }) {
  const classes = tone === "rose" ? "border-rose-400/10 bg-rose-400/[.03] text-rose-300" : "border-amber-400/10 bg-amber-400/[.03] text-amber-300";
  return <div className={`rounded-2xl border p-4 ${classes}`}><p className="text-xs font-medium">{title}</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-400">{body}</p></div>;
}

function kstDate(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function formatStudyDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", weekday: "short" }).format(new Date(`${value}T12:00:00+09:00`));
}
