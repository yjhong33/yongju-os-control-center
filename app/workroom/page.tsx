import Link from "next/link";
import { env } from "cloudflare:workers";
import { ArrowLeft, Bot, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/current-user";
import { redirect } from "next/navigation";
import { getAppConfig } from "@/lib/app/config";
import { createAiRequestStore } from "@/lib/ai/ai-request-store.mjs";
import { createLifeDataStore } from "@/lib/life/life-data-store.mjs";
import WorkroomWorkspace from "./workroom-workspace";
import MobileNav from "@/app/components/mobile-nav";
import MobilePageHeader from "@/app/components/mobile-page-header";
import SearchLink from "@/app/components/search-link";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function WorkroomPage() {
  if (!getAppConfig().features.workroom) redirect("/");
  const user = await requireUser("/workroom");
  let requests: Array<{ id: string; requestText: string; desiredOutput: string | null; requestedRole: string; goalId: string | null; projectId: string | null; status: string; createdAt: string; runId: string | null; runStatus: string | null; executionMode: string | null; outputText: string | null; runCreatedAt: string | null; reviewDecision: string | null; reviewNote: string | null; reviewCreatedAt: string | null }> = [];
  let goals: Array<{ id: string; title: string }> = [];
  let projects: Array<{ id: string; title: string; goalId: string | null }> = [];
  const runtimeConfigured = Boolean(env.GEMINI_API_KEY || process.env.GEMINI_API_KEY);
  let storageAvailable = Boolean(env.DB);
  if (env.DB) {
    try {
      const [storedRequests, lifeData] = await Promise.all([
        createAiRequestStore(env.DB).listByUser(user.userId),
        createLifeDataStore(env.DB).listByUser(user.userId),
      ]);
      requests = storedRequests;
      goals = lifeData.goals;
      projects = lifeData.projects;
    } catch (error) {
      storageAvailable = false;
      console.error("AI workroom load failed", error);
    }
  }

  return (
    <main className="min-h-screen bg-[#07101f] pb-24 text-slate-100 lg:pb-0">
      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-7 lg:px-10">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-5">
          <div className="flex items-center gap-3">
            <Link href="/" aria-label="Mission Control로 돌아가기" className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5"><ArrowLeft className="h-4 w-4" /></Link>
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-300 text-[#07101f]"><Bot className="h-5 w-5" /></div>
            <div><p className="text-xs font-medium tracking-[.18em] text-cyan-300">YONGJU OS · WORKROOM</p><h1 className="text-xl font-semibold">AI 작업실</h1></div>
          </div>
          <div className="flex items-center gap-2"><SearchLink /><Button asChild variant="outline" className="border-white/10 bg-white/[.03] text-slate-200"><Link href="/life">목표와 프로젝트</Link></Button></div>
        </header>

        <div className="my-5 sm:my-6"><MobilePageHeader icon={<Bot className="h-5 w-5" />} eyebrow="현재 위치 · AI 작업실" title="요청부터 검토까지 관리하는 곳" description="요청을 저장하고 AI 초안을 생성한 뒤 결과를 직접 검토합니다." action={{ href: "#new-request-title", label: "새 요청 작성하기" }} /></div>

        <section className="my-6 rounded-2xl border border-amber-300/15 bg-amber-300/[.045] p-4 sm:p-5" role="note">
          <div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-200" /><div><h2 className="font-semibold text-amber-100">{runtimeConfigured ? "AI 초안 생성 준비됨" : "Gemini 연결 대기"}</h2><p className="mt-1 text-sm leading-6 text-amber-100/70">{runtimeConfigured ? "AI 생성 버튼을 누르면 요청 내용과 수정 의견을 Gemini에 보내 초안을 생성합니다. 하루 10회, 출력 2,000토큰으로 제한하며 자동 재시도하지 않습니다. 웹 검색·메일·캘린더 접근은 지원하지 않으니, 일정을 챙겨야 하는 요청은 여기 대신 홈의 메모나 나의 삶 발자취에 남겨 주세요." : "AI 생성 기능은 준비됐지만 API 키가 연결되지 않았습니다. 요청 저장과 기존 결과 검토는 사용할 수 있습니다."}</p></div></div>
        </section>

        {!storageAvailable ? <section className="rounded-2xl border border-rose-300/20 bg-rose-400/[.05] p-5"><h2 className="font-semibold text-rose-100">요청함 저장소를 사용할 수 없습니다</h2><p className="mt-2 text-sm text-rose-100/70">잠시 후 다시 열어 주세요. 작성 내용은 저장되지 않습니다.</p></section> : <WorkroomWorkspace requests={requests} goals={goals} projects={projects} runtimeConfigured={runtimeConfigured} />}
        <footer className="mt-10 border-t border-white/8 py-5 text-xs text-slate-500"><Sparkles className="mr-2 inline h-3.5 w-3.5" />결과와 검토 이력은 저장됩니다. 하루 한도는 한국 시간 오전 9시에 초기화되며 실패한 호출도 포함합니다.</footer>
      </div>
      <MobileNav active="workroom" />
    </main>
  );
}
