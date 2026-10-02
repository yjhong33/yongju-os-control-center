import Link from "next/link";
import { Activity, BookOpenCheck, Boxes, CheckCircle2, ChevronRight, CircleDashed, Clock3, Command, FileSearch, Gauge, Inbox, Layers3, LockKeyhole, Mail, NotebookPen, PackageCheck, ShieldCheck, Sparkles, Wrench, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getMissionControlSnapshot } from "@/lib/notion/mission-control-data";
import { buildMissionControlModels, buildOperationalFocus, normalizeFeatureStatus } from "@/lib/mission-control-status.mjs";
import MobileNav from "@/app/components/mobile-nav";
import MobilePageHeader from "@/app/components/mobile-page-header";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const nav = [
  [Gauge, "Mission Control", true, "/"],
  [NotebookPen, "Lam 학습일지", false, "/lam-journal"],
  [Command, "AI 작업실", false, "/workroom"],
  [Layers3, "나의 삶", false, "/life"],
  [ShieldCheck, "Approval Queue", false, null],
  [FileSearch, "Mail & Files", false, null],
  [Activity, "Runs", false, null],
] as const;

const projectVisuals = {
  "YQ-20": { tone: "blue", icon: Boxes },
  "YQ-14": { tone: "rose", icon: PackageCheck },
  "YQ-8": { tone: "amber", icon: BookOpenCheck },
} as const;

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

const persistenceTones = {
  available: "text-emerald-300",
  empty: "text-slate-400",
  stale: "text-amber-300",
  expired: "text-slate-400",
  schema_mismatch: "text-rose-300",
  migration_missing: "text-rose-300",
  unavailable: "text-rose-300",
} as const;

const recoveryLabels = {
  healthy: "정상",
  waiting: "대기",
  attention: "확인 필요",
  blocked: "승인 경계",
} as const;

const recoveryTones = {
  healthy: "text-emerald-300",
  waiting: "text-sky-300",
  attention: "text-amber-300",
  blocked: "text-rose-300",
} as const;

const featureLabels = { available: "사용 가능", limited: "제한적", planned: "예정", disabled: "비활성" } as const;
const featureTones = {
  available: "border-emerald-400/15 bg-emerald-400/[.06] text-emerald-300",
  limited: "border-amber-400/15 bg-amber-400/[.06] text-amber-300",
  planned: "border-sky-400/15 bg-sky-400/[.06] text-sky-300",
  disabled: "border-slate-400/10 bg-slate-400/[.04] text-slate-400",
} as const;
const executionLabels = { next: "다음", in_progress: "진행 중", completed: "완료", approval_required: "승인 필요", blocked: "막힘" } as const;
const executionTones = { next: "text-sky-300", in_progress: "text-cyan-300", completed: "text-emerald-300", approval_required: "text-amber-300", blocked: "text-rose-300" } as const;
const freshnessLabels = { fresh: "최신", attention: "주의", stale: "오래됨" } as const;
const freshnessTones = { fresh: "text-emerald-300", attention: "text-amber-300", stale: "text-slate-500" } as const;
const focusTones = {
  healthy: "border-emerald-400/15 bg-emerald-400/[.06] text-emerald-300",
  continuing: "border-cyan-400/15 bg-cyan-400/[.06] text-cyan-300",
  user_action: "border-sky-400/15 bg-sky-400/[.06] text-sky-300",
  attention: "border-amber-400/15 bg-amber-400/[.06] text-amber-300",
  approval: "border-orange-400/15 bg-orange-400/[.06] text-orange-300",
  blocked: "border-rose-400/15 bg-rose-400/[.06] text-rose-300",
} as const;

function freshnessProofLabel(freshness: { status: keyof typeof freshnessLabels; verified: boolean }) {
  return `${freshness.verified ? "검증됨" : "검증 필요"} · ${freshnessLabels[freshness.status]}`;
}

