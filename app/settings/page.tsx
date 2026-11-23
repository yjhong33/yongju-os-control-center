import Link from "next/link";
import { ChevronLeft, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccessCard, BrandBlock } from "@/app/components/brand-block";
import MobileNav from "@/app/components/mobile-nav";
import ProfileForm from "@/app/components/profile-form";
import SidebarNav from "@/app/components/sidebar-nav";
import { getAppConfig } from "@/lib/app/config";
import { requireUser } from "@/lib/auth/current-user";
import DeleteAccount from "./delete-account";
import InstallApp from "@/app/components/install-app";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function SettingsPage() {
  const user = await requireUser("/settings");
  const config = getAppConfig();
  const service = config.edition === "service";

  return (
    <main className="min-h-screen bg-[#07101f] pb-24 text-slate-100 lg:pb-0">
      <div className="grid min-h-screen lg:grid-cols-[258px_minmax(0,1fr)]">
        <aside className="hidden border-r border-white/8 bg-[#091426] px-5 py-6 lg:flex lg:flex-col">
          <Link href="/"><BrandBlock /></Link>
          <SidebarNav active="settings" />
          <AccessCard name={user.displayName} />
        </aside>

        <section className="min-w-0">
          <header className="flex h-16 items-center gap-3 border-b border-white/8 px-4 sm:px-7">
            <Button asChild variant="ghost" size="icon" className="text-slate-400 lg:hidden"><Link href="/" aria-label="홈으로 돌아가기"><ChevronLeft /></Link></Button>
            <h1 className="text-base font-semibold sm:text-lg">설정</h1>
          </header>

          <div className="mx-auto max-w-2xl space-y-5 p-4 sm:p-7">
            <section className="rounded-3xl border border-white/8 bg-[#0b1729] p-5 sm:p-6" aria-labelledby="profile-title">
              <h2 id="profile-title" className="font-semibold">프로필</h2>
              <p className="mt-1 text-sm text-slate-500">표시 이름과 날짜 기준 시간대입니다.</p>
              <div className="mt-5"><ProfileForm initialName={user.displayName} initialTimeZone={user.timeZone} /></div>
            </section>

            <section className="rounded-3xl border border-white/8 bg-[#0b1729] p-5 sm:p-6" aria-labelledby="account-title">
              <h2 id="account-title" className="font-semibold">계정</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-center gap-3"><UserRound className="h-4 w-4 shrink-0 text-slate-500" /><dt className="sr-only">이메일</dt><dd className="min-w-0 break-all text-slate-200">{user.email}</dd></div>
                <div className="flex items-center gap-3"><ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" /><dt className="sr-only">로그인 방식</dt><dd className="text-slate-400">{user.authProvider === "google" ? "Google 계정으로 로그인" : "ChatGPT 계정으로 로그인 (개인용 배포)"}</dd></div>
              </dl>
              {service && (
                <form action="/api/auth/logout" method="POST" className="mt-5">
                  <Button type="submit" variant="outline" className="min-h-11 border-white/10 bg-transparent text-slate-200 hover:bg-white/5"><LogOut className="mr-2 h-4 w-4" />로그아웃</Button>
                </form>
              )}
            </section>

            {config.features.offlineApp && (
              <section className="rounded-3xl border border-white/8 bg-[#0b1729] p-5 sm:p-6" aria-labelledby="install-title">
                <h2 id="install-title" className="font-semibold">앱으로 설치</h2>
                <p className="mt-1 text-sm leading-6 text-slate-400">홈 화면 아이콘으로 바로 열 수 있습니다. 앱 스토어를 거치지 않습니다.</p>
                <div className="mt-4"><InstallApp /></div>
              </section>
            )}

            {config.features.accountDeletion && (
              <section className="rounded-3xl border border-rose-300/15 bg-[#0b1729] p-5 sm:p-6" aria-labelledby="delete-title">
                <h2 id="delete-title" className="font-semibold text-rose-100">계정 삭제</h2>
                <p className="mt-1 text-sm leading-6 text-slate-400">계정과 이 앱에 남긴 모든 기록을 지웁니다.</p>
                <div className="mt-4"><DeleteAccount /></div>
              </section>
            )}

            <p className="px-1 text-xs text-slate-500"><Link href="/privacy" className="underline-offset-4 hover:text-slate-300 hover:underline">개인정보 안내</Link></p>
          </div>
        </section>
      </div>
      <MobileNav active="settings" />
    </main>
  );
}
