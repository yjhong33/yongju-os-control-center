"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, MoreHorizontal, Pin, PinOff, Plus } from "lucide-react";
import { NotionApiError } from "@/lib/integrations/notion-settings.mjs";
import { PROJECT_ERRORS } from "@/lib/integrations/project-execution.mjs";
import { notify } from "../notice";
import ClampTitle from "../home/clamp-title";
import { keepDots } from "../text";
import { projectExecutionSource as source, refreshProjects, useProjects, type ExecutionItem } from "./project-store";

type Step = { id: string; title: string; version: string };

/**
 * 홈 프로젝트 카드 (UX-08). Two rows: project name · short date · ⋯ on top, then the real next to-do with a small check.
 * "완료" finishes that one action only:
 *  - 다음 단계가 있으면 그 단계를 done으로 (PATCH /api/projects/:id/steps/:stepId) — 서버가 다음 행동 칸을 비운다.
 *  - 단계 없이 다음 행동 문장만 있으면 그 문장을 비운다 (PATCH /api/projects/:id nextAction:null).
 * 프로젝트 상태는 바꾸지 않는다. 프로젝트 전체 완료는 ⋯ 안에서 별도 확인을 거친다.
 * 내일로는 실행 예정일만, 고정은 고정만 바꾼다. 목표 날짜·Notion Due·Google 일정은 그대로다.
 * The check sits at the start of the to-do and ⋯ at the far end of the name row, so they are never side by side.
 * A pinned project shows a line pin icon with a text name (not color alone) and is listed first on home.
 */
