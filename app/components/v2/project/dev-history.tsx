"use client";
import { useMemo, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { StatusBadge, type BadgeTone } from "../ui";
import history from "@/lib/projects/dev-history.generated.json";

type Doc = { kind: "task" | "result"; file: string; title: string; date: string | null; status: string | null; state: string; url: string };
const STATE: Record<string, { label: string; tone: BadgeTone }> = {
  done: { label: "완료", tone: "done" }, partial: { label: "일부·진행", tone: "deadline" }, planned: { label: "준비", tone: "neutral" }, unknown: { label: "상태 미기재", tone: "unverified" },
};
// Records that live outside the repository; linked as originals, not imported.
const NOTION = [
  { title: "YONGJU OS Control Center — 메인 프로젝트 헌장", url: "https://www.notion.so/3e61b1c9b6f3816cb62ac6838215b98a" },
  { title: "YONGJU OS Control Center 구축 (Quest)", url: "https://www.notion.so/3e61b1c9b6f38114bbc3c6c59ca28691" },
  { title: "YONGJU OS 30일 실행계획 — Day 0 감사", url: "https://www.notion.so/3e61b1c9b6f381d8a63ee8066a3d1d25" },
];
const fmt = (iso: string) => `${iso.slice(0, 4)}년 ${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일`;

/**
 * YONGJU OS 개발 기록: TASK·결과 문서·결정·커밋 스냅샷 from the repository (scripts/build-dev-history.mjs). Status text is
 * copied as written in each document — no AI summary. Originals open on GitHub/Notion with the user's own login.
 */
export default function DevHistory() {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<string>("all");
  const docs = useMemo(() => [...(history.tasks as Doc[]), ...(history.results as Doc[])], []);
  const q = query.trim().toLowerCase();
  const visible = docs.filter(d => (state === "all" || d.state === state) && (!q || `${d.title} ${d.status ?? ""} ${d.file}`.toLowerCase().includes(q)));
  const dated = visible.filter(d => d.date).sort((a, b) => b.date!.localeCompare(a.date!) || a.kind.localeCompare(b.kind));
  const undated = visible.filter(d => !d.date);
  const byDate = new Map<string, Doc[]>();
  for (const d of dated) byDate.set(d.date!, [...(byDate.get(d.date!) ?? []), d]);
  const groups = [...byDate.entries()];
  // Searching or filtering shows every match; otherwise the latest few days stay open and older ones fold away.
  const recentCount = q || state !== "all" ? groups.length : 3;
  const counts = (["done", "partial", "planned", "unknown"] as const).map(key => [key, docs.filter(d => d.state === key).length] as const);
  const commits = history.commits as { generatedAt: string | null; items: Array<{ sha: string; date: string; subject: string; url: string }> };

  return (
    <section className="v2-section v2-dev" aria-labelledby="dev-h">
      <div className="v2-home-sec-head"><h2 id="dev-h" className="v2-section-label">개발 기록</h2><span className="v2-meta v2-num">TASK {history.tasks.length} · 결과 {history.results.length} · 결정 {history.decisions.length}</span></div>
      <div className="v2-chips" role="group" aria-label="상태로 거르기">
        <button type="button" className="v2-chip" aria-pressed={state === "all"} onClick={() => setState("all")}>전체 <span className="v2-num">{docs.length}</span></button>
        {counts.map(([key, n]) => <button key={key} type="button" className="v2-chip" aria-pressed={state === key} onClick={() => setState(key)}>{STATE[key].label} <span className="v2-num">{n}</span></button>)}
      </div>
      <label className="v2-input"><Search size={16} aria-hidden="true" /><span className="v2-sr-only">개발 기록 검색</span><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="제목·상태로 찾기" /></label>

      {groups.slice(0, recentCount).map(([date, items]) => <DayGroup key={date} date={date} items={items} />)}
      {groups.length > recentCount && <details className="v2-details"><summary>이전 기록 · {groups.length - recentCount}일 {groups.slice(recentCount).reduce((n, [, items]) => n + items.length, 0)}건</summary>{groups.slice(recentCount).map(([date, items]) => <DayGroup key={date} date={date} items={items} />)}</details>}
      {undated.length > 0 && <details className="v2-details"><summary>날짜 없는 문서 {undated.length}</summary><div className="v2-list">{undated.map(d => <DocRow key={d.file} doc={d} />)}</div></details>}
      {visible.length === 0 && <p className="v2-empty">조건에 맞는 기록이 없습니다.</p>}

      <details className="v2-details">
        <summary>결정 {history.decisions.length}</summary>
        <div className="v2-list">{history.decisions.map(d => <a key={d.id} href={d.url} target="_blank" rel="noopener noreferrer" className="v2-row"><StatusBadge tone="primary">{d.id}</StatusBadge><span className="v2-row-main"><span className="v2-row-title">{d.title}</span></span><ExternalLink size={14} aria-hidden="true" className="v2-row-chevron" /></a>)}</div>
      </details>
      <details className="v2-details">
        <summary>커밋 {commits.items.length} <span className="v2-meta">· 스냅샷 {commits.generatedAt ?? "없음"}</span></summary>
        <div className="v2-list">{commits.items.map(c => <a key={c.sha} href={c.url} target="_blank" rel="noopener noreferrer" className="v2-row"><span className="v2-meta v2-num" style={{ flex: "0 0 auto" }}>{c.date.slice(5)}</span><span className="v2-row-main"><span className="v2-row-title" style={{ fontSize: 14 }}>{c.subject}</span><span className="v2-meta v2-num">{c.sha.slice(0, 7)}</span></span></a>)}</div>
      </details>

      <div className="v2-dev-missing">
        <p className="v2-section-label">아직 모으지 않은 기록</p>
        <p className="v2-meta" style={{ margin: 0 }}>ChatGPT·Codex·Claude 대화 전체는 자동으로 보관되지 않아 여기에 없습니다. 저장소에 남은 TASK·결과 문서·커밋만 보여 줍니다. Notion 계획 문서는 원문으로만 연결합니다.</p>
        <ul className="v2-dev-links">{NOTION.map(n => <li key={n.url}><a href={n.url} target="_blank" rel="noopener noreferrer">{n.title}<span className="v2-nowrap">{"\u00a0"}↗</span></a></li>)}</ul>
      </div>
    </section>
  );
}

function DayGroup({ date, items }: { date: string; items: Doc[] }) {
  return <div className="v2-dev-day"><h3 className="v2-dev-date v2-num">{fmt(date)}</h3><div className="v2-list">{items.map(d => <DocRow key={d.file} doc={d} />)}</div></div>;
}

function DocRow({ doc }: { doc: Doc }) {
  const s = STATE[doc.state] ?? STATE.unknown;
  return <a href={doc.url} target="_blank" rel="noopener noreferrer" className="v2-row v2-dev-row">
    <StatusBadge tone={doc.kind === "task" ? "neutral" : "learn"}>{doc.kind === "task" ? "TASK" : "결과"}</StatusBadge>
    <span className="v2-row-main"><span className="v2-row-title">{doc.title}</span>{doc.status && <span className="v2-meta v2-clamp-2">{doc.status}</span>}</span>
    <StatusBadge tone={s.tone}>{s.label}</StatusBadge>
  </a>;
}
