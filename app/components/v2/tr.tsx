"use client";
import { Search } from "lucide-react";
import { useT } from "./settings/preferences";

/** Text that follows the language setting, for server-rendered screens (the setting lives in this browser). */
export default function Tr({ en, ko }: { en: string; ko: string }) {
  const t = useT();
  return <>{t(en, ko)}</>;
}

/** The search form of /search, in the chosen language. */
export function SearchBox({ query }: { query: string }) {
  const t = useT();
  return <form action="/search" method="GET" role="search" className="v2-search-form">
    <label className="v2-input v2-search-input">
      <Search size={18} aria-hidden="true" />
      <span className="v2-sr-only">{t("Search terms", "검색어")}</span>
      <input type="search" name="q" defaultValue={query} placeholder={t("Projects, notes, lessons…", "프로젝트, 메모, 기록…")} maxLength={200} autoFocus />
    </label>
    <button type="submit" className="v2-btn v2-btn-primary"><Search size={16} aria-hidden="true" />{t("Search", "검색")}</button>
  </form>;
}