export default function HomeProjectCard({ projectId, name, href, hasStep, actionTitle, due, overdue }: {
  projectId: string; name: string; href: string; hasStep: boolean; actionTitle: string | null; due: string | null; overdue: boolean;
}) {
  const { state, items } = useProjects();
  const item = items[projectId];
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [undo, setUndo] = useState<ExecutionItem | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const more = useRef<HTMLDetailsElement>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const ready = state === "ready" && Boolean(item);
  const pinned = Boolean(item?.pinned);
  const completed = item?.status === "completed";

  const fail = (error: unknown) => {
    const code = error instanceof NotionApiError ? error.code : error instanceof Error ? error.message : "storage_unavailable";
    setNote({ text: PROJECT_ERRORS[code as keyof typeof PROJECT_ERRORS] ?? PROJECT_ERRORS.storage_unavailable, error: true });
    void refreshProjects();
  };
  const refreshAll = () => { void refreshProjects(); window.dispatchEvent(new Event("yongju-private-refresh")); };
  const closeMore = () => { if (more.current) more.current.open = false; };

  const completeAction = async () => {
    if (!item) return;
    setBusy(true); setNote(null);
    try {
      if (hasStep) {
        const endpoint = `/api/projects/${encodeURIComponent(projectId)}/steps`;
        const list = await fetch(endpoint, { cache: "no-store" }).then(async r => { const body = await r.json() as { nextStep?: Step | null; code?: string }; if (!r.ok) throw new Error(body.code ?? "storage_unavailable"); return body; });
        const step = list.nextStep;
        if (!step) throw new Error("version_conflict");
        const r = await fetch(`${endpoint}/${encodeURIComponent(step.id)}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ expectedUpdatedAt: step.version, status: "done" }) });
        const body = await r.json() as { code?: string };
        if (!r.ok) throw new Error(body.code ?? "storage_unavailable");
        notify(`‘${step.title}’ 완료. 프로젝트는 계속 진행 중입니다.`);
      } else {
        await source.update(projectId, { expectedVersion: item.version, nextAction: null });
        notify("다음 행동을 완료로 비웠습니다. 프로젝트는 계속 진행 중입니다.");
      }
      refreshAll();
    } catch (error) { fail(error); }
    finally { setBusy(false); }
  };

  const run = (action: "complete" | "tomorrow" | "pin") => {
    if (!item) return;
    setBusy(true); setConfirming(false); setNote(null); closeMore();
    const before = item;
    source.action(projectId, { expectedVersion: item.version, action, pinned: action === "pin" ? !item.pinned : undefined })
      .then(() => refreshAll())
      .then(() => {
        setNote({ text: action === "complete" ? "프로젝트 전체를 완료로 바꿨습니다(사이트)." : action === "tomorrow" ? "실행 예정일을 내일로 바꿨습니다(사이트)." : before.pinned ? "고정을 해제했습니다." : "홈 맨 위에 고정했습니다." });
        if (action !== "pin") { setUndo(before); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setUndo(null), 5000); }
      })
      .catch(fail)
      .finally(() => setBusy(false));
  };

  const revert = () => {
    if (!undo) return;
    const previous = undo; setUndo(null); setBusy(true);
    const current = items[projectId];
    source.update(projectId, { expectedVersion: current.version, status: previous.status, plannedOn: previous.plannedOn })
      .then(() => refreshAll())
      .then(() => setNote({ text: "되돌렸습니다(사이트)." }))
      .catch(() => setNote({ text: "되돌리지 못했습니다. 프로젝트에서 직접 확인해 주세요.", error: true }))
      .finally(() => setBusy(false));
  };

  return (
    <article className="v2-pj-card" data-project-row={projectId} aria-busy={busy || undefined}>
      <div className="v2-pj-top">
        {pinned && <span className="v2-pj-pin" title="홈에 고정됨"><Pin size={14} aria-hidden="true" /><span className="v2-sr-only">고정됨 · </span></span>}
        <Link href={href} className="v2-pj-name" title={name}>{keepDots(name)}</Link>
        {due && <span className="v2-meta v2-num v2-pj-due" data-overdue={overdue || undefined}>{due}</span>}
        {ready && !completed && <details ref={more} className="v2-more v2-pj-more">
          <summary className="v2-btn v2-btn-ghost v2-more-btn" aria-label="프로젝트 동작 더보기"><MoreHorizontal size={18} aria-hidden="true" /></summary>
          <div className="v2-more-menu" role="group" aria-label="프로젝트 동작">
            <button type="button" className="v2-btn v2-btn-ghost" disabled={busy} onClick={() => run("tomorrow")}>내일로 미루기</button>
            <button type="button" className="v2-btn v2-btn-ghost" disabled={busy} aria-pressed={pinned} onClick={() => run("pin")}>{pinned ? <PinOff size={16} aria-hidden="true" /> : <Pin size={16} aria-hidden="true" />}{pinned ? "고정 해제" : "홈에 고정"}</button>
            <button type="button" className="v2-btn v2-btn-ghost" disabled={busy} onClick={() => { setConfirming(true); closeMore(); }}>프로젝트 전체 완료…</button>
          </div>
        </details>}
      </div>
      {completed ? <p className="v2-meta" style={{ margin: 0 }}>완료된 프로젝트입니다.</p>
        : actionTitle ? <div className="v2-pj-step">
          <button type="button" className="v2-todo-check" disabled={busy || !ready} onClick={() => void completeAction()} aria-label={`완료: ${actionTitle}`} title="완료"><Check size={16} aria-hidden="true" /></button>
          <ClampTitle text={actionTitle} className="v2-pj-action" />
        </div>
        : <Link href={`${href}&pt=todo`} className="v2-text-link v2-pj-set"><Plus size={15} aria-hidden="true" />다음 할 일 정하기</Link>}
      {confirming && (
        <div role="group" aria-label="프로젝트 전체 완료 확인" className="v2-quick-confirm">
          <span className="v2-meta">프로젝트 전체를 완료로 바꿀까요? 다음 행동 하나의 완료가 아닙니다.</span>
          <span className="v2-quick-row">
            <button type="button" className="v2-btn" autoFocus onClick={() => setConfirming(false)}>취소</button>
            <button type="button" className="v2-btn v2-btn-primary" onClick={() => run("complete")}>프로젝트 완료</button>
          </span>
        </div>
      )}
      {(note || undo) && <p aria-live="polite" className="v2-meta" style={{ margin: 0, color: note?.error ? "var(--v2-danger)" : undefined }}>{note?.text}{undo && <> <button type="button" className="v2-link-btn" onClick={revert}>되돌리기</button></>}</p>}
    </article>
  );
}
