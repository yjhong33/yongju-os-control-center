"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bot,
  CalendarDays,
  CheckCircle2,
  CircleCheck,
  CircleDashed,
  Eye,
  FileText,
  LoaderCircle,
  Play,
  Plus,
  RotateCcw,
  SearchCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";

type Goal = { id: string; title: string };
type Project = { id: string; title: string; goalId: string | null };
type WorkRequest = {
  id: string;
  requestText: string;
  desiredOutput: string | null;
  requestedRole: string;
  goalId: string | null;
  projectId: string | null;
  status: string;
  createdAt: string;
  runId: string | null;
  runStatus: string | null;
  executionMode: string | null;
  outputText: string | null;
  runCreatedAt: string | null;
  reviewDecision: string | null;
  reviewNote: string | null;
  reviewCreatedAt: string | null;
};

const roleLabels: Record<string, string> = {
  researcher: "리서치",
  project_manager: "프로젝트 관리",
  document_writer: "문서 작성",
  learning_coach: "학습 코치",
  quality_reviewer: "품질 검토",
};

export default function WorkroomWorkspace({ requests, goals, projects, runtimeConfigured }: { requests: WorkRequest[]; goals: Goal[]; projects: Project[]; runtimeConfigured: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch("/api/ai-requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = await response.json() as { error?: string; fields?: { note?: string } };
      if (!response.ok) {
        setMessage(result.error ?? "요청을 저장하지 못했습니다. 입력 내용을 확인해 주세요.");
        return;
      }
      form.reset();
      setMessage("요청을 저장했습니다. 연결 완료 후 요청함에서 ‘AI 초안 생성’을 눌러 주세요.");
      router.refresh();
    } catch {
      setMessage("연결을 확인하고 다시 시도해 주세요. 작성 내용은 그대로 남아 있습니다.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)]">
      <section className="rounded-3xl border border-white/8 bg-[#0b1729] p-5 sm:p-6" aria-labelledby="new-request-title">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cyan-300/10 text-cyan-200"><Plus className="h-5 w-5" /></span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.15em] text-cyan-300/80">새 요청</p>
            <h2 id="new-request-title" className="mt-1 text-lg font-semibold">무엇을 맡기고 싶나요?</h2>
            <p className="mt-1 text-sm leading-6 text-slate-400">요청을 저장한 뒤 AI 초안을 생성하고 직접 검토할 수 있습니다.</p>
          </div>
        </div>
        <form onSubmit={submit} className="mt-5 space-y-4">
          <label className="block text-sm text-slate-300">요청 내용 <span className="text-rose-300">*</span><textarea name="requestText" required minLength={2} maxLength={12000} rows={7} placeholder="예: 포장재 특허의 공개 자료를 조사하고, 기존 기술과 비교표로 정리해줘." className="mt-1.5 w-full resize-y rounded-xl border border-white/10 bg-[#07101f] px-3 py-3 text-base leading-6 text-slate-100 placeholder:text-slate-600 focus:border-cyan-300/50 focus:outline-none focus:ring-2 focus:ring-cyan-300/15" /></label>
          <label className="block text-sm text-slate-300">완료되면 받고 싶은 결과 <textarea name="desiredOutput" maxLength={2000} rows={3} placeholder="예: 출처 링크가 포함된 1쪽 비교표 초안" className="mt-1.5 w-full resize-y rounded-xl border border-white/10 bg-[#07101f] px-3 py-3 text-base leading-6 text-slate-100 placeholder:text-slate-600 focus:border-cyan-300/50 focus:outline-none focus:ring-2 focus:ring-cyan-300/15" /></label>
          <label className="block text-sm text-slate-300">희망 담당 역할 <select name="requestedRole" defaultValue="document_writer" required className="mt-1.5 min-h-11 w-full rounded-xl border border-white/10 bg-[#07101f] px-3 py-2 text-base text-slate-100 focus:border-cyan-300/50 focus:outline-none"><option value="researcher">리서치 · 조사와 출처 정리</option><option value="project_manager">프로젝트 관리 · 단계와 다음 행동 정리</option><option value="document_writer">문서 작성 · 요청한 형식의 초안</option><option value="learning_coach">학습 코치 · 학습 내용과 복습 설계</option><option value="quality_reviewer">품질 검토 · 근거와 누락 확인</option></select></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-slate-300">관련 목표 (선택)<select name="goalId" defaultValue="" className="mt-1.5 min-h-11 w-full rounded-xl border border-white/10 bg-[#07101f] px-3 py-2 text-base text-slate-100 focus:border-cyan-300/50 focus:outline-none"><option value="">연결하지 않음</option>{goals.map((goal) => <option key={goal.id} value={goal.id}>{goal.title}</option>)}</select></label>
            <label className="block text-sm text-slate-300">관련 프로젝트 (선택)<select name="projectId" defaultValue="" className="mt-1.5 min-h-11 w-full rounded-xl border border-white/10 bg-[#07101f] px-3 py-2 text-base text-slate-100 focus:border-cyan-300/50 focus:outline-none"><option value="">연결하지 않음</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}</select></label>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button type="submit" disabled={pending} className="min-h-12 w-full bg-cyan-300 text-[#07101f] hover:bg-cyan-200 sm:w-auto">{pending ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}요청함에 저장</Button>
            {message && <p role="status" aria-live="polite" className="text-sm text-slate-300">{message}</p>}
          </div>
          <p className="text-xs leading-5 text-slate-500">저장 버튼은 요청만 보관합니다. AI 생성 시 요청과 수정 의견이 OpenAI로 전송되고 API 사용료가 발생합니다.</p>
        </form>
      </section>

      <section className="rounded-3xl border border-white/8 bg-[#0b1729] p-5 sm:p-6" aria-labelledby="inbox-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.15em] text-cyan-300/80"><SearchCheck className="h-4 w-4" />작업 목록</p><h2 id="inbox-title" className="mt-2 text-xl font-semibold">내 요청함</h2></div>
          <span className="text-sm text-slate-500">최근 100건</span>
        </div>
        <div className="mt-5 space-y-3">
          {requests.length === 0 ? <div className="rounded-2xl border border-dashed border-white/10 px-5 py-10 text-center"><Bot className="mx-auto h-7 w-7 text-slate-600" /><p className="mt-3 font-medium text-slate-300">저장된 요청이 없습니다</p><p className="mt-1 text-sm leading-6 text-slate-500">요청을 작성하면 실행 준비와 검토 흐름이 이곳에 표시됩니다.</p></div> : requests.map((request) => <RequestCard key={request.id} item={request} goals={goals} projects={projects} runtimeConfigured={runtimeConfigured} />)}
        </div>
      </section>
    </div>
  );
}

function RequestCard({ item, goals, projects, runtimeConfigured }: { item: WorkRequest; goals: Goal[]; projects: Project[]; runtimeConfigured: boolean }) {
  const router = useRouter();
  const [pendingAction, setPendingAction] = useState<"run" | "approve" | "revise" | null>(null);
  const [showRevision, setShowRevision] = useState(false);
  const [revisionNote, setRevisionNote] = useState("");
  const [message, setMessage] = useState("");
  const state = requestState(item.status);

  async function startRun() {
    setPendingAction("run");
    setMessage("");
    try {
      const response = await fetch(`/api/ai-requests/${encodeURIComponent(item.id)}/run`, { method: "POST" });
      const result = await response.json() as { error?: string; fields?: { note?: string } };
      if (!response.ok) { setMessage(result.error ?? "내부 실행 준비를 시작하지 못했습니다."); return; }
      setMessage("AI 초안을 만들었습니다. 결과를 확인하고 검토해 주세요.");
      router.refresh();
    } catch {
      setMessage("연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setPendingAction(null);
    }
  }

  async function review(decision: "approve" | "revise") {
    setPendingAction(decision);
    setMessage("");
    try {
      const response = await fetch(`/api/ai-requests/${encodeURIComponent(item.id)}/review`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision, note: decision === "revise" ? revisionNote : "" }),
      });
      const result = await response.json() as { error?: string; fields?: { note?: string } };
      if (!response.ok) { setMessage(result.fields?.note ?? result.error ?? "검토 결과를 저장하지 못했습니다."); return; }
      setMessage(decision === "approve" ? "검토를 완료했습니다." : "수정 요청을 저장했습니다. 새 AI 초안을 생성할 수 있습니다.");
      setShowRevision(false);
      router.refresh();
    } catch {
      setMessage("연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <article className="rounded-2xl border border-white/7 bg-[#081426]/75 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ${state.tone}`}>{state.icon}{state.label}</span>
        <span className="rounded-full border border-white/8 px-3 py-1 text-sm text-slate-300">희망 역할 · {roleLabels[item.requestedRole] ?? "확인 필요"}</span>
        <time className="ml-auto inline-flex items-center gap-1.5 text-sm text-slate-500"><CalendarDays className="h-3.5 w-3.5" />{formatKoreanDate(item.createdAt)}</time>
      </div>

      <p className="mt-4 whitespace-pre-wrap text-base leading-7 text-slate-200">{item.requestText}</p>
      {item.desiredOutput && <div className="mt-3 rounded-xl border border-white/6 bg-white/[.025] p-3"><p className="flex items-center gap-1.5 text-sm font-medium text-slate-300"><FileText className="h-4 w-4 text-cyan-200" />원하는 결과</p><p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-slate-400">{item.desiredOutput}</p></div>}

      {item.outputText && <section className="mt-4 rounded-2xl border border-cyan-300/15 bg-cyan-300/[.045] p-4" aria-label="실행 결과"><div className="flex flex-wrap items-center gap-2"><Eye className="h-4 w-4 text-cyan-200" /><h3 className="font-semibold text-cyan-100">실행 결과</h3><span className="text-xs text-cyan-100/55">{item.runStatus === "failed" ? "생성 실패" : item.executionMode?.startsWith("openai:") ? "OpenAI 생성" : "내부 계획 · AI 모델 미사용"}</span></div><pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-6 text-slate-300">{item.outputText}</pre>{item.runCreatedAt && <p className="mt-3 text-xs text-slate-500">실행 시각 · {formatKoreanDate(item.runCreatedAt)}</p>}</section>}

      {item.reviewDecision === "revise" && item.reviewNote && <div className="mt-3 rounded-xl border border-rose-300/15 bg-rose-300/[.04] p-3"><p className="text-sm font-medium text-rose-200">수정 요청</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-rose-100/70">{item.reviewNote}</p></div>}

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-white/7 pt-3 text-sm text-slate-500">
        <span>다음 행동 · {state.next}</span>
        {item.goalId && <span>목표 · {goals.find((goal) => goal.id === item.goalId)?.title ?? "보관된 목표"}</span>}
        {item.projectId && <span>프로젝트 · {projects.find((project) => project.id === item.projectId)?.title ?? "목표 미연결"}</span>}
      </div>

      <div className="mt-4">
        {(item.status === "waiting_for_runtime" || item.status === "revision_requested" || item.status === "failed" || (item.status === "running" && Date.now() - Date.parse(item.runCreatedAt ?? "") > 300000)) && <Button type="button" onClick={() => void startRun()} disabled={pendingAction !== null || !runtimeConfigured} className="min-h-12 w-full bg-cyan-300 text-[#07101f] hover:bg-cyan-200 sm:w-auto">{pendingAction === "run" ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : item.status === "revision_requested" ? <RotateCcw className="mr-2 h-4 w-4" /> : <Play className="mr-2 h-4 w-4" />}{!runtimeConfigured ? "OpenAI 연결 대기" : item.status === "revision_requested" ? "수정 반영해 AI 생성" : item.status === "failed" || item.status === "running" ? "AI 생성 다시 시도" : "AI 초안 생성"}</Button>}

        {item.status === "review_required" && <div className="space-y-3"><div className="grid gap-2 sm:flex"><Button type="button" onClick={() => void review("approve")} disabled={pendingAction !== null} className="min-h-12 bg-emerald-300 text-[#07101f] hover:bg-emerald-200">{pendingAction === "approve" ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <CircleCheck className="mr-2 h-4 w-4" />}검토 완료</Button><Button type="button" variant="outline" onClick={() => setShowRevision((value) => !value)} disabled={pendingAction !== null} className="min-h-12 border-rose-300/20 text-rose-200 hover:bg-rose-300/10"><RotateCcw className="mr-2 h-4 w-4" />수정 요청</Button></div>{showRevision && <div className="rounded-xl border border-white/8 bg-black/10 p-3"><label className="block text-sm text-slate-300">수정할 내용<textarea value={revisionNote} onChange={(event) => setRevisionNote(event.target.value)} maxLength={1000} rows={3} placeholder="예: 실행 단계에 담당자와 마감일을 추가해줘." className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#07101f] px-3 py-3 text-base leading-6 focus:border-rose-300/40 focus:outline-none" /></label><Button type="button" onClick={() => void review("revise")} disabled={pendingAction !== null} className="mt-3 min-h-11 w-full bg-rose-300 text-[#07101f] hover:bg-rose-200 sm:w-auto">{pendingAction === "revise" && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}수정 내용 저장</Button></div>}</div>}

        {item.status === "completed" && <p className="flex items-center gap-2 text-sm text-emerald-300"><CheckCircle2 className="h-4 w-4" />검토 완료 · 내부 작업 흐름이 종료되었습니다.</p>}
        {message && <p role="status" aria-live="polite" className="mt-3 text-sm text-slate-300">{message}</p>}
      </div>
    </article>
  );
}

function requestState(status: string) {
  if (status === "running") return { label: "AI 생성 중", next: "잠시 후 새로고침 · 5분 이상 중단 시 다시 시도", tone: "bg-cyan-300/10 text-cyan-100", icon: <LoaderCircle className="h-3.5 w-3.5" /> };
  if (status === "failed") return { label: "실행 실패", next: "원인을 확인한 뒤 직접 다시 시도", tone: "bg-rose-300/10 text-rose-100", icon: <RotateCcw className="h-3.5 w-3.5" /> };
  if (status === "review_required") return { label: "검토 필요", next: "결과를 확인하고 완료 또는 수정 요청", tone: "bg-cyan-300/10 text-cyan-100", icon: <Eye className="h-3.5 w-3.5" /> };
  if (status === "completed") return { label: "검토 완료", next: "완료", tone: "bg-emerald-300/10 text-emerald-100", icon: <CircleCheck className="h-3.5 w-3.5" /> };
  if (status === "revision_requested") return { label: "수정 요청됨", next: "수정 의견 반영 후 AI 생성", tone: "bg-rose-300/10 text-rose-100", icon: <RotateCcw className="h-3.5 w-3.5" /> };
  return { label: "실행 준비 전", next: "AI 초안 생성", tone: "bg-amber-300/10 text-amber-100", icon: <CircleDashed className="h-3.5 w-3.5" /> };
}

function formatKoreanDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}
