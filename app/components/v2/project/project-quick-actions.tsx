"use client";

import { useRef, useState } from "react";
import { NotionApiError } from "@/lib/integrations/notion-settings.mjs";
import { PROJECT_ERRORS } from "@/lib/integrations/project-execution.mjs";
import { projectExecutionSource as source, refreshProjects, useProjects, type ExecutionItem } from "./project-store";

type Action = "complete" | "tomorrow" | "pin";

/**
 * 홈 프로젝트 줄의 지원 동작 (POST /api/projects/:id/actions). complete는 프로젝트 전체를 완료로 바꾼다(단계 완료 아님).
 * tomorrow는 실행 예정일만 KST 내일로, pin은 고정만 바꾼다. 목표 날짜·Notion Due·Google 일정은 그대로다.
 */
export default function ProjectQuickActions({ projectId }: { projectId: string }) {
  const { state, items } = useProjects();
  const item = items[projectId];
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [undo, setUndo] = useState<ExecutionItem | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  if (state !== "ready" || !item) return null;

  const run = (action: Action) => {
    setBusy(true); setConfirming(false); setNote(null);
    const before = item;
    source.action(projectId, { expectedVersion: item.version, action, pinned: action === "pin" ? !item.pinned : undefined })
      .then(() => refreshProjects())
      .then(() => {
        setNote({ text: action === "complete" ? "프로젝트 전체를 완료로 바꿨습니다(사이트)." : action === "tomorrow" ? "실행 예정일을 내일로 바꿨습니다(사이트)." : before.pinned ? "고정을 해제했습니다." : "고정했습니다." });
        if (action !== "pin") { setUndo(before); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setUndo(null), 5000); }
      })
      .catch((error: unknown) => {
        const code = error instanceof NotionApiError ? error.code : "storage_unavailable";
        setNote({ text: PROJECT_ERRORS[code as keyof typeof PROJECT_ERRORS] ?? PROJECT_ERRORS.storage_unavailable, error: true });
        void refreshProjects();
      })
      .finally(() => setBusy(false));
  };

  const revert = () => {
    if (!undo) return;
    const previous = undo; setUndo(null); setBusy(true);
    const current = items[projectId];
    source.update(projectId, { expectedVersion: current.version, status: previous.status, plannedOn: previous.plannedOn })
      .then(() => refreshProjects())
      .then(() => setNote({ text: "되돌렸습니다(사이트)." }))
      .catch(() => setNote({ text: "되돌리지 못했습니다. 프로젝트에서 직접 확인해 주세요.", error: true }))
      .finally(() => setBusy(false));
  };

  return (
    <div className="v2-quick-actions" aria-busy={busy || undefined}>
      {item.pinned && <span className="v2-badge v2-badge-primary">고정됨</span>}
      {item.status !== "completed" && !confirming && <button type="button" className="v2-btn" disabled={busy} onClick={() => setConfirming(true)}>완료…</button>}
      {confirming && (
        <span role="group" aria-label="프로젝트 전체 완료 확인" className="v2-quick-confirm">
          <span className="v2-meta">프로젝트 전체를 완료로 바꿀까요? 단계 하나의 완료가 아닙니다.</span>
          <button type="button" className="v2-btn" autoFocus onClick={() => setConfirming(false)}>취소</button>
          <button type="button" className="v2-btn v2-btn-primary" onClick={() => run("complete")}>프로젝트 완료</button>
        </span>
      )}
      <button type="button" className="v2-btn" disabled={busy} onClick={() => run("tomorrow")}>내일로</button>
      <button type="button" className="v2-btn" disabled={busy} aria-pressed={Boolean(item.pinned)} onClick={() => run("pin")}>{item.pinned ? "고정 해제" : "고정"}</button>
      {undo && <button type="button" className="v2-btn" onClick={revert}>되돌리기 · 5초</button>}
      <span aria-live="polite" className="v2-meta" style={{ color: note?.error ? "var(--v2-danger)" : undefined }}>{note?.text}</span>
    </div>
  );
}
