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
        <h1 className="v2-h1">Search</h1>
        <p className="v2-meta" style={{ margin: 0 }}>Searches only your own goals, projects, notes, LAM Research log, library and past AI requests.</p>
      </header>

      <form action="/search" method="GET" role="search" className="v2-search-form">
        <label className="v2-input v2-search-input">
          <Search size={18} aria-hidden="true" />
          <span className="v2-sr-only">Search terms</span>
          <input type="search" name="q" defaultValue={query} placeholder="e.g. CVD, packaging, postdoc" maxLength={200} autoFocus />
        </label>
        <button type="submit" className="v2-btn v2-btn-primary"><Search size={16} aria-hidden="true" />Search</button>
      </form>
      <p className="v2-meta" style={{ margin: "-8px 0 0" }}>Only records saved on this site are searched; imported Gmail appears only if it’s in the Library.</p>

      <section aria-live="polite" className="v2-section">
        {!storageAvailable && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>Couldn’t load search. Try again shortly.</p>}
        {storageAvailable && !query.trim() && <p className="v2-empty">Enter a search term to find records.</p>}
        {storageAvailable && query.trim() && results.length === 0 && <p className="v2-empty"><strong>&ldquo;{query}&rdquo; — no results.</strong>Try another term, or write a <Link href="/life#projects">project</Link>, <Link href="/life#footsteps">note</Link>, <Link href="/weekly">weekly theme</Link>.</p>}
        {results.length > 0 && <>
          <p className="v2-meta" style={{ margin: 0 }}>{results.length} · &ldquo;{query}&rdquo;</p>
          <div className="v2-panel" style={{ padding: "4px 16px", gap: 0 }}>
            {results.map((item) => {
              const archivedNote = item.type === "journal" && item.archived;
              return <Link key={item.id} href={archivedNote ? "/archive" : item.href} className="v2-row" style={{ alignItems: "flex-start", flexDirection: "column", gap: 4, padding: "14px 2px" }}>
                <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, width: "100%" }}>
                  <StatusBadge tone={typeTone[item.type] ?? "neutral"}>{item.typeLabel}</StatusBadge>
                  {item.archived && <StatusBadge tone="neutral">Archived · restore from Archive</StatusBadge>}
                  <StatusBadge tone={item.provenance === "user_authored" ? "done" : "unverified"}>{item.provenance === "user_authored" ? "Written by you" : "Source unconfirmed"}</StatusBadge>
                  <time className="v2-meta v2-num" style={{ marginLeft: "auto" }}>{formatDate(item.occurredAt)}</time>
                </span>
                <span className="v2-text" style={{ fontWeight: 700 }}>{item.title}</span>
                {item.snippet && <span className="v2-meta v2-search-snippet">{item.snippet}</span>}
                <span className="v2-meta" style={{ color: "var(--v2-primary)", fontWeight: 500 }}>{archivedNote ? "Open in Archive ›" : "Open where it’s saved ›"}</span>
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
  return new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", year: "numeric", month: "short", day: "numeric" }).format(parsed);
}
