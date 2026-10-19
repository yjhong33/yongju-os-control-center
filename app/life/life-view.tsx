"use client";
import type { LifeData } from "./life-screen";
import Link from "next/link";
import AppShell from "@/app/components/v2/app-shell";
import LifeWorkspace from "./life-workspace";



type LifeJournal = { id: string; occurredAt: string; title: string; body: string; goalId: string | null; projectId: string | null; sourceType: string; createdAt: string; provenance:string };
type LamEntry = { id: string; studyDate: string; topic: string; answer: string; keyMistake: string | null; hardestPart: string | null; createdAt: string; provenance:string };

/** 나의 삶 — the v2 "프로젝트" menu target until the v2 project list (FE-2) ships (decision D-3). */
export default function LifeView({data,lamEntries}:{data:LifeData;lamEntries:LamEntry[]}) {
  const storageAvailable = true;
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

  return (
    <AppShell active="projects" maxWidth={1160}>
      <header className="v2-page-head">
        <div>
          <h1 className="v2-h1">프로젝트 · 나의 삶</h1>
          <p className="v2-meta" style={{ margin: "2px 0 0" }}>영역·목표·프로젝트를 만들고, 실제로 한 일과 배운 점을 발자취로 남깁니다.</p>
        </div>
        <div className="v2-head-actions"><Link href="/lam-journal" className="v2-btn">Lam 학습일지</Link></div>
      </header>
      <nav className="v2-chips" aria-label="작업공간 섹션">
        <a href="#goals" className="v2-chip">영역과 목표</a>
        <a href="#projects" className="v2-chip">프로젝트</a>
        <a href="#footsteps" className="v2-chip">발자취</a>
      </nav>
      {!storageAvailable
        ? <section className="v2-alert v2-alert-danger" role="alert"><p className="v2-h2" style={{ margin: 0 }}>기록 저장소를 불러오지 못했습니다</p><p style={{ margin: "4px 0 8px" }}>화면을 새로고침해 다시 시도해 주세요. 기존 Lam 학습일지는 별도 화면에서 확인할 수 있습니다.</p><Link href="/lam-journal" className="v2-btn">Lam 학습일지로 이동</Link></section>
        : <LifeWorkspace data={data} footprint={footprint} />}
      <p className="v2-meta" style={{ margin: 0 }}>개인 기록은 사용자 계정 범위에서 저장됩니다.</p>
    </AppShell>
  );
}