function formatKst(value?: string) {
  if (!value) return "없음";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

export default async function Home() {
  const snapshot = await getMissionControlSnapshot();
  const approval = snapshot.approvals[0];
  const primary = snapshot.projects.find((project) => project.id === "YQ-20");
  const connectionStatus = snapshot.connection.status;
  const hasProjects = snapshot.projects.length > 0;
  const persistence = snapshot.persistence ?? {
    available: false,
    status: "unavailable" as const,
    schemaVersion: null,
    lastStoredAt: null,
    lastAttemptAt: null,
    lastFailure: null,
  };
  const recoveryCheck = snapshot.recoveryCheck ?? {
    mode: "inspection_only" as const,
    verdict: "attention" as const,
    recommendedAction: "D1 상태 확인",
    approvalRequired: true,
    livePathAvailable: connectionStatus === "connected" || connectionStatus === "empty",
    automaticAction: false as const,
  };
  const dataLabel = snapshot.source === "notion_live" ? "Notion live 데이터" : "Notion fallback 데이터";
  const features = normalizeFeatureStatus(undefined, new Date(), {
    notionLastSuccessAt: snapshot.connection.lastSuccessAt,
    persistenceLastStoredAt: persistence.lastStoredAt,
    recoveryCheckedAt: snapshot.connection.checkedAt,
  });
  const { recentRuns: runs, executionBoard, intervention } = buildMissionControlModels();
  const operationalFocus = buildOperationalFocus({
    connectionStatus,
    persistenceStatus: persistence.status,
    recoveryCheck,
    intervention,
  });
  return (
    <main className="min-h-screen bg-[#07101f] pb-24 text-slate-100 lg:pb-0">
      <div className="grid min-h-screen lg:grid-cols-[258px_minmax(0,1fr)]">
        <aside className="hidden border-r border-white/8 bg-[#091426] px-5 py-6 lg:flex lg:flex-col">
          <div className="flex items-center gap-3 px-2">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-400 text-[#07101f] shadow-[0_0_30px_rgba(34,211,238,.24)]"><Sparkles className="h-5 w-5" /></div>
            <div><p className="font-semibold tracking-tight">YONGJU OS</p><p className="text-xs text-slate-500">CONTROL CENTER</p></div>
          </div>
          <nav className="mt-9 space-y-1" aria-label="주요 메뉴">
            {nav.map(([Icon, label, active, href]) => {
              const className = `flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${active ? "bg-cyan-400/12 text-cyan-300" : "text-slate-400 hover:bg-white/5 hover:text-slate-100"}`;
              const content = <><Icon className="h-[18px] w-[18px]" /><span>{label}</span>{label === "Approval Queue" && <span className="ml-auto rounded-full bg-amber-400/15 px-2 py-0.5 text-xs text-amber-300">{snapshot.approvals.length}</span>}</>;
              return href ? <Link key={label} href={href} className={className}>{content}</Link> : <div key={label} aria-disabled="true" title={`${label}은 다음 개발 단계에서 연결됩니다.`} className={`${className} cursor-not-allowed opacity-45`}>{content}<span className="ml-auto text-[11px] text-slate-600">준비 중</span></div>;
            })}
          </nav>
          <div className="mt-auto rounded-2xl border border-white/8 bg-white/[.03] p-4">
            <div className="flex items-center gap-2 text-sm text-slate-300"><LockKeyhole className="h-4 w-4 text-emerald-400" />Owner-only</div>
            <p className="mt-2 text-xs leading-5 text-slate-500">외부 발송과 공개는 승인 후에만 실행됩니다.</p>
          </div>
        </aside>

        <section className="min-w-0">
          <header className="flex h-16 items-center justify-between border-b border-white/8 px-4 sm:px-7">
            <div className="flex items-center gap-3">
              <Button asChild variant="ghost" size="icon" className="text-slate-400 lg:hidden" aria-label="나의 삶 작업공간"><Link href="/life"><Layers3 className="h-5 w-5" /></Link></Button>
              <div><h1 className="text-base font-semibold sm:text-lg">Mission Control</h1><p className="hidden text-xs text-slate-500 sm:block">조회 시도 · {formatKst(snapshot.connection.checkedAt)}</p></div>
            </div>
            <div className="flex items-center gap-2">
              <Badge className={`${connectionTones[connectionStatus]} hover:bg-transparent`}><span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />{connectionLabels[connectionStatus]}</Badge>
              <Button asChild variant="ghost" className="px-2 text-slate-400 hover:text-cyan-300 sm:px-3"><Link href="/lam-journal"><NotebookPen className="h-4 w-4" /><span className="hidden sm:inline">학습일지</span></Link></Button>
              <Button asChild variant="ghost" size="icon" className="text-slate-400" aria-label="나의 삶 작업공간"><Link href="/life"><Layers3 className="h-5 w-5" /></Link></Button>
            </div>
          </header>

          <div className="mx-auto max-w-[1480px] px-4 pt-5 sm:px-7 lg:hidden"><MobilePageHeader icon={<Gauge className="h-5 w-5" />} eyebrow="현재 위치 · Mission Control" title="오늘 무엇을 먼저 할지 보는 곳" description="진행 상태와 다음 행동을 확인하고, 필요한 작업을 AI 작업실에 맡깁니다." action={{ href: "/workroom", label: "AI에게 작업 맡기기" }} /></div>

          <div className="mx-auto max-w-[1480px] space-y-6 p-4 sm:p-7">
            <section className="grid gap-4 rounded-3xl border border-white/8 bg-[#0b1729] p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,.45fr)] lg:items-center" aria-label="지금 판단">
              <div>
                <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${focusTones[operationalFocus.status as keyof typeof focusTones]}`}>{operationalFocus.label}</span>
                <h2 className="mt-3 text-xl font-semibold tracking-tight text-slate-100">{operationalFocus.title}</h2>
                <p className="mt-1.5 text-sm leading-6 text-slate-400">{operationalFocus.detail}</p>
              </div>
              <div className="rounded-2xl border border-white/7 bg-black/10 p-4">
                <p className="text-xs font-medium uppercase tracking-[.14em] text-slate-600">최우선 행동</p>
                <p className="mt-2 text-sm font-medium leading-6 text-slate-200">{operationalFocus.nextAction}</p>
              </div>
            </section>
            <section className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(360px,.85fr)]" aria-label="운영 현황">
              <div className="rounded-3xl border border-white/8 bg-[#0b1729] p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-medium uppercase tracking-[.16em] text-cyan-400/70">Today</p><h2 className="mt-1 text-lg font-semibold">오늘의 실행 보드</h2></div><Badge className="border-cyan-400/15 bg-cyan-400/[.07] text-cyan-300">단일 원장 적용</Badge></div>
                <div className="mt-5 space-y-2">
                  {executionBoard.map((item) => <div key={item.id} className="grid gap-2 rounded-2xl border border-white/7 bg-black/10 p-4 sm:grid-cols-[90px_minmax(0,1fr)_auto] sm:items-center"><span className={`text-xs font-medium ${executionTones[item.status as keyof typeof executionTones]}`}>{executionLabels[item.status as keyof typeof executionLabels]}</span><div><p className="text-sm font-medium text-slate-200">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.nextAction}</p></div><span className={`text-xs ${freshnessTones[item.freshness.status as keyof typeof freshnessTones]}`}>{freshnessProofLabel(item.freshness)}</span></div>)}
                  {executionBoard.length === 0 && <p className="rounded-2xl border border-dashed border-white/10 p-5 text-sm text-slate-500">오늘 표시할 검증된 실행 항목이 없습니다.</p>}
                </div>
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">{runs.map((run) => <span key={run.task} className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />{run.task} · 검증됨 · {freshnessLabels[run.freshness.status as keyof typeof freshnessLabels]}</span>)}</div>
                <p className="mt-3 text-xs text-slate-600">최근 완료·오늘 실행·사용자 개입은 하나의 검증 원장에서 파생됩니다. 사용자 행동은 24시간 이내 항목만 표시하며 placeholder를 승인 요청으로 계산하지 않습니다.</p>
                <div className="mt-4 grid gap-2 border-t border-white/7 pt-4 sm:grid-cols-4" aria-label="사용자 개입 경계">
                  <div className="rounded-xl bg-cyan-400/[.05] p-3"><p className="text-xs text-cyan-300">AI 계속 진행</p><p className="mt-1 text-sm font-medium">{intervention.aiContinue.length}건</p></div>
                  <div className="rounded-xl bg-sky-400/[.05] p-3"><p className="text-xs text-sky-300">용주 확인</p><p className="mt-1 text-sm font-medium">{intervention.userActions.length}건</p></div>
                  <div className="rounded-xl bg-amber-400/[.05] p-3"><p className="text-xs text-amber-300">승인 필요</p><p className="mt-1 text-sm font-medium">{intervention.approvals.length}건</p></div>
                  <div className="rounded-xl bg-rose-400/[.05] p-3"><p className="text-xs text-rose-300">현재 막힘</p><p className="mt-1 text-sm font-medium">{intervention.blocked.length}건</p></div>
                </div>
                {intervention.userActions.length > 0 && <div className="mt-3 grid gap-2 sm:grid-cols-2">{intervention.userActions.map((item) => <div key={item.id} className="rounded-xl border border-sky-400/10 bg-sky-400/[.03] p-3"><p className="text-sm font-medium text-slate-200">{item.title}</p><p className="mt-1 text-xs text-slate-500">이유 · {item.reason}</p><p className="mt-1 text-xs text-sky-300">다음 · {item.nextAction}</p></div>)}</div>}
              </div>
              <div className="rounded-3xl border border-white/8 bg-[#0b1729] p-5 sm:p-6">
                <div className="flex items-center gap-2"><Zap className="h-5 w-5 text-amber-300" /><h2 className="font-semibold">실제 사용 가능한 기능</h2><span className="ml-auto text-xs text-slate-500">{features.filter((feature) => feature.status === "available").length}개 사용 가능</span></div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                  {features.map((feature) => <div key={feature.id} className="rounded-xl border border-white/7 bg-black/10 p-3"><div className="flex items-center justify-between gap-2"><p className="text-sm font-medium text-slate-200">{feature.name}</p><span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] ${featureTones[feature.status as keyof typeof featureTones]}`}>{featureLabels[feature.status as keyof typeof featureLabels]}</span></div><p className="mt-1 text-xs leading-5 text-slate-500">{feature.detail}</p><p className={`mt-2 text-xs ${freshnessTones[feature.freshness.status as keyof typeof freshnessTones]}`}>{feature.evidenceSource} · {freshnessProofLabel(feature.freshness)}</p></div>)}
                </div>
              </div>
            </section>
            <section className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(330px,.55fr)]">
              <div className="overflow-hidden rounded-3xl border border-cyan-400/15 bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,.13),transparent_42%),linear-gradient(145deg,#0d1c33,#0a1629)] p-5 shadow-2xl shadow-black/20 sm:p-7">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-sm text-cyan-300"><CircleDashed className="h-4 w-4" />{primary?.id ?? "핵심 퀘스트"} · Phase 2</div>
                    <h2 className="mt-3 max-w-2xl text-2xl font-semibold tracking-tight sm:text-3xl">{primary?.name ?? "표시할 핵심 퀘스트 없음"}</h2>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400 sm:text-base">명령, 검색, 결과, 승인을 한 화면에서 통제하는 개인용 실행 운영체제를 구축하고 있습니다.</p>
                    <div className="mt-4 inline-flex max-w-full items-center gap-3 rounded-2xl border border-cyan-300/15 bg-cyan-300/[.06] px-3.5 py-3" role="status">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-cyan-300/10 text-cyan-300"><CircleDashed className="h-4 w-4" /></span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-200">개발 시스템 · 연결 완료</p>
                        <p className="mt-0.5 text-xs text-slate-500">첫 Codex 왕복 실행 확인</p>
                      </div>
                    </div>
                  </div>
                  <div className="hidden h-14 w-14 shrink-0 place-items-center rounded-2xl border border-cyan-300/15 bg-cyan-300/8 sm:grid"><Wrench className="h-6 w-6 text-cyan-300" /></div>
                </div>
                <div className="mt-7 flex flex-wrap items-end gap-3"><strong className="text-2xl font-semibold">{primary?.status ?? connectionLabels[connectionStatus]}</strong><span className="pb-0.5 text-sm text-slate-500">{primary ? `${primary.priority} · ${primary.owner}` : "live 결과 없음"}</span></div>
                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  {[[CheckCircle2,"완료","GitHub·Codex 왕복"],[Activity,"현재",dataLabel],[ChevronRight,"다음",primary?.nextAction ?? "연결 상태 확인"]].map(([Icon,label,detail]) => (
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
                  {[["01","Mission Control UI","완료"],["02","Private 개발 왕복","완료"],["03","Notion 핵심 읽기",connectionLabels[connectionStatus]]].map(([n,title,state]) => (
                    <div key={n} className="flex items-center gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/5 text-xs text-slate-500">{n}</span><span className="min-w-0 flex-1 text-sm text-slate-300">{title}</span><span className="text-xs text-slate-500">{state}</span></div>
                  ))}
                </div>
                <div className="mt-6 rounded-2xl border border-amber-400/10 bg-amber-400/[.05] p-4">
                  <div className="flex items-center justify-between gap-3"><p className="text-xs font-medium text-amber-300">Notion 연결</p><span className="text-xs text-slate-500">{connectionLabels[connectionStatus]}</span></div>
                  <p className="mt-1.5 text-sm text-slate-300">{snapshot.connection.message}</p>
                  <dl className="mt-3 grid gap-1 text-xs text-slate-500"><div className="flex justify-between gap-3"><dt>조회 시도</dt><dd>{formatKst(snapshot.connection.checkedAt)}</dd></div><div className="flex justify-between gap-3"><dt>마지막 성공</dt><dd>{formatKst(snapshot.connection.lastSuccessAt)}</dd></div></dl>
                  <div className="my-3 border-t border-white/7" />
                  <div className="flex items-center justify-between gap-3"><p className="text-xs font-medium text-sky-300">영속 snapshot</p><span className={`text-xs ${persistenceTones[persistence.status]}`}>{persistenceLabels[persistence.status]}</span></div>
                  <dl className="mt-2 grid gap-1 text-xs text-slate-500"><div className="flex justify-between gap-3"><dt>마지막 저장</dt><dd>{formatKst(persistence.lastStoredAt ?? undefined)}</dd></div><div className="flex justify-between gap-3"><dt>최근 시도</dt><dd>{formatKst(persistence.lastAttemptAt ?? undefined)}</dd></div><div className="flex justify-between gap-3"><dt>schema</dt><dd>{persistence.schemaVersion == null ? "확인 불가" : `v${persistence.schemaVersion}`}</dd></div><div className="flex justify-between gap-3"><dt>최근 실패</dt><dd>{persistence.lastFailure ?? "없음"}</dd></div></dl>
                  <div className="my-3 border-t border-white/7" />
                  <div className="flex items-center justify-between gap-3"><p className="text-xs font-medium text-violet-300">복구 점검 · 읽기 전용</p><span className={`text-xs ${recoveryTones[recoveryCheck.verdict]}`}>{recoveryLabels[recoveryCheck.verdict]}</span></div>
                  <dl className="mt-2 grid gap-1 text-xs text-slate-500"><div className="flex justify-between gap-3"><dt>권장 조치</dt><dd className="text-right text-slate-300">{recoveryCheck.recommendedAction}</dd></div><div className="flex justify-between gap-3"><dt>live 경로</dt><dd>{recoveryCheck.livePathAvailable ? "유지" : "실패 상태"}</dd></div><div className="flex justify-between gap-3"><dt>자동 실행</dt><dd>없음</dd></div><div className="flex justify-between gap-3"><dt>승인</dt><dd>{recoveryCheck.approvalRequired ? "production 변경 전 필요" : "불필요"}</dd></div></dl>
                </div>
              </div>
            </section>

            <section>
              <div className="mb-3 flex items-end justify-between"><div><p className="text-xs font-medium uppercase tracking-[.16em] text-slate-600">Live tracks</p><h2 className="mt-1 text-lg font-semibold">프로젝트 건강도</h2></div><Button asChild variant="ghost" size="sm" className="text-slate-400"><Link href="/life#projects">나의 프로젝트 <ChevronRight className="ml-1 h-4 w-4" /></Link></Button></div>
              <div className="grid gap-4 md:grid-cols-3">
                {snapshot.projects.map((project) => { const visual=projectVisuals[project.id as keyof typeof projectVisuals] ?? projectVisuals["YQ-20"]; const Icon=visual.icon; return (
                  <article key={project.name} className="rounded-2xl border border-white/8 bg-[#0b1729] p-5 transition hover:-translate-y-0.5 hover:border-white/15">
                    <div className="flex items-start justify-between gap-3"><span className="rounded-xl bg-white/5 p-2.5"><Icon className="h-5 w-5 text-slate-300" /></span><span className={`status-pill ${visual.tone}`}>{project.status}</span></div>
                    <h3 className="mt-5 font-semibold">{project.name}</h3><p className="mt-1 text-sm text-slate-500">{project.id} · {project.priority} · {project.owner}</p>
                    <div className="mt-5 border-t border-white/6 pt-4"><p className="text-xs text-slate-600">다음 행동</p><p className="mt-1 text-sm text-slate-300">{project.nextAction}</p><p className="mt-3 text-xs text-slate-600">Notion 업데이트 · {new Date(project.updatedAt).toLocaleDateString("ko-KR")}</p></div>
                  </article>
                );})}
                {!hasProjects && <div className="rounded-2xl border border-dashed border-white/10 bg-[#0b1729] p-6 md:col-span-3"><p className="font-medium text-slate-300">표시할 핵심 퀘스트가 없습니다.</p><p className="mt-2 text-sm text-slate-500">{snapshot.connection.message}</p></div>}
              </div>
            </section>

            <section className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,.65fr)]">
              <div className="rounded-2xl border border-white/8 bg-[#0b1729] p-5 sm:p-6">
                <div className="flex items-center gap-2"><Command className="h-5 w-5 text-cyan-300" /><h2 className="font-semibold">AI에게 맡길 작업</h2><Badge variant="outline" className="ml-auto border-cyan-300/15 text-cyan-200">내부 실행 가능</Badge></div>
                <p className="mt-4 text-sm leading-6 text-slate-400">요청을 저장하고 내부 실행 계획을 만든 뒤 결과를 검토 완료하거나 수정 요청할 수 있습니다.</p>
                <div className="mt-4 flex items-center justify-between gap-3"><p className="text-sm text-slate-500">현재는 AI 모델과 외부 서비스 없이 내부에서만 실행됩니다.</p><Button asChild className="bg-cyan-300 text-[#07101f] hover:bg-cyan-200"><Link href="/workroom">작업실 열기 <ChevronRight className="ml-1 h-4 w-4" /></Link></Button></div>
              </div>
              <div className="rounded-2xl border border-amber-400/10 bg-[#0b1729] p-5 sm:p-6">
                <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Inbox className="h-5 w-5 text-amber-300" /><h2 className="font-semibold">승인 큐</h2></div><span className="rounded-full bg-amber-400/10 px-2.5 py-1 text-xs text-amber-300">{snapshot.approvals.length}건</span></div>
                <div className="mt-5 rounded-xl border border-white/7 bg-black/10 p-4"><div className="flex items-start gap-3"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><div><p className="text-sm font-medium">{approval?.title ?? "승인 대기 없음"}</p><p className="mt-1 text-xs leading-5 text-slate-500">{approval ? "발송하지 않고 대기 중 · 비기밀 자료 검토" : "현재 승인할 작업이 없습니다."}</p></div></div></div>
                <p className="mt-4 flex items-center gap-2 text-xs text-slate-600"><ShieldCheck className="h-3.5 w-3.5" />승인 큐는 아직 Notion 실데이터에 연결되지 않았습니다.</p>
              </div>
            </section>
          </div>
        </section>
      </div>
      <MobileNav active="home" />
    </main>
  );
}
