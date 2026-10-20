"use client";
import type { LifeData } from "./life-screen";
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { BookOpen } from "lucide-react";
import AppShell from "@/app/components/v2/app-shell";
import LifeWorkspace, { type LifeTab } from "./life-workspace";

type LifeJournal = { id: string; occurredAt: string; title: string; body: string; goalId: string | null; projectId: string | null; sourceType: string; createdAt: string; provenance:string };
type LamEntry = { id: string; studyDate: string; topic: string; answer: string; keyMistake: string | null; hardestPart: string | null; createdAt: string; provenance:string };

const TABS: Array<{ key: LifeTab; label: string }> = [
  { key: "projects", label: "프로젝트" },
  { key: "goals", label: "영역·목표" },
  { key: "footsteps", label: "발자취" },
];
const NEW_FORMS = new Set(["project", "goal", "domain", "journal"]);

/** Read ?tab= (and the legacy #projects/#goals/#footsteps anchors still linked from search, archive and settings). */
function readLocation(): { tab: LifeTab; create: string | null; project: string | null } {
  const url = new URL(window.location.href);
  const hash = url.hash.replace("#", "");
  const raw = url.searchParams.get("tab") ?? hash;
  const tab = TABS.some(t => t.key === raw) ? raw as LifeTab : "projects";
  const create = url.searchParams.get("new");
  return { tab, create: create && NEW_FORMS.has(create) ? create : null, project: url.searchParams.get("project") };
}

/**
 * 프로젝트 — real tabs (프로젝트 / 영역·목표 / 발자취) instead of one long anchored page. The tab lives in ?tab= so
 * refresh, back and links from home land on the same tab; each tab has its own add button. 발자취 keeps every record.
 */
export default function LifeView({data,lamEntries}:{data:LifeData;lamEntries:LamEntry[]}) {
  const [tab, setTab] = useState<LifeTab>("projects");
  const [create, setCreate] = useState<string | null>(null);
  const [focusProject, setFocusProject] = useState<string | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  useEffect(() => {
    const apply = () => { const next = readLocation(); setTab(next.tab); setCreate(next.create); setFocusProject(next.project); };
    apply();
    window.addEventListener("popstate", apply);
    window.addEventListener("hashchange", apply);
    return () => { window.removeEventListener("popstate", apply); window.removeEventListener("hashchange", apply); };
  }, []);
  const choose = (next: LifeTab, focus = false) => {
    setTab(next); setCreate(null); setFocusProject(null);
    const url = new URL(window.location.href);
    url.hash = ""; url.searchParams.delete("new"); url.searchParams.delete("project"); url.searchParams.set("tab", next);
    window.history.replaceState(window.history.state, "", url);
    if (focus) tabRefs.current[next]?.focus();
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = TABS.findIndex(t => t.key === tab);
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    choose(TABS[(index + delta + TABS.length) % TABS.length].key, true);
  };

  const footprint: LifeJournal[] = [
    ...data.journal,
    ...lamEntries.map((entry) => ({
      id: `lam-${entry.id}`,
      occurredAt: entry.studyDate,
      title: `Lam 학습 · ${entry.topic}`,
      body: entry.answer,
      goalId: null,
      projectId: null,
      sourceType: "lam_journal",
      createdAt: entry.createdAt,
      provenance: entry.provenance,
    })),
  ].sort((a, b) => `${b.occurredAt}${b.createdAt}`.localeCompare(`${a.occurredAt}${a.createdAt}`));
  const counts: Record<LifeTab, number> = {
    projects: data.projects.filter(p => !p.archivedAt).length,
    goals: data.goals.filter(g => !g.archivedAt).length,
    footsteps: footprint.length,
  };

  return (
    <AppShell active="projects" maxWidth={1000}>
      <header className="v2-page-head v2-page-head-split">
        <h1 className="v2-h1">프로젝트</h1>
        <div className="v2-head-actions"><Link href="/lam-journal" className="v2-btn"><BookOpen size={16} aria-hidden="true" />Lam 학습</Link></div>
      </header>
      <div className="v2-tabbar" role="tablist" aria-label="프로젝트 화면" onKeyDown={onKey}>
        {TABS.map(t => <button key={t.key} ref={node => { tabRefs.current[t.key] = node; }} type="button" role="tab" id={`life-tab-${t.key}`} aria-selected={tab === t.key} aria-controls={`life-panel-${t.key}`} tabIndex={tab === t.key ? 0 : -1} className="v2-tab-btn" onClick={() => choose(t.key)}>{t.label}<span className="v2-num v2-tab-count">{counts[t.key]}</span></button>)}
      </div>
      <div role="tabpanel" id={`life-panel-${tab}`} aria-labelledby={`life-tab-${tab}`}>
        <LifeWorkspace key={`${tab}:${create ?? ""}`} tab={tab} data={data} footprint={footprint} create={create} focusProject={focusProject} />
      </div>
    </AppShell>
  );
}
