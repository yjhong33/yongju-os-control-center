import { Activity, BookOpenCheck, Boxes, CheckCircle2, ChevronRight, CircleDashed, Clock3, Command, FileSearch, Gauge, Inbox, Layers3, LockKeyhole, Mail, PackageCheck, PanelLeft, Search, ShieldCheck, Sparkles, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { getMissionControlSnapshot } from "@/lib/notion/mission-control-data";

const nav = [
  [Gauge, "Mission Control", true],
  [Command, "Command Center", false],
  [Layers3, "Projects", false],
  [ShieldCheck, "Approval Queue", false],
  [FileSearch, "Mail & Files", false],
  [Activity, "Runs", false],
] as const;

const projectVisuals = {
  "YONGJU OS Control Center": { tone: "blue", icon: Boxes },
  "Lam Research 적응": { tone: "amber", icon: BookOpenCheck },
  "자동 말림 포장재": { tone: "rose", icon: PackageCheck },
} as const;

export default async function Home() {
  const snapshot = await getMissionControlSnapshot();
  const approval = snapshot.approvals[0];
  return (
    <main className="min-h-screen bg-[#07101f] text-slate-100">
      <div className="grid min-h-screen lg:grid-cols-[258px_minmax(0,1fr)]">
        <aside className="hidden border-r border-white/8 bg-[#091426] px-5 py-6 lg:flex lg:flex-col">
          <div className="flex items-center gap-3 px-2">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-400 text-[#07101f] shadow-[0_0_30px_rgba(34,211,238,.24)]"><Sparkles className="h-5 w-5" /></div>
            <div><p className="font-semibold tracking-tight">YONGJU OS</p><p className="text-xs text-slate-500">CONTROL CENTER</p></div>
          </div>
          <nav className="mt-9 space-y-1" aria-label="주요 메뉴">
            {nav.map(([Icon, label, active]) => (
              <button key={label} type="button" className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${active ? "bg-cyan-400/12 text-cyan-300" : "text-slate-400 hover:bg-white/5 hover:text-slate-100"}`}>
                <Icon className="h-[18px] w-[18px]" /><span>{label}</span>
                {label === "Approval Queue" && <span className="ml-auto rounded-full bg-amber-400/15 px-2 py-0.5 text-xs text-amber-300">1</span>}
              </button>
            ))}
          </nav>
          <div className="mt-auto rounded-2xl border border-white/8 bg-white/[.03] p-4">
            <div className="flex items-center gap-2 text-sm text-slate-300"><LockKeyhole className="h-4 w-4 text-emerald-400" />Owner-only</div>
            <p className="mt-2 text-xs leading-5 text-slate-500">외부 발송과 공개는 승인 후에만 실행됩니다.</p>
          </div>
        </aside>

        <section className="min-w-0">
          <header className="flex h-16 items-center justify-between border-b border-white/8 px-4 sm:px-7">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" className="text-slate-400 lg:hidden" aria-label="메뉴 열기"><PanelLeft className="h-5 w-5" /></Button>
              <div><h1 className="text-base font-semibold sm:text-lg">Mission Control</h1><p className="hidden text-xs text-slate-500 sm:block">2026년 9월 26일 · Day 1</p></div>
            </div>
            <div className="flex items-center gap-2">
              <Badge className="border-amber-400/20 bg-amber-400/10 text-amber-300 hover:bg-amber-400/10"><span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-amber-400" />Notion 연결 전</Badge>
              <Button variant="ghost" size="icon" className="text-slate-400" aria-label="검색"><Search className="h-5 w-5" /></Button>
            </div>
          </header>

          <div className="mx-auto max-w-[1480px] space-y-6 p-4 sm:p-7">
            <section className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(330px,.55fr)]">
              <div className="overflow-hidden rounded-3xl border border-cyan-400/15 bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,.13),transparent_42%),linear-gradient(145deg,#0d1c33,#0a1629)] p-5 shadow-2xl shadow-black/20 sm:p-7">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-sm text-cyan-300"><CircleDashed className="h-4 w-4" />메인 프로젝트 · Phase 1</div>
                    <h2 className="mt-3 max-w-2xl text-2xl font-semibold tracking-tight sm:text-3xl">YONGJU OS Control Center</h2>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400 sm:text-base">명령, 검색, 결과, 승인을 한 화면에서 통제하는 개인용 실행 운영체제를 구축하고 있습니다.</p>
                    <div className="mt-4 inline-flex max-w-full items-center gap-3 rounded-2xl border border-cyan-300/15 bg-cyan-300/[.06] px-3.5 py-3" role="status">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-cyan-300/10 text-cyan-300"><CircleDashed className="h-4 w-4" /></span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-200">개발 시스템 · 연결 완료</p>
                        <p className="mt-0.5 text-xs text-slate-500">첫 Codex 왕복 구현 완료 · PR 검토 대기</p>
                      </div>
                    </div>
                  </div>
                  <div className="hidden h-14 w-14 shrink-0 place-items-center rounded-2xl border border-cyan-300/15 bg-cyan-300/8 sm:grid"><Wrench className="h-6 w-6 text-cyan-300" /></div>
                </div>
                <div className="mt-7 flex items-end gap-4"><strong className="text-4xl font-semibold tabular-nums">20%</strong><span className="pb-1 text-sm text-slate-500">전체 MVP 기준</span></div>
                <Progress value={20} className="mt-3 h-2 bg-white/8 [&>div]:bg-cyan-400" />
                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  {[[CheckCircle2,"완료","헌장·실행 규칙"],[Activity,"현재","Mission Control"],[ChevronRight,"다음","실데이터 연결"]].map(([Icon,label,detail]) => (
                    <div key={String(label)} className="rounded-2xl border border-white/8 bg-black/10 p-3.5">
                      <div className="flex items-center gap-2 text-xs text-slate-500"><Icon className="h-3.5 w-3.5 text-cyan-300" />{label}</div>
                      <p className="mt-1.5 text-sm font-medium text-slate-200">{detail}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-white/8 bg-[#0b1729] p-5 sm:p-6">
                <div className="flex items-center justify-between"><div><p className="text-sm text-slate-500">오늘의 초점</p><h2 className="mt-1 font-semibold">첫 작동 화면 완성</h2></div><span className="rounded-xl bg-amber-400/10 p-2.5 text-amber-300"><Clock3 className="h-5 w-5" /></span></div>
                <div className="mt-6 space-y-4">
                  {[["01","Mission Control UI","완료"],["02","비공개 배포","진행 중"],["03","Notion 읽기 연결","다음"]].map(([n,title,state]) => (
                    <div key={n} className="flex items-center gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/5 text-xs text-slate-500">{n}</span><span className="min-w-0 flex-1 text-sm text-slate-300">{title}</span><span className="text-xs text-slate-500">{state}</span></div>
                  ))}
                </div>
                <div className="mt-6 rounded-2xl border border-amber-400/10 bg-amber-400/[.05] p-4"><p className="text-xs font-medium text-amber-300">데이터 연결 상태</p><p className="mt-1.5 text-sm text-slate-300">{snapshot.connection.message}</p></div>
              </div>
            </section>

            <section>
              <div className="mb-3 flex items-end justify-between"><div><p className="text-xs font-medium uppercase tracking-[.16em] text-slate-600">Live tracks</p><h2 className="mt-1 text-lg font-semibold">프로젝트 건강도</h2></div><Button variant="ghost" size="sm" className="text-slate-400">전체 보기 <ChevronRight className="ml-1 h-4 w-4" /></Button></div>
              <div className="grid gap-4 md:grid-cols-3">
                {snapshot.projects.map((project) => { const visual=projectVisuals[project.name as keyof typeof projectVisuals] ?? projectVisuals["YONGJU OS Control Center"]; const Icon=visual.icon; return (
                  <article key={project.name} className="rounded-2xl border border-white/8 bg-[#0b1729] p-5 transition hover:-translate-y-0.5 hover:border-white/15">
                    <div className="flex items-start justify-between gap-3"><span className="rounded-xl bg-white/5 p-2.5"><Icon className="h-5 w-5 text-slate-300" /></span><span className={`status-pill ${visual.tone}`}>{project.state}</span></div>
                    <h3 className="mt-5 font-semibold">{project.name}</h3><p className="mt-1 text-sm text-slate-500">{project.meta}</p>
                    <div className="mt-5 flex items-center justify-between text-xs text-slate-500"><span>진척</span><span>{project.progress}%</span></div>
                    <Progress value={project.progress} className="mt-2 h-1.5 bg-white/8 [&>div]:bg-slate-400" />
                    <div className="mt-5 border-t border-white/6 pt-4"><p className="text-xs text-slate-600">다음 증거</p><p className="mt-1 text-sm text-slate-300">{project.nextAction}</p></div>
                  </article>
                );})}
              </div>
            </section>

            <section className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,.65fr)]">
              <div className="rounded-2xl border border-white/8 bg-[#0b1729] p-5 sm:p-6">
                <div className="flex items-center gap-2"><Command className="h-5 w-5 text-cyan-300" /><h2 className="font-semibold">명령하기</h2><Badge variant="outline" className="ml-auto border-white/10 text-slate-500">Phase 2 예정</Badge></div>
                <Textarea disabled aria-label="명령 입력" placeholder="예: 오늘 프로젝트 상태를 확인하고 가장 중요한 내부 작업을 진행해줘" className="mt-4 min-h-24 resize-none border-white/8 bg-[#07101f] text-base placeholder:text-slate-600" />
                <div className="mt-3 flex items-center justify-between gap-3"><p className="text-xs text-slate-600">실제 데이터 연결 후 활성화됩니다.</p><Button disabled className="bg-cyan-400 text-[#07101f]">실행</Button></div>
              </div>
              <div className="rounded-2xl border border-amber-400/10 bg-[#0b1729] p-5 sm:p-6">
                <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Inbox className="h-5 w-5 text-amber-300" /><h2 className="font-semibold">승인 큐</h2></div><span className="rounded-full bg-amber-400/10 px-2.5 py-1 text-xs text-amber-300">{snapshot.approvals.length}건</span></div>
                <div className="mt-5 rounded-xl border border-white/7 bg-black/10 p-4"><div className="flex items-start gap-3"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><div><p className="text-sm font-medium">{approval?.title ?? "승인 대기 없음"}</p><p className="mt-1 text-xs leading-5 text-slate-500">{approval ? "발송하지 않고 대기 중 · 비기밀 자료 검토" : "현재 승인할 작업이 없습니다."}</p></div></div></div>
                <p className="mt-4 flex items-center gap-2 text-xs text-slate-600"><ShieldCheck className="h-3.5 w-3.5" />승인 전에는 외부 행동이 실행되지 않습니다.</p>
              </div>
            </section>
          </div>
        </section>
      </div>
    </main>
  );
}
