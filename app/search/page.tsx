import Link from "next/link";
import { env } from "cloudflare:workers";
import { requireChatGPTUser } from "@/app/chatgpt-auth";
import { createSearchStore } from "@/lib/search/search-store.mjs";
import AppShell from "@/app/components/v2/app-shell";
import { StatusBadge, type BadgeTone } from "@/app/components/v2/ui";
import { IS_FRIENDS } from "@/lib/app-edition.mjs";
import { dateLocale } from "../../lib/ui-locale.mjs";
import Tr, { SearchBox } from "@/app/components/v2/tr";

const JUMPS = ([["/projects/30days", "30 Days", "30 Days"], ["/weekly", "Weekly themes", "주간 테마"], ["/lam-journal", "LAM journal", "LAM 학습 기록"], ["/archive", "Archive", "보관함"], ["/settings#goals", "Goals", "목표"]] as const).filter(([href]) => !(IS_FRIENDS && href === "/lam-journal"));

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
    <AppShell active="none" maxWidth={900} back={{ label: "Home", href: "/" }}>
      <header className="v2-page-head">
        <h1 className="v2-h1"><Tr en="Search" ko="검색" /></h1>
      </header>

      <SearchBox query={query} />

      <section aria-live="polite" className="v2-section">
        {!storageAvailable && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}><Tr en="Couldn’t load search. Try again shortly." ko="검색하지 못했어요. 잠시 후 다시 시도해 주세요." /></p>}
        {/* No term yet: shortcuts to the places that have no tab of their own (2026-11-22). */}
        {storageAvailable && !query.trim() && <nav className="v2-search-jump" aria-label="Go to">{JUMPS.map(([href, en, ko]) => <Link key={href} href={href} className="v2-chip"><Tr en={en} ko={ko} /></Link>)}</nav>}
        {storageAvailable && query.trim() && results.length === 0 && <p className="v2-empty"><Tr en={`No results for “${query}”`} ko={`“${query}” 검색 결과가 없어요`} /></p>}
        {results.length > 0 && <>
          <p className="v2-meta" style={{ margin: 0 }}>{results.length} · &ldquo;{query}&rdquo;</p>
          <div className="v2-panel" style={{ padding: "4px 16px", gap: 0 }}>
            {results.map((item) => {
              const archivedNote = item.type === "journal" && item.archived;
              return <Link key={item.id} href={archivedNote ? "/archive" : item.href} className="v2-row" style={{ alignItems: "flex-start", flexDirection: "column", gap: 4, padding: "14px 2px" }}>
                <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, width: "100%" }}>
                  <StatusBadge tone={typeTone[item.type] ?? "neutral"}>{item.typeLabel}</StatusBadge>
                  {item.archived && <StatusBadge tone="neutral"><Tr en="Archived" ko="보관됨" /></StatusBadge>}
                  
                  <time className="v2-meta v2-num" style={{ marginLeft: "auto" }}>{formatDate(item.occurredAt)}</time>
                </span>
                <span className="v2-text" style={{ fontWeight: 700 }}>{item.title}</span>
                {item.snippet && <span className="v2-meta v2-search-snippet">{item.snippet}</span>}
                <span className="v2-meta" style={{ color: "var(--v2-primary)", fontWeight: 500 }}>{archivedNote ? <Tr en="Open in Archive ›" ko="보관함에서 열기 ›" /> : <Tr en="Open where it’s saved ›" ko="저장된 곳에서 열기 ›" />}</span>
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
  if (Number.isNaN(parsed.getTime())) return "Date unknown";
  return new Intl.DateTimeFormat(dateLocale(), { timeZone: "Asia/Seoul", year: "numeric", month: "short", day: "numeric" }).format(parsed);
}
