"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CalendarClock, Check, CheckCheck, MoreHorizontal, Pin, PinOff, Plus } from "lucide-react";
import { NotionApiError } from "@/lib/integrations/notion-settings.mjs";
import { PROJECT_ERRORS } from "@/lib/integrations/project-execution.mjs";
import { notify } from "../notice";
import ClampTitle from "../home/clamp-title";
import { keepDots } from "../text";
import IconTile, { projectKind } from "../icon-tile";
import PopoverMenu from "../popover-menu";
import ConfirmDialog from "../confirm-dialog";
import { projectExecutionSource as source, refreshProjects, useProjects, type ExecutionItem } from "./project-store";

type Step = { id: string; title: string; version: string };

/**
 * Home project card (UX-10, a carousel slide). Header: kind icon · project name · short date · ⋯ (popover). Body: a check
 * and the real next task. "Done" finishes that one action only:
 *  - with a next step, that step becomes done (PATCH /api/projects/:id/steps/:stepId) and the server clears the next action;
 *  - with only a next-action sentence, the sentence is cleared (PATCH /api/projects/:id nextAction:null).
 * The project status never changes here; completing the whole project is a separate confirmed action in ⋯.
 * Push to tomorrow changes the planned date only; Pin changes pinning only. Goal dates, Notion and Google stay as they are.
 */
export default function HomeProjectCard({ projectId, name, href, hasStep, actionTitle, due, overdue, module }: {
  projectId: string; name: string; href: string; hasStep: boolean; actionTitle: string | null; due: string | null; overdue: boolean; module?: string | null;
}) {
  const { state, items } = useProjects();
  const item = items[projectId];
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [undo, setUndo] = useState<ExecutionItem | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const ready = state === "ready" && Boolean(item);
  const pinned = Boolean(item?.pinned);
  const completed = item?.status === "completed";
  const kind = projectKind(module);

  const fail = (error: unknown) => {
    const code = error instanceof NotionApiError ? error.code : error instanceof Error ? error.message : "storage_unavailable";
    setNote({ text: PROJECT_ERRORS[code as keyof typeof PROJECT_ERRORS] ?? PROJECT_ERRORS.storage_unavailable, error: true });
    void refreshProjects();
  };
  const refreshAll = () => { void refreshProjects(); window.dispatchEvent(new Event("yongju-private-refresh")); };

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
        notify(`“${step.title}” done. The project stays in progress.`);
      } else {
        await source.update(projectId, { expectedVersion: item.version, nextAction: null });
        notify("Next action marked done. The project stays in progress.");
      }
      refreshAll();
    } catch (error) { fail(error); }
    finally { setBusy(false); }
  };

  const run = (action: "complete" | "tomorrow" | "pin") => {
    if (!item) return;
    setBusy(true); setConfirming(false); setNote(null);
    const before = item;
    source.action(projectId, { expectedVersion: item.version, action, pinned: action === "pin" ? !item.pinned : undefined })
      .then(() => refreshAll())
      .then(() => {
        setNote({ text: action === "complete" ? "Whole project marked complete." : action === "tomorrow" ? "Planned for tomorrow." : before.pinned ? "Unpinned." : "Pinned to the top of Home." });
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
      .then(() => setNote({ text: "Undone." }))
      .catch(() => setNote({ text: "Couldn’t undo. Please check the project.", error: true }))
      .finally(() => setBusy(false));
  };

  return (
    <article className={`v2-pj-card v2-tinted ${module === "lam" ? "v2-role-learn" : "v2-role-project"}`} data-project-row={projectId} aria-busy={busy || undefined}>
      <div className="v2-pj-top">
        <IconTile icon={kind.icon} tone={kind.tone} size="sm" />
        <span className="v2-pj-head">
          <span className="v2-pj-headline">
            {pinned && <span className="v2-pj-pin" title="Pinned to Home"><Pin size={13} aria-hidden="true" /><span className="v2-sr-only">Pinned · </span></span>}
            <Link href={href} className="v2-pj-name" title={name}><span className="v2-pj-name-text">{keepDots(name)}</span></Link>
          </span>
          {due && <span className="v2-meta v2-num v2-pj-due" data-overdue={overdue || undefined}>{due}</span>}
        </span>
        {ready && !completed && <PopoverMenu label="Project actions" triggerClassName="v2-icon-btn v2-pj-more" items={[
          { key: "tomorrow", label: "Push to tomorrow", icon: CalendarClock, onSelect: () => run("tomorrow"), disabled: busy },
          { key: "pin", label: pinned ? "Unpin from Home" : "Pin to Home", icon: pinned ? PinOff : Pin, checked: pinned, onSelect: () => run("pin"), disabled: busy },
          { key: "complete", label: "Complete whole project…", icon: CheckCheck, separatorBefore: true, onSelect: () => setConfirming(true), disabled: busy },
        ]}><MoreHorizontal size={18} aria-hidden="true" /></PopoverMenu>}
      </div>
      {completed ? <p className="v2-meta" style={{ margin: 0 }}>This project is complete.</p>
        : actionTitle ? <div className="v2-pj-step">
          <button type="button" className="v2-todo-check" disabled={busy || !ready} onClick={() => void completeAction()} aria-label={`Done: ${actionTitle}`} title="Done"><Check size={16} aria-hidden="true" /></button>
          <ClampTitle text={actionTitle} className="v2-pj-action" />
        </div>
        : <Link href={`${href}&pt=todo`} className="v2-text-link v2-pj-set"><Plus size={15} aria-hidden="true" />Set the next task</Link>}
      {(note || undo) && <p aria-live="polite" className="v2-meta" style={{ margin: 0, color: note?.error ? "var(--v2-danger)" : undefined }}>{note?.text}{undo && <> <button type="button" className="v2-link-btn" onClick={revert}>Undo</button></>}</p>}
      <ConfirmDialog open={confirming} title="Complete the whole project?" confirmLabel="Complete project" busy={busy} onCancel={() => setConfirming(false)} onConfirm={() => run("complete")}>
        “{name}” will be marked complete. This is not the same as finishing one task. You can undo it right after.
      </ConfirmDialog>
    </article>
  );
}
