import Link from "next/link";
import { env } from "cloudflare:workers";
import { ArrowLeft, Search, Sparkles } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { getAppConfig } from "@/lib/app/config";
import { formatCalendarDate, formatInstant } from "@/lib/time/zoned-date.mjs";
import { createSearchStore } from "@/lib/search/search-store.mjs";
import MobileNav from "@/app/components/mobile-nav";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type SearchResult = {
  id: string;
  type: string;
  typeLabel: string;
  title: string;
  snippet: string;
  occurredAt: string;
  href: string;
};

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser("/search");
  const config = getAppConfig();
  const { q } = await searchParams;
  const query = typeof q === "string" ? q : "";
  let results: SearchResult[] = [];
  let storageAvailable = Boolean(env.DB);
  if (env.DB && query.trim()) {
    try {
      const outcome = await createSearchStore(env.DB).search(user.userId, query);
      results = outcome.results as SearchResult[];
    } catch (error) {
      storageAvailable = false;
      console.error("Search failed", error);
    }
  }

  return (
    <main className="min-h-screen bg-[#07101f] pb-24 text-slate-100 lg:pb-0">
      <div className="mx-auto max-w-[900px] px-4 py-5 sm:px-7 lg:px-10">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-5">
          <div className="flex items-center gap-3">
            <Link href="/" aria-label="홈으로 돌아가기" className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5"><ArrowLeft className="h-4 w-4" /></Link>
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-400 text-[#07101f]"><Search className="h-5 w-5" /></div>
            <div><p className="text-xs font-medium tracking-[.18em] text-cyan-300">{config.appName} · SEARCH</p><h1 className="text-xl font-semibold">통합 검색</h1></div>
          </div>
        </header>

        <p className="mt-5 text-sm leading-6 text-slate-400">{config.features.workroom ? "목표·프로젝트·발자취·Lam 학습일지·AI 요청을 한 번에 찾습니다." : `목표·프로젝트·발자취·${config.learningLabel}를 한 번에 찾습니다.`} 내 계정으로 저장된 기록만 검색됩니다.</p>

        <form action="/search" method="GET" className="mt-5 flex items-center gap-2">
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder={config.edition === "service" ? "예: 운동, 회의, 독서" : "예: CVD, 포장재, 포닥"}
            maxLength={200}
            autoFocus
            className="h-12 flex-1 rounded-xl border border-white/10 bg-[#0b1729] px-4 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-300/50 focus:outline-none"
          />
          <button type="submit" className="flex h-12 items-center gap-2 rounded-xl bg-cyan-300 px-4 text-sm font-semibold text-[#07101f] hover:bg-cyan-200">
            <Search className="h-4 w-4" />검색
          </button>
        </form>

        <section className="mt-6" aria-live="polite">
          {!storageAvailable && <p className="rounded-2xl border border-rose-300/20 bg-rose-400/[.05] p-5 text-sm text-rose-100">검색 저장소를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>}

          {storageAvailable && !query.trim() && (
            <div className="rounded-2xl border border-dashed border-white/10 bg-white/[.02] px-5 py-10 text-center text-sm text-slate-500">검색어를 입력하면 기록을 찾아 보여줍니다.</div>
          )}

          {storageAvailable && query.trim() && results.length === 0 && (
            <div className="rounded-2xl border border-dashed border-white/10 bg-white/[.02] px-5 py-10 text-center">
              <p className="font-medium text-slate-300">&ldquo;{query}&rdquo;에 대한 결과가 없습니다.</p>
              <p className="mt-1 text-sm text-slate-500">다른 검색어로 다시 시도해 주세요.</p>
            </div>
          )}

          {results.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">{results.length}건 · &ldquo;{query}&rdquo;</p>
              {results.map((item) => (
                <Link key={item.id} href={item.href} className="block rounded-2xl border border-white/8 bg-[#0b1729] p-4 transition hover:border-cyan-300/30 hover:bg-[#0d1c33] sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="rounded-full border border-cyan-400/15 bg-cyan-400/[.06] px-2.5 py-0.5 text-xs text-cyan-300">{item.type === "lam" ? config.learningLabel : item.typeLabel}</span>
                    <time className="text-xs text-slate-500">{formatDate(item.occurredAt, user.timeZone)}</time>
                  </div>
                  <h2 className="mt-2 font-semibold text-slate-100">{item.title}</h2>
                  {item.snippet && <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-400">{item.snippet}</p>}
                </Link>
              ))}
            </div>
          )}
        </section>

        <footer className="mt-10 flex items-center gap-2 border-t border-white/8 py-5 text-xs text-slate-500"><Sparkles className="h-3.5 w-3.5" />Gmail·Drive·Calendar는 아직 연결되지 않아 검색 대상에 포함되지 않습니다.</footer>
      </div>
      <MobileNav active="home" />
    </main>
  );
}

function formatDate(value: string, timeZone: string) {
  const options = { year: "numeric", month: "short", day: "numeric" } as const;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatCalendarDate(value, options);
  if (Number.isNaN(new Date(value).getTime())) return "날짜 확인 필요";
  return formatInstant(value, timeZone, options);
}
