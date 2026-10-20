"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { StatusBadge } from "../ui";
import { linkBlockReason, notionPageUrl } from "@/lib/integrations/notion-settings.mjs";
import { NotionApiError, describeNotionError } from "@/lib/integrations/notion-settings.mjs";

export type AppProject = { id: string; title: string; status: string };
export type ProjectLink = { id: string; projectId: string; pageId: string; version: number | null; evidence: string };
export type LinkProject = (input: { projectId: string; pageId: string }) => Promise<void>;
export type NotionItem = { pageId: string; title: string; questId?: string | null; notionStatus?: { id: string; name: string } | null; editedAt?: string; originalUrl?: string };
export type ListItems = (cursor?: string | null) => Promise<{ items: NotionItem[]; cursor: string | null; done: boolean }>;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const EVIDENCE: Record<string, string> = { notion_remote: "연결 시 Notion 페이지 확인", local_fixture: "로컬 모의 기록 · 실제 아님", unverified: "확인 전" };

function itemListError(error: unknown) {
  if (!(error instanceof NotionApiError)) return "목록 요청을 완료하지 못했습니다. 네트워크 상태를 확인한 뒤 다시 시도해 주세요.";
  const upstream = /^notion_http_(\d{3})$/.exec(error.code);
  const origin = upstream ? `Notion 응답 ${upstream[1]}` : `앱 API ${error.status}`;
  return `${origin} · ${describeNotionError(error.code)} (${error.code})`;
}

/**
 * Notion 항목 ↔ 앱 프로젝트 연결 (notion-app-api.md GET/POST /targets/:id/links). One project ↔ one page per owner.
 * Candidates come only from the verified target API; the user confirms by choosing an item and then saving its ID.
 * Link change/delete remains unsupported, so an existing link is read-only.
 */
