"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusBadge } from "../ui";
import "../settings/settings.css";
import RichText from "../rich-text";

type Detail = {
  item: { id: string; kind: string; title: string; sourceService: string; receivedOn: string | null; topic: string | null; summary: string | null; body: string | null; archivedAt: string | null; provenance?:string };
  original: { url: string | null; state: "none" | "unverified"; source: string };
  project: { id: string; title: string; href?: string } | null;
  projectReference: "none" | "linked" | "unavailable";
  lamLinks: Array<{ lamId: string; href: string; topic?: string; studyDate?: string }>;
};
const KIND: Record<string, string> = { learning_sheet: "학습지", briefing: "브리핑", research: "리서치", other: "기타" };
const SOURCE: Record<string, string> = { manual: "직접 저장", notion: "Notion", gmail: "Gmail", drive: "Drive" };

/** Site-saved copy plus links back to project / Lam / original. The original URL is never fetched (state unverified). */
export default function LibraryDetail({ id }: { id: string }) {
  const [state, setState] = useState<{ phase: "loading" | "ready" | "missing" | "failed"; data?: Detail }>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    fetch(`/api/library/${encodeURIComponent(id)}`, { cache: "no-store", headers: { accept: "application/json" } })
      .then(async res => { const body = (await res.json().catch(() => null)) as (Detail & { ok?: boolean }) | null; if (!alive) return; if (res.status === 404) setState({ phase: "missing" }); else if (!res.ok || !body?.ok) setState({ phase: "failed" }); else setState({ phase: "ready", data: body }); })
      .catch(() => { if (alive) setState({ phase: "failed" }); });
    return () => { alive = false; };
  }, [id, attempt]);

  if (state.phase === "loading") return <p className="v2-meta">불러오는 중…</p>;
  if (state.phase === "missing") return (
    <section className="v2-panel" aria-labelledby="lib-missing">
      <h1 id="lib-missing" className="v2-h1">자료를 찾을 수 없습니다</h1>
      <p className="v2-meta" style={{ margin: 0 }}>없는 자료이거나 이 계정의 자료가 아닙니다.</p>
      <div className="v2-form-actions"><Link href="/search" className="v2-btn">검색으로</Link><Link href="/projects" className="v2-btn">프로젝트</Link></div>
    </section>
  );
  if (state.phase === "failed" || !state.data) return <div className="v2-alert v2-alert-danger" role="alert">자료를 불러오지 못했습니다. 저장된 자료는 그대로 있습니다. <button type="button" className="v2-btn" onClick={() => { setState({ phase: "loading" }); setAttempt(n => n + 1); }}>다시 시도</button></div>;

  const { item, original, project, projectReference, lamLinks } = state.data;
  return (
    <div className="v2-settings">
      <Link href="/search" className="v2-back">‹ 검색</Link>
      <header className="v2-page-head">
        <h1 className="v2-h1">{item.title}</h1>
        <StatusBadge tone="learn">{KIND[item.kind] ?? item.kind}</StatusBadge>
        <StatusBadge tone={item.provenance === "user_authored" ? "done" : "unverified"}>{item.provenance === "user_authored" ? "본인 작성" : "출처 미확인"}</StatusBadge>
        {item.archivedAt && <StatusBadge tone="neutral">보관됨</StatusBadge>}
      </header>
      <p className="v2-meta" style={{ margin: 0 }}>출처 {SOURCE[item.sourceService] ?? item.sourceService}{item.receivedOn ? ` · ${item.receivedOn}` : ""}{item.topic ? ` · ${item.topic}` : ""}</p>
      <section className="v2-panel" aria-labelledby="lib-body">
        <h2 id="lib-body" className="v2-h2">사이트에 저장된 내용</h2>
        {item.summary && <p className="v2-text v2-plain">{item.summary}</p>}
        {item.body ? <div className="v2-ai-output"><RichText text={item.body} /></div> : <p className="v2-meta" style={{ margin: 0 }}>저장된 본문이 없습니다.</p>}
        <p className="v2-meta" style={{ margin: 0 }}>사이트에 저장한 사본입니다. 원문을 다시 가져오거나 Notion 본문을 복제하지 않습니다.</p>
      </section>
      <section className="v2-panel" aria-labelledby="lib-links">
        <h2 id="lib-links" className="v2-h2">원문과 연결</h2>
        <dl className="v2-settings-facts">
          <div><dt>원문</dt><dd>{original.url ? <a href={original.url} target="_blank" rel="noopener noreferrer">원문 열기 ↗</a> : "원문 링크 없음"}</dd>{original.url && <dd className="v2-meta">접근 가능 여부는 확인하지 않았습니다</dd>}</div>
          <div><dt>프로젝트</dt><dd>{project ? <Link href={project.href ?? "/life#projects"}>{project.title}</Link> : projectReference === "unavailable" ? "연결된 프로젝트를 찾을 수 없음" : "연결 안 됨"}</dd></div>
          <div><dt>Lam 리터치일지</dt><dd>{lamLinks.length ? lamLinks.map(l => <Link key={l.lamId} href={l.href === "/lam-journal" ? `/lam-journal#lam-${encodeURIComponent(l.lamId)}` : l.href} style={{ display: "block" }}>{l.topic ?? "Lam 기록"}{l.studyDate ? ` · ${l.studyDate}` : ""}</Link>) : "연결 안 됨"}</dd></div>

        </dl>
      </section>
    </div>
  );
}
