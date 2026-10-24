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
    <h3 id="projects-admin-h" className="v2-h2">Advanced project settings</h3>
    <p className="v2-meta" style={{ margin: 0 }}>Dedicated screens, status and planned dates. These don’t appear on the regular project screens.</p>
    <PrivateReadState read={projects} />
    {links.error !== null && <p className="v2-meta" role="alert" style={{ margin: 0 }}>Couldn’t load screen links. No new link will be saved. <button type="button" className="v2-link-btn" onClick={links.retry}>Try again</button></p>}
    {projects.data && (projects.data.items.length === 0 ? <p className="v2-empty">No projects.</p> : <ul className="v2-admin-list">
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
        <label className="v2-field"><span>Dedicated screen</span>
          <select value={current ?? ""} disabled={saving || !linksReady} onChange={event => void choose((event.target.value || null) as ModuleKind | null)}>
            <option value="">None · regular project</option>
            {Object.values(PROJECT_MODULES).map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </label>
        {saving && <p role="status" className="v2-meta" style={{ margin: 0 }}>Saving…</p>}
        {error && <p className="v2-meta" role="alert" style={{ margin: 0, color: "var(--v2-danger)" }}>Couldn’t save the link ({error}). Refresh and check again.</p>}
        {legacy && !link && <p className="v2-meta" style={{ margin: 0 }}>Earlier choice saved only in this browser: {PROJECT_MODULES[legacy].label} <button type="button" className="v2-link-btn" disabled={saving || !linksReady} onClick={() => void choose(legacy)}>Save to account</button></p>}
        <ExecutionPanel project={project} goals={goals} hideSteps summary="Status and planned date" />
        <p className="v2-meta v2-num v2-break-any" style={{ margin: 0 }}>Project ID {project.id} · <Link href={`/projects?id=${encodeURIComponent(project.id)}`}>Open project</Link></p>
      </div>
    </details>
  </li>;
}