export default function ProjectLinks({ target, links, linkedProjectIds, projects, approval, mappingCount, onLink, listItems }: {
  target: { id: string; status: string; objectType: "data_source" | "page"; readState?: string };
  links: ProjectLink[] | undefined; linkedProjectIds: Set<string>; projects: AppProject[];
  approval?: { readApproved: boolean }; mappingCount: number; onLink?: LinkProject; listItems?: ListItems;
}) {
  const [projectId, setProjectId] = useState("");
  const [pageId, setPageId] = useState("");
  const [saving, setSaving] = useState(false);
  const reason = linkBlockReason({ target, approval, mappingCount });
  const [items, setItems] = useState<{ list: NotionItem[]; cursor: string | null; done: boolean; error?: string } | null>(null);
  const [loadingItems, setLoadingItems] = useState(false);
  const canList = Boolean(listItems) && !reason;
  const more = (cursor?: string | null) => {
    if (!listItems) return;
    setItems(previous => previous ? { ...previous, error: undefined } : null);
    setLoadingItems(true);
    listItems(cursor).then(res => setItems(prev => ({ list: [...(cursor ? prev?.list ?? [] : []), ...res.items], cursor: res.cursor, done: res.done })), error => setItems(prev => ({ list: prev?.list ?? [], cursor: null, done: true, error: itemListError(error) }))).finally(() => setLoadingItems(false));
  };
  const listRef = useRef(listItems);
  useEffect(() => { listRef.current = listItems; });
  useEffect(() => {
    if (!canList || !listRef.current) return;
    let alive = true;
    listRef.current(null).then(res => { if (alive) setItems({ list: res.items, cursor: res.cursor, done: res.done }); }, error => { if (alive) setItems({ list: [], cursor: null, done: true, error: itemListError(error) }); });
    return () => { alive = false; };
  }, [canList, target.id]);
  const pageInvalid = pageId.trim() !== "" && !UUID.test(pageId.trim());
  const canSave = Boolean(onLink) && !reason && projectId && UUID.test(pageId.trim()) && !saving;
  const title = (id: string) => projects.find(p => p.id === id)?.title;
  const reasonId = `link-reason-${target.id}`;
  const save = () => {
    if (!canSave || !onLink) return;
    setSaving(true);
    onLink({ projectId, pageId: pageId.trim() }).finally(() => setSaving(false));
  };

  return (
    <div className="v2-settings-picker" aria-busy={saving || undefined}>
      <p className="v2-section-label">프로젝트 연결 <StatusBadge tone="primary">사이트 기준 · 충돌 시 수동 선택</StatusBadge></p>
      <p className="v2-meta" style={{ margin: 0 }}>프로젝트 상태는 사이트가 기준 원본입니다. Notion에서 바뀐 값을 발견해도 사이트를 자동으로 덮어쓰지 않고 충돌로 보여 주며, 충돌 해결에서 직접 고를 때만 Notion 값을 가져옵니다. 제목이 같아도 자동으로 연결하지 않습니다.</p>
      {links === undefined ? <p className="v2-meta" style={{ margin: 0 }}>연결 목록을 불러오지 못했습니다.</p>
        : links.length === 0 ? <p className="v2-empty">이 대상에 연결된 프로젝트가 없습니다.</p> : (
          <ul className="v2-settings-list" aria-label="현재 프로젝트 연결">
            {links.map(link => {
              const url = notionPageUrl(link.pageId);
              return (
                <li key={link.id} className="v2-settings-candidate">
                  <span className="v2-text" style={{ fontWeight: 700 }}>{title(link.projectId) ?? "목록에 없는 프로젝트"}</span>
                  <span className="v2-meta v2-num">↔ 페이지 {link.pageId.slice(0, 8)}… · {EVIDENCE[link.evidence] ?? "확인 전"}</span>
                  <span style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <Link href={`/projects?id=${encodeURIComponent(link.projectId)}`} className="v2-btn">프로젝트 보기</Link>
                    {url && <a href={url} className="v2-btn" target="_blank" rel="noopener noreferrer">Notion 원문 열기 ↗</a>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}

      <div className="v2-settings-register" style={{ gridTemplateColumns: undefined }}>
        <label className="v2-label">앱 프로젝트
          <select className="v2-control" value={projectId} onChange={event => setProjectId(event.target.value)} disabled={saving || projects.length === 0}>
            <option value="">{projects.length ? "프로젝트 선택" : "프로젝트 없음"}</option>
            {projects.map(p => <option key={p.id} value={p.id} disabled={linkedProjectIds.has(p.id)}>{p.title}{linkedProjectIds.has(p.id) ? " · 이미 연결됨" : ""}</option>)}
          </select>
        </label>
        {canList && <label className="v2-label">Notion 항목 선택 <span className="v2-hint">제목은 후보일 뿐이며 직접 골라야 연결됩니다</span>
          <select className="v2-control" value={items?.list.some(i => i.pageId === pageId) ? pageId : ""} onChange={event => setPageId(event.target.value)} disabled={saving || loadingItems}>
            <option value="">{!items ? "불러오는 중…" : items.error ? "목록 조회 실패" : items.list.length ? "항목 선택" : "항목 없음"}</option>
            {(items?.list ?? []).map(i => <option key={i.pageId} value={i.pageId}>{i.questId ?? "Quest ID 확인 전"} · {i.title || "(제목 없음)"} · Status: {i.notionStatus?.name ?? "확인 전"}</option>)}
          </select>
          {items && !items.done && <button type="button" className="v2-btn" onClick={() => more(items.cursor)} disabled={loadingItems}>{loadingItems ? "불러오는 중…" : "항목 더 보기"}</button>}
          {items?.error && <span className="v2-meta" style={{ color: "var(--v2-danger)" }} role="alert">{items.error} <button type="button" className="v2-btn" onClick={() => more(null)} disabled={loadingItems}>{loadingItems ? "불러오는 중…" : "다시 불러오기"}</button></span>}
        </label>}
        <label className="v2-label">Notion 항목(페이지) ID
          <input className="v2-control" value={pageId} onChange={event => setPageId(event.target.value)} placeholder="예: 0f1e2d3c-…" autoComplete="off" spellCheck={false} maxLength={40} disabled={saving} aria-invalid={pageInvalid || undefined} aria-describedby={reasonId} />
        </label>
        <button type="button" className="v2-btn v2-btn-primary" onClick={save} disabled={!canSave} aria-describedby={reasonId}>{saving ? "저장 중…" : "연결 저장"}</button>
      </div>
      <p id={reasonId} className="v2-meta" style={{ margin: 0, color: reason || pageInvalid ? "var(--v2-unverified)" : undefined }}>
        {pageInvalid ? "페이지 ID 형식이 아닙니다(UUID). " : ""}
        {!onLink ? "연결 저장 API가 이 화면에 연결되지 않았습니다." : reason ?? "저장하면 서버가 이 페이지를 다시 읽어 같은 데이터베이스의 항목인지 확인한 뒤 연결합니다."}
        {projects.length === 0 && " 앱 프로젝트가 없습니다. 프로젝트에서 프로젝트를 만든 뒤 연결하세요."}
      </p>
      <p className="v2-meta" style={{ margin: 0 }}>항목 목록은 읽기 확인된 데이터베이스 안에서만 서버가 조회합니다. 연결 변경·해제는 계약에 없어 지원하지 않습니다.</p>
    </div>
  );
}
