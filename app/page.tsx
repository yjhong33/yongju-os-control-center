import Link from "next/link";
import { env } from "cloudflare:workers";
import { BookOpenCheck, ChevronRight, FlaskConical, FolderKanban, Gauge, Layers3, LockKeyhole, Map, NotebookPen, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireChatGPTUser } from "@/app/chatgpt-auth";
import { createLifeDataStore } from "@/lib/life/life-data-store.mjs";
import { createLamJournalStore } from "@/lib/lam/lam-journal-store.mjs";
import { getMissionControlSnapshot } from "@/lib/notion/mission-control-data";
import { buildDailyBriefing } from "@/lib/home/daily-briefing.mjs";
import { ROADMAP_ITEMS, groupRoadmapByPeriod } from "@/lib/roadmap/roadmap.mjs";
import { EXPERIMENT, dayLabel, experimentDay } from "@/lib/personal-os/model.mjs";
import HomeBriefing from "./home-briefing";
import NotesPanel from "@/app/components/notes-panel";
import MobileNav from "@/app/components/mobile-nav";
import MobilePageHeader from "@/app/components/mobile-page-header";
import SearchLink from "@/app/components/search-link";
import SidebarNav from "@/app/components/sidebar-nav";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const connectionLabels = {
  connected: "live",
  cached: "cached",
  stale: "stale",
  expired: "만료",
  empty: "empty",
  permission_error: "권한 오류",
  schema_error: "스키마 오류",
  timeout: "시간 초과",
  setup_required: "설정 필요",
  error: "연결 오류",
} as const;

const connectionTones = {
  connected: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  cached: "border-sky-400/20 bg-sky-400/10 text-sky-300",
  stale: "border-amber-400/20 bg-amber-400/10 text-amber-300",
  expired: "border-slate-400/20 bg-slate-400/10 text-slate-300",
  empty: "border-slate-400/20 bg-slate-400/10 text-slate-300",
  permission_error: "border-rose-400/20 bg-rose-400/10 text-rose-300",
  schema_error: "border-rose-400/20 bg-rose-400/10 text-rose-300",
  timeout: "border-amber-400/20 bg-amber-400/10 text-amber-300",
  setup_required: "border-slate-400/20 bg-slate-400/10 text-slate-300",
  error: "border-rose-400/20 bg-rose-400/10 text-rose-300",
} as const;

const persistenceLabels = {
  available: "정상",
  empty: "저장본 없음",
  stale: "stale",
  expired: "만료",
  schema_mismatch: "migration 확인 필요",
  migration_missing: "migration 미적용",
  unavailable: "사용 불가",
} as const;

const roadmapStatusLabels = { in_progress: "진행 중", planned: "예정", done: "완료" } as const;
const roadmapStatusTones = {
  in_progress: "border-cyan-400/20 bg-cyan-400/10 text-cyan-300",
  planned: "border-slate-400/15 bg-slate-400/[.06] text-slate-400",
  done: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
} as const;

function kstDateString(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function formatKoreanDate(isoDate: string) {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", weekday: "long" }).format(new Date(`${isoDate}T12:00:00+09:00`));
}

function formatKst(value?: string | null) {
  if (!value) return "없음";
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(value));
}

