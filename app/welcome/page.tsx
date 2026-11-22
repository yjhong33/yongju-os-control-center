import { redirect } from "next/navigation";
import { CalendarDays, FolderKanban, NotebookPen, Sparkles } from "lucide-react";
import ProfileForm from "@/app/components/profile-form";
import { getAppConfig } from "@/lib/app/config";
import { requireUser } from "@/lib/auth/current-user";
import { safeReturnPath } from "@/lib/auth/google-oauth.mjs";

export const dynamic = "force-dynamic";

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ return_to?: string }> }) {
  const params = await searchParams;
  const returnTo = safeReturnPath(params.return_to ?? "/");
  const user = await requireUser(`/welcome?return_to=${encodeURIComponent(returnTo)}`, { allowIncompleteProfile: true });
  if (user.onboarded) redirect(returnTo);
  const config = getAppConfig();

  return (
    <main className="min-h-screen bg-[#07101f] px-4 py-10 text-slate-100">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-cyan-400 text-[#07101f]"><Sparkles className="h-5 w-5" /></span>
          <p className="text-sm font-semibold tracking-tight">{config.appName}</p>
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">환영합니다</h1>
          <p className="mt-2 text-sm leading-6 text-slate-400">두 가지만 정하면 바로 시작할 수 있습니다. 나중에 설정에서 바꿀 수 있습니다.</p>
        </div>

        <section className="rounded-3xl border border-white/10 bg-[#0b1729] p-5 sm:p-6" aria-label="기본 정보">
          <ProfileForm initialName={user.accountName ?? ""} initialTimeZone={user.timeZone} onboarding returnTo={returnTo} />
        </section>

        <section className="space-y-3" aria-labelledby="welcome-features">
          <h2 id="welcome-features" className="text-sm font-medium text-slate-300">시작하면 쓸 수 있는 것</h2>
          <ul className="space-y-2 text-sm text-slate-400">
            <li className="flex gap-3 rounded-xl bg-white/[.025] p-3"><CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />오늘·내일 브리핑: 목표 날짜, 메모, 복습일을 날짜별로 모아 봅니다.</li>
            <li className="flex gap-3 rounded-xl bg-white/[.025] p-3"><FolderKanban className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />나의 삶: 영역 → 목표 → 프로젝트를 만들고 발자취를 남깁니다.</li>
            <li className="flex gap-3 rounded-xl bg-white/[.025] p-3"><NotebookPen className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />{config.learningLabel}: 배운 것, 틀린 것, 다음 복습일을 기록합니다.</li>
          </ul>
        </section>
      </div>
    </main>
  );
}
