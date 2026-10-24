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
const EVIDENCE: Record<string, string> = { notion_remote: "Notion page checked when linked", local_fixture: "Local mock · not real", unverified: "Unchecked" };

function itemListError(error: unknown) {
  if (!(error instanceof NotionApiError)) return "Couldn’t complete the list request. Check the network and try again.";
  const upstream = /^notion_http_(\d{3})$/.exec(error.code);
  const origin = upstream ? `Notion response ${upstream[1]}` : `App API ${error.status}`;
  return `${origin} · ${describeNotionError(error.code)} (${error.code})`;
}

/**
 * Notion 항목 ↔ 앱 Project links (notion-app-api.md GET/POST /targets/:id/links). One project ↔ one page per owner.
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
      <p className="v2-section-label">Project links <StatusBadge tone="primary">Site is source · choose on conflict</StatusBadge></p>
      <p className="v2-meta" style={{ margin: 0 }}>The site is the source of truth for project status. A value changed in Notion never overwrites the site automatically; it shows as a conflict, and Notion’s value comes in only when you choose it. Matching titles never link automatically.</p>
      {links === undefined ? <p className="v2-meta" style={{ margin: 0 }}>Couldn’t load links.</p>
        : links.length === 0 ? <p className="v2-empty">No projects linked to this target.</p> : (
          <ul className="v2-settings-list" aria-label="Current project links">
            {links.map(link => {
              const url = notionPageUrl(link.pageId);
              return (
                <li key={link.id} className="v2-settings-candidate">
                  <span className="v2-text" style={{ fontWeight: 700 }}>{title(link.projectId) ?? "Project not in list"}</span>
                  <span className="v2-meta v2-num">↔ page {link.pageId.slice(0, 8)}… · {EVIDENCE[link.evidence] ?? "Unchecked"}</span>
                  <span style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <Link href={`/projects?id=${encodeURIComponent(link.projectId)}`} className="v2-btn">View project</Link>
                    {url && <a href={url} className="v2-btn" target="_blank" rel="noopener noreferrer">Open in Notion ↗</a>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}

      <div className="v2-settings-register" style={{ gridTemplateColumns: undefined }}>
        <label className="v2-label">App project
          <select className="v2-control" value={projectId} onChange={event => setProjectId(event.target.value)} disabled={saving || projects.length === 0}>
            <option value="">{projects.length ? "Choose a project" : "No projects"}</option>
            {projects.map(p => <option key={p.id} value={p.id} disabled={linkedProjectIds.has(p.id)}>{p.title}{linkedProjectIds.has(p.id) ? " · already linked" : ""}</option>)}
          </select>
        </label>
        {canList && <label className="v2-label">Notion item <span className="v2-hint">Titles are only suggestions; pick one to link</span>
          <select className="v2-control" value={items?.list.some(i => i.pageId === pageId) ? pageId : ""} onChange={event => setPageId(event.target.value)} disabled={saving || loadingItems}>
            <option value="">{!items ? "Loading…" : items.error ? "List failed" : items.list.length ? "Choose an item" : "No items"}</option>
            {(items?.list ?? []).map(i => <option key={i.pageId} value={i.pageId}>{i.questId ?? "Quest ID unchecked"} · {i.title || "(No title)"} · Status: {i.notionStatus?.name ?? "Unchecked"}</option>)}
          </select>
          {items && !items.done && <button type="button" className="v2-btn" onClick={() => more(items.cursor)} disabled={loadingItems}>{loadingItems ? "Loading…" : "More items"}</button>}
          {items?.error && <span className="v2-meta" style={{ color: "var(--v2-danger)" }} role="alert">{items.error} <button type="button" className="v2-btn" onClick={() => more(null)} disabled={loadingItems}>{loadingItems ? "Loading…" : "Reload"}</button></span>}
        </label>}
        <label className="v2-label">Notion item (page) ID
          <input className="v2-control" value={pageId} onChange={event => setPageId(event.target.value)} placeholder="e.g. 0f1e2d3c-…" autoComplete="off" spellCheck={false} maxLength={40} disabled={saving} aria-invalid={pageInvalid || undefined} aria-describedby={reasonId} />
        </label>
        <button type="button" className="v2-btn v2-btn-primary" onClick={save} disabled={!canSave} aria-describedby={reasonId}>{saving ? "Saving…" : "Save link"}</button>
      </div>
      <p id={reasonId} className="v2-meta" style={{ margin: 0, color: reason || pageInvalid ? "var(--v2-unverified)" : undefined }}>
        {pageInvalid ? "Not a page ID (UUID). " : ""}
        {!onLink ? "The save-link API isn’t connected to this screen." : reason ?? "On save, the server re-reads the page and links it only if it’s in the same database."}
        {projects.length === 0 && " No app projects. Create one in Projects, then link it."}
      </p>
      <p className="v2-meta" style={{ margin: 0 }}>The server lists items only within read-checked databases. Changing or removing links isn’t in the contract, so it isn’t supported.</p>
    </div>
  );
}
