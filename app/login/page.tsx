import Link from "next/link";
import { redirect } from "next/navigation";
import { Info, LockKeyhole, Sparkles, TriangleAlert } from "lucide-react";
import { chatGPTSignInPath } from "@/app/chatgpt-auth";
import { getAppConfig } from "@/lib/app/config";
import { getCurrentUser } from "@/lib/auth/current-user";
import { safeReturnPath } from "@/lib/auth/google-oauth.mjs";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  not_configured: "로그인 설정이 아직 끝나지 않았습니다. 앱을 알려 준 사람에게 알려 주세요.",
  cancelled: "Google 로그인을 취소했습니다. 다시 시도해 주세요.",
  expired: "로그인 시간이 지났습니다. 다시 시도해 주세요.",
  google_failed: "Google에서 로그인 정보를 받지 못했습니다. 잠시 후 다시 시도해 주세요.",
  email_unverified: "이메일 인증이 끝난 Google 계정으로만 로그인할 수 있습니다.",
  not_invited: "아직 초대되지 않은 계정입니다. 앱을 알려 준 사람에게 이 Gmail 주소를 전달해 주세요.",
  storage_unavailable: "저장소에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.",
};

type Search = { return_to?: string; error?: string; signed_out?: string; deleted?: string };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Search> }) {
  const config = getAppConfig();
  const params = await searchParams;
  const returnTo = safeReturnPath(params.return_to ?? "/");
  if (config.edition === "personal") redirect(chatGPTSignInPath(returnTo));
  if (await getCurrentUser()) redirect(returnTo);

  const error = params.error ? ERRORS[params.error] ?? ERRORS.google_failed : null;
  const info = params.deleted ? "계정과 모든 기록을 삭제했습니다." : params.signed_out ? "로그아웃했습니다." : null;
  const startHref = `/api/auth/google/start?return_to=${encodeURIComponent(returnTo)}`;

  return (
    <main className="grid min-h-screen place-items-center bg-[#07101f] px-4 py-10 text-slate-100">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-4 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-cyan-400 text-[#07101f] shadow-[0_0_40px_rgba(34,211,238,.28)]"><Sparkles className="h-7 w-7" /></span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{config.appName}</h1>
            <p className="mt-2 text-sm leading-6 text-slate-400">오늘 할 일, 목표, 메모와 학습 기록을<br />한곳에서 이어 갑니다.</p>
          </div>
        </div>

        {error && <p role="alert" className="flex gap-2 rounded-xl border border-rose-300/20 bg-rose-400/[.06] p-3 text-sm leading-6 text-rose-200"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
        {info && !error && <p role="status" className="flex gap-2 rounded-xl border border-cyan-300/15 bg-cyan-300/[.05] p-3 text-sm leading-6 text-cyan-100"><Info className="mt-0.5 h-4 w-4 shrink-0" />{info}</p>}

        <section className="rounded-3xl border border-white/10 bg-[#0b1729] p-5 sm:p-6" aria-labelledby="login-title">
          <h2 id="login-title" className="text-base font-semibold">로그인</h2>
          <p className="mt-1 text-sm text-slate-500">처음이면 로그인과 동시에 계정이 만들어집니다.</p>
          <a href={startHref} className="mt-5 flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-white px-4 text-sm font-semibold text-[#1f1f1f] transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300">
            <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
            Google로 계속하기
          </a>
          <p className="mt-4 flex gap-2 text-xs leading-5 text-slate-500"><LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />Google 계정의 이름과 이메일만 사용합니다. 내 기록은 내 계정에서만 보입니다.</p>
        </section>

        <p className="text-center text-xs text-slate-500"><Link href="/privacy" className="underline-offset-4 hover:text-slate-300 hover:underline">개인정보 안내</Link></p>
      </div>
    </main>
  );
}
