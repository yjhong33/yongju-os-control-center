"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CalendarClock, Check, CheckCheck, ChevronDown, MoreHorizontal, Pin, PinOff, Plus } from "lucide-react";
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
/** One open task from GET /api/tasks?status=open (project_steps, never a copy). */
export type HomeTask = { id: string; projectId: string; title: string; status: string; isNext: boolean; position: number; dueOn: string | null; version: string };
const TASKS_SHOWN = 3;
const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

/**
 * Home project card (UX-10, a carousel slide). Header: kind icon · project name · short date · ⋯ (popover). Body: a check
 * and the real next task. "Done" finishes that one action only:
 *  - with a next step, that step becomes done (PATCH /api/projects/:id/steps/:stepId) and the server clears the next action;
 *  - with only a next-action sentence, the sentence is cleared (PATCH /api/projects/:id nextAction:null).
 * The project status never changes here; completing the whole project is a separate confirmed action in ⋯.
 * Push to tomorrow changes the planned date only; Pin changes pinning only. Goal dates, Notion and Google stay as they are.
 */
export default function HomeProjectCard({ projectId, name, href, hasStep, actionTitle, due, overdue, module, tasks = null, today }: {
  projectId: string; name: string; href: string; hasStep: boolean; actionTitle: string | null; due: string | null; overdue: boolean; module?: string | null;
  /** UX-15: every open task of this project (next first). null = the task list is unavailable; fall back to the next action. */
  tasks?: HomeTask[] | null; today?: string;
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
          {/* With a task list the dates sit on each task, so the header only counts them. */}
          {tasks && tasks.length > 0 ? tasks.length > 1 && <span className="v2-meta v2-num v2-pj-due">{tasks.length} open</span>
            : due && <span className="v2-meta v2-num v2-pj-due" data-overdue={overdue || undefined}>{due}</span>}
        </span>
        {ready && !completed && <PopoverMenu label="Project actions" triggerClassName="v2-icon-btn v2-pj-more" items={[
          { key: "tomorrow", label: "Push to tomorrow", icon: CalendarClock, onSelect: () => run("tomorrow"), disabled: busy },
          { key: "pin", label: pinned ? "Unpin from Home" : "Pin to Home", icon: pinned ? PinOff : Pin, checked: pinned, onSelect: () => run("pin"), disabled: busy },
          { key: "complete", label: "Complete whole project…", icon: CheckCheck, separatorBefore: true, onSelect: () => setConfirming(true), disabled: busy },
        ]}><MoreHorizontal size={18} aria-hidden="true" /></PopoverMenu>}
      </div>
      {completed ? <p className="v2-meta" style={{ margin: 0 }}>This project is complete.</p>
        : tasks && tasks.length > 0 ? <TaskList projectId={projectId} name={name} tasks={tasks} today={today ?? ""} disabled={busy} />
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

/**
 * UX-15: a project's open tasks on Home. The next task comes first and is marked; up to three show, the rest open in place
 * ("Show all tasks · N") in the normal page flow — no inner scroller. Each row finishes that one task (the same PATCH as the
 * project's 할 일 tab, with its version), disappears at once, and offers Undo. Titles wrap to two lines with "Show all".
 */
function TaskList({ projectId, name, tasks, today, disabled }: { projectId: string; name: string; tasks: HomeTask[]; today: string; disabled: boolean }) {
  const [all, setAll] = useState(false);
  const [hidden, setHidden] = useState<Record<string, true>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean; undo?: { id: string; version: string } } | null>(null);
  const open = tasks.filter(t => !hidden[t.id]);
  const shown = all ? open : open.slice(0, TASKS_SHOWN);
  const listId = `pj-tasks-${projectId}`;
  const endpoint = `/api/projects/${encodeURIComponent(projectId)}/steps`;
  const patch = async (id: string, version: string, body: Record<string, unknown>) => {
    const r = await fetch(`${endpoint}/${encodeURIComponent(id)}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ expectedUpdatedAt: version, ...body }) });
    const payload = await r.json().catch(() => ({})) as { item?: HomeTask; code?: string };
    if (!r.ok) throw new Error(payload.code ?? "storage_unavailable");
    return payload.item;
  };
  const refresh = () => { void refreshProjects(); window.dispatchEvent(new Event("yongju-private-refresh")); };
  const done = async (task: HomeTask) => {
    setBusy(task.id); setNote(null); setHidden(h => ({ ...h, [task.id]: true }));
    try {
      const item = await patch(task.id, task.version, { status: "done" });
      // The shared status line survives the card re-rendering after the refresh (same wording as the single-task card).
      notify(`“${task.title}” done. The project stays in progress.`);
      setNote({ text: `“${task.title}” done.`, undo: item ? { id: task.id, version: item.version } : undefined });
      refresh();
    } catch (error) {
      setHidden(h => { const next = { ...h }; delete next[task.id]; return next; });
      const code = error instanceof Error ? error.message : "storage_unavailable";
      setNote({ text: PROJECT_ERRORS[code as keyof typeof PROJECT_ERRORS] ?? "Couldn’t save. Please try again.", error: true });
    } finally { setBusy(null); }
  };
  const undo = async () => {
    const target = note?.undo; if (!target) return;
    setBusy(target.id);
    try { await patch(target.id, target.version, { status: "todo" }); setHidden(h => { const next = { ...h }; delete next[target.id]; return next; }); setNote({ text: "Reopened." }); refresh(); }
    catch { setNote({ text: "Couldn’t undo. Please check the project.", error: true }); }
    finally { setBusy(null); }
  };
  return <>
    <ul className="v2-pj-tasks" id={listId} aria-label={`Open tasks in ${name}`}>
      {shown.map(task => {
        const late = Boolean(task.dueOn && today && task.dueOn < today);
        const meta = [task.isNext ? "Next" : null, task.status === "waiting" ? "Waiting" : task.status === "blocked" ? "Blocked" : null, task.dueOn ? `${late ? "Overdue" : "Due"} ${md(task.dueOn)}` : null].filter(Boolean);
        return <li key={task.id} className="v2-pj-task" data-next={task.isNext || undefined}>
          <button type="button" className="v2-todo-check" disabled={disabled || busy !== null} onClick={() => void done(task)} aria-label={`Done: ${task.title}`} title="Done"><Check size={16} aria-hidden="true" /></button>
          <div className="v2-pj-task-main">
            <ClampTitle text={task.title} className="v2-pj-action" />
            {meta.length > 0 && <span className="v2-meta v2-num v2-pj-task-meta" data-overdue={late || undefined}>{meta.join(" · ")}</span>}
          </div>
        </li>;
      })}
    </ul>
    {open.length > TASKS_SHOWN && <button type="button" className="v2-link-btn v2-pj-more-tasks" aria-expanded={all} aria-controls={listId} onClick={() => setAll(v => !v)}>
      {all ? "Show fewer" : `Show all tasks · ${open.length}`}<ChevronDown size={15} aria-hidden="true" data-open={all || undefined} /></button>}
    {note && <p aria-live="polite" className="v2-meta" style={{ margin: 0, color: note.error ? "var(--v2-danger)" : undefined }}>{note.text}{note.undo && <> <button type="button" className="v2-link-btn" onClick={() => void undo()} disabled={busy !== null}>Undo</button></>}</p>}
  </>;
}
