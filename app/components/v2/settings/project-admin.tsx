"use client";
import Link from "next/link";
import { useState } from "react";
import { usePrivateRead, PrivateReadState } from "../private-read";
import ExecutionPanel from "../project/execution-panel";
import { PROJECT_MODULES, browserModuleCandidate, clearBrowserModuleCandidate } from "@/lib/projects/project-modules.mjs";

type ModuleKind = keyof typeof PROJECT_MODULES;
type ModuleLink = { projectId: string; module: ModuleKind; version: number; updatedAt: string };
type Project = { id: string; title: string; status: string };
type Goal = { id: string; title: string; archivedAt: string | null };

/**
 * 설정 › 추가 관리 › 프로젝트 고급 관리 (UX-08). What used to sit under every project detail — the 전용 화면 연결 (stored per
 * account by project ID, PUT/DELETE /api/project-modules/:id; never matched by title) and 상태·실행 예정일 — lives here,
 * one collapsed row per project. Existing links and values are untouched.
 */
export default function ProjectAdmin({ projects, goals }: { projects: { data: { items: Project[] } | null; error: number | null; loading: boolean; retry: () => void }; goals: Goal[] }) {
  const links = usePrivateRead<{ ok: boolean; links: ModuleLink[] }>("/api/project-modules");
  return <section className="v2-panel" id="projects-admin" aria-labelledby="projects-admin-h">
    <h3 id="projects-admin-h" className="v2-h2">프로젝트 고급 관리</h3>
    <p className="v2-meta" style={{ margin: 0 }}>전용 화면 연결과 상태·실행 예정일입니다. 일반 프로젝트 화면에는 보이지 않습니다.</p>
    <PrivateReadState read={projects} />
    {links.error !== null && <p className="v2-meta" role="alert" style={{ margin: 0 }}>전용 화면 연결을 불러오지 못했습니다. 새 연결은 저장하지 않습니다. <button type="button" className="v2-link-btn" onClick={links.retry}>다시 시도</button></p>}
    {projects.data && (projects.data.items.length === 0 ? <p className="v2-empty">프로젝트가 없습니다.</p> : <ul className="v2-admin-list">
      {projects.data.items.map(project => <ProjectAdminRow key={project.id} project={project} goals={goals} link={links.data?.links.find(l => l.projectId === project.id) ?? null} linksReady={Boolean(links.data)} onSaved={links.retry} />)}
    </ul>)}
  </section>;
}

function ProjectAdminRow({ project, goals, link, linksReady, onSaved }: { project: Project; goals: Goal[]; link: ModuleLink | null; linksReady: boolean; onSaved: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [legacy] = useState(() => browserModuleCandidate(project.id) as ModuleKind | null);
  const current = link?.module ?? null;
  const choose = async (next: ModuleKind | null) => {
    setSaving(true); setError(null);
    try {
      const response = await fetch(`/api/project-modules/${encodeURIComponent(project.id)}`, { method: next ? "PUT" : "DELETE", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expectedVersion: link?.version ?? null, ...(next ? { module: next } : {}) }) });
      const data = await response.json().catch(() => ({})) as { code?: string; ok?: boolean };
      if (!response.ok || !data.ok) throw new Error(data.code ?? "storage_unavailable");
      if (next) clearBrowserModuleCandidate(project.id);
      onSaved();
    } catch (e) { setError(e instanceof Error ? e.message : "storage_unavailable"); }
    finally { setSaving(false); }
  };
  return <li>
    <details className="v2-details v2-admin-row">
      <summary><span className="v2-admin-title">{project.title}</span>{current && <span className="v2-meta">{PROJECT_MODULES[current].label}</span>}</summary>
      <div className="v2-admin-body">
        <label className="v2-field"><span>전용 화면</span>
          <select value={current ?? ""} disabled={saving || !linksReady} onChange={event => void choose((event.target.value || null) as ModuleKind | null)}>
            <option value="">없음 · 일반 프로젝트</option>
            {Object.values(PROJECT_MODULES).map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </label>
        {saving && <p role="status" className="v2-meta" style={{ margin: 0 }}>저장 중…</p>}
        {error && <p className="v2-meta" role="alert" style={{ margin: 0, color: "var(--v2-danger)" }}>연결을 저장하지 못했습니다 ({error}). 새로고침 후 다시 확인해 주세요.</p>}
        {legacy && !link && <p className="v2-meta" style={{ margin: 0 }}>이 브라우저에만 저장된 기존 선택: {PROJECT_MODULES[legacy].label} <button type="button" className="v2-link-btn" disabled={saving || !linksReady} onClick={() => void choose(legacy)}>계정에 저장</button></p>}
        <ExecutionPanel project={project} goals={goals} hideSteps summary="상태·실행 예정일" />
        <p className="v2-meta v2-num v2-break-any" style={{ margin: 0 }}>프로젝트 ID {project.id} · <Link href={`/projects?id=${encodeURIComponent(project.id)}`}>프로젝트 열기</Link></p>
      </div>
    </details>
  </li>;
}
