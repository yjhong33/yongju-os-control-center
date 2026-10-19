import Link from "next/link";
import { env } from "cloudflare:workers";
import { Search } from "lucide-react";
import { requireChatGPTUser } from "@/app/chatgpt-auth";
import { createSearchStore } from "@/lib/search/search-store.mjs";
import AppShell from "@/app/components/v2/app-shell";
import { StatusBadge, type BadgeTone } from "@/app/components/v2/ui";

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
  archived?: boolean;
  provenance?: string;
};

const typeTone: Record<string, BadgeTone> = { goal: "deadline", project: "primary", journal: "neutral", lam: "learn", library: "learn", ai_request: "neutral" };

/** 통합 검색 (D10·M9) on the existing server search. Kind/source/date filters wait for the search API extension (BE-9). */
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const user = await requireChatGPTUser(typeof q === "string" && q ? `/search?q=${encodeURIComponent(q)}` : "/search");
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
    <AppShell active="none" maxWidth={900}>
      <header className="v2-page-head">
        <h1 className="v2-h1">검색</h1>
        <p className="v2-meta" style={{ margin: 0 }}>목표·프로젝트·발자취·Lam 학습일지·자료함·이전 AI 요청에서 내 계정의 기록만 찾습니다.</p>
      </header>

      <form action="/search" method="GET" role="search" className="v2-search-form">
        <label className="v2-input v2-search-input">
          <Search size={18} aria-hidden="true" />
          <span className="v2-sr-only">검색어</span>
          <input type="search" name="q" defaultValue={query} placeholder="예: CVD, 포장재, 포닥" maxLength={200} autoFocus />
        </label>
        <button type="submit" className="v2-btn v2-btn-primary"><Search size={16} aria-hidden="true" />검색</button>
      </form>
      <p className="v2-meta" style={{ margin: "-8px 0 0" }}>종류·출처·날짜 필터는 검색 API 확장(BE-9) 이후 제공합니다. Gmail·Drive·Calendar는 연결되지 않아 검색 대상이 아닙니다.</p>

      <section aria-live="polite" className="v2-section">
        {!storageAvailable && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>검색 저장소를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>}
        {storageAvailable && !query.trim() && <p className="v2-empty">검색어를 입력하면 기록을 찾아 보여 줍니다.</p>}
        {storageAvailable && query.trim() && results.length === 0 && <p className="v2-empty"><strong>&ldquo;{query}&rdquo;에 대한 결과가 없습니다.</strong>다른 검색어로 다시 시도하거나 <Link href="/life#projects">프로젝트</Link>, <Link href="/life#footsteps">메모</Link>, <Link href="/weekly">이번 주 컨셉</Link>을 작성해 주세요.</p>}
        {results.length > 0 && <>
          <p className="v2-meta" style={{ margin: 0 }}>{results.length}건 · &ldquo;{query}&rdquo;</p>
          <div className="v2-panel" style={{ padding: "4px 16px", gap: 0 }}>
            {results.map((item) => {
              const archivedNote = item.type === "journal" && item.archived;
              return <Link key={item.id} href={archivedNote ? "/archive" : item.href} className="v2-row" style={{ alignItems: "flex-start", flexDirection: "column", gap: 4, padding: "14px 2px" }}>
                <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, width: "100%" }}>
                  <StatusBadge tone={typeTone[item.type] ?? "neutral"}>{item.typeLabel}</StatusBadge>
                  {item.archived && <StatusBadge tone="neutral">보관됨 · 보관함에서 복원</StatusBadge>}
                  <StatusBadge tone={item.provenance === "user_authored" ? "done" : "unverified"}>{item.provenance === "user_authored" ? "본인 작성" : "출처 미확인"}</StatusBadge>
                  <time className="v2-meta v2-num" style={{ marginLeft: "auto" }}>{formatDate(item.occurredAt)}</time>
                </span>
                <span className="v2-text" style={{ fontWeight: 700 }}>{item.title}</span>
                {item.snippet && <span className="v2-meta v2-search-snippet">{item.snippet}</span>}
                <span className="v2-meta" style={{ color: "var(--v2-primary)", fontWeight: 500 }}>{archivedNote ? "보관함에서 열기 ›" : "원래 위치 열기 ›"}</span>
              </Link>;
            })}
          </div>
        </>}
      </section>
    </AppShell>
  );
}

function formatDate(value: string) {
  const parsed = new Date(value.length === 10 ? `${value}T00:00:00+09:00` : value);
  if (Number.isNaN(parsed.getTime())) return "날짜 확인 필요";
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "short", day: "numeric" }).format(parsed);
}