export default async function Home() {
  const user = await requireChatGPTUser("/");
  const today = kstDateString(new Date());

  let life = { domains: [] as Array<{ id: string; name: string; archivedAt: string | null }>, goals: [] as Array<{ id: string; title: string; targetDate: string | null; status: string }>, projects: [] as Array<{ id: string; title: string; goalId: string | null; status: string }>, journal: [] as Array<{ id: string; occurredAt: string; title: string; body: string }> };
  let lamEntries: Array<{ id: string; topic: string; studyDate: string; dayNumber: number | null; reviewDate: string | null; createdAt: string }> = [];
  let storageAvailable = Boolean(env.DB);
  if (env.DB) {
    try {
      const [lifeData, lamData] = await Promise.all([
        createLifeDataStore(env.DB).listByUser(user.userId),
        createLamJournalStore(env.DB).listByUser(user.userId, 200),
      ]);
      life = lifeData;
      lamEntries = lamData as typeof lamEntries;
    } catch (error) {
      storageAvailable = false;
      console.error("Home data load failed", error);
    }
  }

  const briefing = buildDailyBriefing({ goals: life.goals, journal: life.journal, lamEntries, todayIso: today });
  const roadmapGroups = groupRoadmapByPeriod(ROADMAP_ITEMS);
  // Day N is pure date math (KST) from the experiment period — no records are read or implied here.
  const experiment = experimentDay(today) as { phase: "before" | "active" | "ended"; dayN: number | null };
  const experimentProgress = experiment.phase === "active" && experiment.dayN ? Math.round((experiment.dayN / EXPERIMENT.length) * 100) : experiment.phase === "ended" ? 100 : 0;
  const lamReviewDue = lamEntries.filter((entry) => entry.reviewDate && entry.reviewDate <= today).length;
  const lamLastEntry = lamEntries[0];
  const isFirstRun = storageAvailable && life.domains.length === 0 && life.goals.length === 0 && life.journal.length === 0 && lamEntries.length === 0;

  const snapshot = await getMissionControlSnapshot();
  const connectionStatus = snapshot.connection.status;
  const persistence = snapshot.persistence ?? { available: false, status: "unavailable" as const, lastStoredAt: null };

  return (
    <main className="min-h-screen bg-[#07101f] pb-24 text-slate-100 lg:pb-0">
      <div className="grid min-h-screen lg:grid-cols-[258px_minmax(0,1fr)]">
        <aside className="hidden border-r border-white/8 bg-[#091426] px-5 py-6 lg:flex lg:flex-col">
          <div className="flex items-center gap-3 px-2">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-400 text-[#07101f] shadow-[0_0_30px_rgba(34,211,238,.24)]"><Sparkles className="h-5 w-5" /></div>
            <div><p className="font-semibold tracking-tight">YONGJU OS</p><p className="text-xs text-slate-500">개인 실행 운영체제</p></div>
          </div>
          <SidebarNav active="home" />
          <div className="mt-auto rounded-2xl border border-white/8 bg-white/[.03] p-4">
            <div className="flex items-center gap-2 text-sm text-slate-300"><LockKeyhole className="h-4 w-4 text-emerald-400" />Owner-only</div>
            <p className="mt-2 text-xs leading-5 text-slate-500">외부 발송과 공개는 승인 후에만 실행됩니다.</p>
          </div>
        </aside>

        <section className="min-w-0">
          <header className="flex h-16 items-center justify-between border-b border-white/8 px-4 sm:px-7">
            <div className="flex items-center gap-3">
              <Button asChild variant="ghost" size="icon" className="text-slate-400 lg:hidden" aria-label="나의 삶 작업공간"><Link href="/life"><Layers3 className="h-5 w-5" /></Link></Button>
              <h1 className="text-base font-semibold sm:text-lg">홈</h1>
            </div>
            <div className="flex items-center gap-2">
              <SearchLink />
            </div>
          </header>

          <div className="mx-auto max-w-[1280px] px-4 pt-5 sm:px-7 lg:hidden"><MobilePageHeader icon={<Gauge className="h-5 w-5" />} eyebrow="현재 위치 · 홈" title="오늘 무엇을 먼저 할지 보는 곳" description="오늘 할 일과 메모를 확인하고, 필요한 작업을 AI 작업실에 맡깁니다." action={{ href: "/workroom", label: "AI에게 작업 맡기기" }} /></div>

          <div className="mx-auto max-w-[1280px] space-y-5 p-4 sm:p-7">
            <HomeBriefing todayLabel={formatKoreanDate(today)} today={briefing.today} tomorrow={briefing.tomorrow} days={briefing.days} />

            <Link href="/life/experiment?tab=today" aria-label={`${EXPERIMENT.goalTitle} · ${EXPERIMENT.title}, ${dayLabel(today)} — 오늘 기록 열기`} className="group flex min-h-16 items-center gap-4 rounded-2xl border border-cyan-300/18 bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,.08),transparent_45%),#0b1729] px-5 py-4 transition-colors duration-150 hover:border-cyan-300/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 motion-reduce:transition-none">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cyan-400/12 text-cyan-300"><FlaskConical aria-hidden className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs text-slate-400">{EXPERIMENT.goalTitle} · {EXPERIMENT.title}</span>
                <span className="mt-0.5 block text-lg font-extrabold tabular-nums text-slate-100">{dayLabel(today)}</span>
                <span aria-hidden className="mt-2 block h-1 overflow-hidden rounded-full bg-white/8"><span className="block h-full rounded-full bg-cyan-400" style={{ width: `${experimentProgress}%` }} /></span>
              </span>
              <span className="hidden shrink-0 text-sm font-semibold text-cyan-300 sm:inline">오늘 기록</span>
              <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-cyan-300 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" />
            </Link>

            {isFirstRun && (
              <section className="rounded-2xl border border-cyan-300/20 bg-cyan-300/[.05] p-5 sm:p-6">
                <h2 className="font-semibold text-cyan-100">처음이시군요 — 이렇게 시작해 보세요</h2>
                <p className="mt-2 text-sm leading-6 text-slate-300">아직 저장된 기록이 없습니다. 먼저 삶의 영역과 목표를 하나 만들거나, 바로 아래에서 오늘 한 일을 메모로 남겨 보세요. 입력한 내용만 여기 쌓이고, 확인 전까지는 아무것도 지어내지 않습니다.</p>
                <Button asChild className="mt-4 bg-cyan-300 text-[#07101f] hover:bg-cyan-200"><Link href="/life#goals">첫 목표 만들기 <ChevronRight className="ml-1 h-4 w-4" /></Link></Button>
              </section>
            )}

            <section className="rounded-3xl border border-white/8 bg-[#0b1729] p-5 sm:p-6">
              <div className="flex items-center gap-2"><NotebookPen className="h-5 w-5 text-amber-300" /><h2 className="font-semibold">자유롭게 기록 남기기</h2></div>
              <p className="mt-1.5 text-sm leading-6 text-slate-400">한 일, 느낀 점, 다음에 할 일을 날짜와 함께 남깁니다. 수정·삭제도 바로 할 수 있습니다.</p>
              {storageAvailable ? <div className="mt-4"><NotesPanel notes={life.journal.slice(0, 8)} today={today} /></div> : <p className="mt-4 rounded-xl border border-rose-300/15 bg-rose-300/[.05] p-4 text-sm text-rose-200">기록 저장소를 불러오지 못했습니다. 새로고침해 다시 시도해 주세요.</p>}
              {life.journal.length > 8 && <Link href="/life#footsteps" className="mt-3 inline-flex items-center gap-1 text-sm text-cyan-300 hover:underline">전체 발자취 보기 <ChevronRight className="h-3.5 w-3.5" /></Link>}
            </section>

            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-2xl border border-white/8 bg-[#0b1729] p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2"><BookOpenCheck className="h-5 w-5 text-indigo-300" /><h2 className="font-semibold">학습 현황 · Lam</h2></div><Link href="/lam-journal" className="text-sm text-cyan-300 hover:underline">전체 보기</Link></div>
                {lamEntries.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">아직 쌓인 학습 기록이 없습니다.</p>
                ) : (
                  <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
                    <div><dt className="text-xs text-slate-500">누적 학습</dt><dd className="mt-1 text-lg font-semibold text-slate-100">{lamEntries.length}회</dd></div>
                    <div><dt className="text-xs text-slate-500">최근 학습</dt><dd className="mt-1 text-sm font-medium text-slate-200">{lamLastEntry ? formatKst(lamLastEntry.createdAt) : "없음"}</dd></div>
                    <div><dt className="text-xs text-slate-500">복습 대기</dt><dd className="mt-1 text-lg font-semibold text-amber-300">{lamReviewDue}건</dd></div>
                  </dl>
                )}
                <p className="mt-3 text-xs text-slate-600">정해진 커리큘럼 총량이 없어 진행률(%)은 계산하지 않습니다 — 실제 기록된 횟수만 보여줍니다.</p>
              </section>

              <section className="rounded-2xl border border-white/8 bg-[#0b1729] p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2"><FolderKanban className="h-5 w-5 text-cyan-300" /><h2 className="font-semibold">진행 중 프로젝트</h2></div><Link href="/life#projects" className="text-sm text-cyan-300 hover:underline">전체 보기</Link></div>
                <div className="mt-4 space-y-2">
                  {life.projects.length === 0 && <p className="text-sm text-slate-500">아직 만든 프로젝트가 없습니다.</p>}
                  {life.projects.slice(0, 4).map((project) => (
                    <div key={project.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/[.025] px-3 py-2.5">
                      <div className="min-w-0"><p className="truncate text-sm text-slate-200">{project.title}</p><p className="text-xs text-slate-500">{life.goals.find((goal) => goal.id === project.goalId)?.title ?? "목표 미연결"}</p></div>
                      <Badge variant="outline" className="shrink-0 border-white/10 text-slate-300">{project.status}</Badge>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <section className="rounded-2xl border border-white/8 bg-[#0b1729] p-5 sm:p-6">
              <div className="flex items-center gap-2"><Map className="h-5 w-5 text-emerald-300" /><h2 className="font-semibold">YONGJU OS 다음 개선 로드맵</h2></div>
              <p className="mt-1.5 text-sm leading-6 text-slate-400">이 사이트 자체를 어떻게 발전시킬지에 대한 계획입니다. 실제로 시작/완료된 항목만 상태를 바꿉니다.</p>
              <div className="mt-4 space-y-4">
                {roadmapGroups.map((group) => (
                  <div key={group.period}>
                    <p className="text-xs font-semibold uppercase tracking-[.14em] text-slate-500">{group.period}</p>
                    <div className="mt-2 space-y-2">
                      {group.items.map((item) => (
                        <div key={item.id} className="flex items-start justify-between gap-3 rounded-xl bg-white/[.025] p-3">
                          <div><p className="text-sm font-medium text-slate-200">{item.title}</p><p className="mt-0.5 text-xs text-slate-500">{item.detail}</p></div>
                          <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] ${roadmapStatusTones[item.status as keyof typeof roadmapStatusTones]}`}>{roadmapStatusLabels[item.status as keyof typeof roadmapStatusLabels]}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-white/8 bg-[#0b1729] p-5 sm:p-6">
              <div className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-cyan-300" /><h2 className="font-semibold">AI에게 맡길 작업</h2></div>
              <p className="mt-2 text-sm leading-6 text-slate-400">조사, 문서 초안, 요약처럼 AI가 글을 만들어야 하는 요청만 여기로. 일정 챙기기는 위 메모를 이용해 주세요.</p>
              <Button asChild className="mt-4 bg-cyan-300 text-[#07101f] hover:bg-cyan-200"><Link href="/workroom">작업실 열기 <ChevronRight className="ml-1 h-4 w-4" /></Link></Button>
            </section>

            <details className="rounded-2xl border border-white/6 bg-white/[.015] p-4">
              <summary className="cursor-pointer list-none text-xs text-slate-500 [&::-webkit-details-marker]:hidden">시스템 연결 상태 (개발용) · 자세히</summary>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span>Notion <Badge className={`${connectionTones[connectionStatus]} ml-1 hover:bg-transparent`}>{connectionLabels[connectionStatus]}</Badge></span>
                <span>저장 상태 · {persistenceLabels[persistence.status]}</span>
                <span>조회 시도 · {formatKst(snapshot.connection.checkedAt)}</span>
              </div>
            </details>
          </div>
        </section>
      </div>
      <MobileNav active="home" />
    </main>
  );
}
