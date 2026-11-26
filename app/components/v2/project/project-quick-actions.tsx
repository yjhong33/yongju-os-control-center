"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import { CalendarClock, Check, CheckCheck, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { NotionApiError } from "@/lib/integrations/notion-settings.mjs";
import { PROJECT_ERRORS } from "@/lib/integrations/project-execution.mjs";
import { notify } from "../notice";
import MarqueeTitle from "../home/marquee-title";
import { keepDots } from "../text";
import ProjectSwatch from "./project-swatch";
import { appearanceFor, useDisplaySettings } from "../home/display-settings";
import { useT } from "../settings/preferences";
import PopoverMenu from "../popover-menu";
import ConfirmDialog from "../confirm-dialog";
import { GoalCells, paceOf } from "./goal-cells";
import { useProjectDelete } from "./project-trash";
import { projectExecutionSource as source, refreshProjects, useProjects, type ExecutionItem } from "./project-store";

type Step = { id: string; title: string; version: string };
/** One open task from GET /api/tasks?status=open (project_steps, never a copy). */
export type HomeTask = { id: string; projectId: string; title: string; status: string; isNext: boolean; position: number; dueOn: string | null; version: string };
/** Hold this long on a task (without moving more than SLOP px) to pick it up and drag it to a new place. */
const HOLD_MS = 450, SLOP = 8;

/**
 * Home project card (UX-10). Header: project icon · project name · short date · ⋯ (popover). Body: a check
 * and the real next task. "Done" finishes that one action only:
 *  - with a next step, that step becomes done (PATCH /api/projects/:id/steps/:stepId) and the server clears the next action;
 *  - with only a next-action sentence, the sentence is cleared (PATCH /api/projects/:id nextAction:null).
 * The project status never changes here; completing the whole project is a separate confirmed action in ⋯.
 * Push to tomorrow changes the planned date only. Goal dates, Notion and Google stay as they are.
 * UX-18: one of two cards per row. The project is told apart by the card's colour and surface (its chosen preset, with
 * the name always shown); the icon is small. No pin (Home order is set in "Edit Home"; the stored pin value is left
 * untouched) and no "N open" count.
 * User request 2026-10-24: no due dates on the card, and every card has the same fixed height whatever it holds. Titles
 * stay on one line (a long one slides in from the right), extra tasks scroll inside the card, and a long press on a task
 * picks it up to drag it into a new order.
 */
export default function HomeProjectCard({ projectId, name, href, hasStep, actionTitle, tasks = null }: {
  projectId: string; name: string; href: string; hasStep: boolean; actionTitle: string | null;
  /** UX-15: every open task of this project, in its saved order. null = the task list is unavailable; fall back to the next action. */
  tasks?: HomeTask[] | null;
}) {
  const t = useT();
  const { state, items } = useProjects();
  const item = items[projectId];
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [undo, setUndo] = useState<ExecutionItem | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const ready = state === "ready" && Boolean(item);
  const pace = paceOf(item);
  const remover = useProjectDelete(() => void refreshProjects());
  const completed = item?.status === "completed";
  const { item: settings } = useDisplaySettings();
  const color = appearanceFor(settings, projectId).color;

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

  const run = (action: "complete" | "tomorrow") => {
    if (!item) return;
    setBusy(true); setConfirming(false); setNote(null);
    const before = item;
    source.action(projectId, { expectedVersion: item.version, action, pinned: undefined })
      .then(() => refreshAll())
      .then(() => {
        setNote({ text: action === "complete" ? "Whole project marked complete." : "Planned for tomorrow." });
        setUndo(before); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setUndo(null), 5000);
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
    <article className="v2-pj-card" data-pc={color} data-project-row={projectId} aria-busy={busy || undefined}>
      <div className="v2-pj-top">
        <span className="v2-pj-head">
          <span className="v2-pj-headline">
            <ProjectSwatch projectId={projectId} size={13} />
            <Link href={href} className="v2-pj-name" title={name}><span className="v2-pj-name-text">{keepDots(name)}</span></Link>
            <span className="v2-kind-tag" data-kind="goal">{t("Project", "프로젝트")}</span>
          </span>
        </span>
        {ready && !completed && <PopoverMenu label={t("Project actions", "프로젝트 메뉴")} triggerClassName="v2-icon-btn v2-pj-more" items={[
          { key: "tomorrow", label: t("Push to tomorrow", "내일로 미루기"), icon: CalendarClock, onSelect: () => run("tomorrow"), disabled: busy },
          { key: "complete", label: t("Complete whole project…", "프로젝트 전체 완료…"), icon: CheckCheck, separatorBefore: true, onSelect: () => setConfirming(true), disabled: busy },
          { key: "delete", label: t("Delete", "삭제"), icon: Trash2, danger: true, separatorBefore: true, disabled: busy, onSelect: () => item && remover.ask({ id: projectId, title: name, updatedAt: item.version }) },
        ]}><MoreHorizontal size={18} aria-hidden="true" /></PopoverMenu>}
      </div>
      {completed ? <p className="v2-meta" style={{ margin: 0 }}>This project is complete.</p>
        : tasks && tasks.length > 0 ? <TaskList projectId={projectId} name={name} tasks={tasks} disabled={busy} />
        : actionTitle ? <div className="v2-pj-step">
          <button type="button" className="v2-todo-check" disabled={busy || !ready} onClick={() => void completeAction()} aria-label={`Done: ${actionTitle}`} title="Done"><Check size={16} aria-hidden="true" /></button>
          <MarqueeTitle text={actionTitle} className="v2-pj-action" />
        </div>
        : <Link href={`${href}&pt=todo`} className="v2-text-link v2-pj-set"><Plus size={15} aria-hidden="true" />{t("Set the next task", "다음 할 일 정하기")}</Link>}
      {pace && !completed && <GoalCells pace={pace} compact />}
      {(note || undo) && <p aria-live="polite" className="v2-meta" style={{ margin: 0, color: note?.error ? "var(--v2-danger)" : undefined }}>{note?.text}{undo && <> <button type="button" className="v2-link-btn" onClick={revert}>Undo</button></>}</p>}
      {remover.dialog}
      <ConfirmDialog open={confirming} title={t("Complete the whole project?", "프로젝트 전체를 완료할까요?")} confirmLabel={t("Complete project", "프로젝트 완료")} busy={busy} onCancel={() => setConfirming(false)} onConfirm={() => run("complete")}>
        {t(`“${name}” will be marked complete. You can undo it right after.`, `‘${name}’ 프로젝트가 완료로 표시돼요. 바로 되돌릴 수 있어요.`)}
      </ConfirmDialog>
    </article>
  );
}

/**
 * UX-15: a project's open tasks on Home. Each row finishes that one task (the same PATCH as the project's 할 일 tab, with
 * its version), disappears at once, and offers Undo.
 * User request 2026-10-24: every task shows on one line in the saved order; more than fit scroll inside the card (which keeps
 * its height). Hold a task for a moment to pick it up, drag it up or down, and let go to save the new order with the
 * project's reorder route (POST /api/projects/:id/steps/reorder, every step's version checked). Finished tasks keep their
 * places among the project's steps; only the open ones move. The project page's Move up/down stays the keyboard path.
 */
function TaskList({ projectId, name, tasks, disabled }: { projectId: string; name: string; tasks: HomeTask[]; disabled: boolean }) {
  const [hidden, setHidden] = useState<Record<string, true>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean; undo?: { id: string; version: string } } | null>(null);
  // The order shown after a drop, until the refreshed task list arrives.
  const [saved, setSaved] = useState<{ from: HomeTask[]; ids: string[] } | null>(null);
  const order = saved?.from === tasks ? saved.ids : null;
  const [drag, setDrag] = useState<{ id: string; from: number; to: number; offset: number; row: number } | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const press = useRef<{ id: string; pointerId: number; x: number; y: number; scroll: number; row: number; timer: ReturnType<typeof setTimeout> | null; active: boolean } | null>(null);
  const [more, setMore] = useState(false);
  useEffect(() => () => { if (press.current?.timer) clearTimeout(press.current.timer); }, []);
  // While a task is picked up the page must not scroll under the finger. This has to be a non-passive listener that is
  // already in place when the touch starts, so the browser asks it before scrolling.
  useEffect(() => {
    const el = list.current; if (!el) return;
    const hold = (event: TouchEvent) => { if (press.current?.active && event.cancelable) event.preventDefault(); };
    el.addEventListener("touchmove", hold, { passive: false });
    return () => el.removeEventListener("touchmove", hold);
  }, []);

  const byId = new Map(tasks.map(t => [t.id, t]));
  const base = (order ? order.map(id => byId.get(id)).filter((t): t is HomeTask => Boolean(t)) : tasks).filter(t => !hidden[t.id]);
  const shown = drag ? moveItem(base, drag.from, drag.to) : base;
  const listId = `pj-tasks-${projectId}`;
  const endpoint = `/api/projects/${encodeURIComponent(projectId)}/steps`;
  // A soft fade at the bottom while more tasks are below.
  useEffect(() => {
    const el = list.current; if (!el) return;
    const check = () => setMore(el.scrollTop + el.clientHeight < el.scrollHeight - 2);
    check();
    el.addEventListener("scroll", check, { passive: true });
    const observer = new ResizeObserver(check); observer.observe(el);
    return () => { el.removeEventListener("scroll", check); observer.disconnect(); };
  }, [shown.length]);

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
      // The status line survives the card (its last task can leave the list); Undo stays next to the list while it is shown.
      notify(`“${task.title}” done. The project stays in progress.`);
      setNote({ text: "Done.", undo: item ? { id: task.id, version: item.version } : undefined });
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

  // The open tasks take the slots they already hold among all of the project's steps, in their new order.
  const saveOrder = async (ids: string[]) => {
    setSaved({ from: tasks, ids }); setBusy("order"); setNote(null);
    try {
      const r = await fetch(endpoint, { cache: "no-store" });
      const body = await r.json() as { items?: { id: string; version: string; position: number; archivedAt: string | null }[]; code?: string };
      if (!r.ok || !body.items) throw new Error(body.code ?? "storage_unavailable");
      const active = body.items.filter(s => !s.archivedAt).sort((a, b) => a.position - b.position);
      const moving = new Set(ids);
      if (active.filter(s => moving.has(s.id)).length !== ids.length) throw new Error("version_conflict");
      const queue = [...ids];
      const full = active.map(s => moving.has(s.id) ? queue.shift()! : s.id);
      const saved = await fetch(`${endpoint}/reorder`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ order: full, expectedVersions: Object.fromEntries(active.map(s => [s.id, s.version])) }) });
      const result = await saved.json().catch(() => ({})) as { code?: string };
      if (!saved.ok) throw new Error(result.code ?? "storage_unavailable");
      refresh();
    } catch (error) {
      setSaved(null);
      const code = error instanceof Error ? error.message : "storage_unavailable";
      setNote({ text: code === "version_conflict" ? "The tasks changed elsewhere. The latest order was reloaded." : "Couldn’t save the order. Please try again.", error: true });
      refresh();
    } finally { setBusy(null); }
  };

  const endPress = (commit: boolean) => {
    const p = press.current; press.current = null;
    if (p?.timer) clearTimeout(p.timer);
    if (!p?.active) return;
    const current = drag; setDrag(null);
    if (commit && current && current.from !== current.to) void saveOrder(moveItem(base, current.from, current.to).map(t => t.id));
  };
  const down = (event: ReactPointerEvent<HTMLLIElement>, task: HomeTask, index: number) => {
    if (disabled || busy !== null || base.length < 2 || event.button !== 0 || (event.target as Element).closest("button, a")) return;
    const row = event.currentTarget, pointerId = event.pointerId;
    press.current = { id: task.id, pointerId, x: event.clientX, y: event.clientY, scroll: list.current?.scrollTop ?? 0, row: row.offsetHeight, active: false, timer: setTimeout(() => {
      const p = press.current; if (!p || p.id !== task.id) return;
      p.active = true; p.timer = null;
      try { row.setPointerCapture(pointerId); } catch { /* the pointer already ended */ }
      navigator.vibrate?.(12);
      setDrag({ id: task.id, from: index, to: index, offset: 0, row: p.row });
    }, HOLD_MS) };
  };
  const move = (event: PointerEvent | ReactPointerEvent<HTMLLIElement>) => {
    const p = press.current; if (!p || p.pointerId !== event.pointerId) return;
    if (!p.active) { if (Math.hypot(event.clientX - p.x, event.clientY - p.y) > SLOP) endPress(false); return; }
    event.preventDefault();
    const el = list.current; if (!el) return;
    const box = el.getBoundingClientRect();
    // The card shows up to three rows, so the list scrolls only once the finger leaves it.
    if (event.clientY < box.top) el.scrollTop -= 4; else if (event.clientY > box.bottom) el.scrollTop += 4;
    const dy = event.clientY - p.y + (el.scrollTop - p.scroll);
    setDrag(d => d && { ...d, to: Math.max(0, Math.min(base.length - 1, d.from + Math.round(dy / p.row))), offset: dy });
  };

  // Once a task is lifted, follow the finger anywhere: the card is short, and the lifted row can move in the DOM (losing
  // pointer capture), so the drop is often outside every row.
  useEffect(() => {
    if (!drag) return;
    const up = () => endPress(true), cancel = () => endPress(false);
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", cancel); };
  });

  return <>
    <ul ref={list} className="v2-pj-tasks" id={listId} aria-label={`Open tasks in ${name}`} data-no-swipe="" data-more={more || undefined} data-dragging={drag ? "" : undefined}>
      {shown.map(task => {
        const lifted = drag?.id === task.id;
        const shift = lifted && drag ? drag.offset - (drag.to - drag.from) * drag.row : 0;
        return <li key={task.id} className="v2-pj-task" data-next={task.isNext || undefined} data-lifted={lifted || undefined} style={lifted ? { transform: `translateY(${shift}px)` } : undefined}
          onPointerDown={event => down(event, task, base.indexOf(task))} onPointerMove={event => { if (!press.current?.active) move(event); }} onPointerUp={() => { if (!press.current?.active) endPress(false); }} onPointerCancel={() => { if (!press.current?.active) endPress(false); }}
          onContextMenu={event => { if (press.current) event.preventDefault(); }}>
          <button type="button" className="v2-todo-check" disabled={disabled || busy !== null} onClick={() => void done(task)} aria-label={`Done: ${task.title}`} title="Done"><Check size={16} aria-hidden="true" /></button>
          <div className="v2-pj-task-main">
            <MarqueeTitle text={task.title} className="v2-pj-action" />
            {task.status === "waiting" || task.status === "blocked" ? <span className="v2-sr-only">{task.status === "waiting" ? "Waiting" : "Blocked"}</span> : null}
          </div>
        </li>;
      })}
    </ul>
    {note && <p aria-live="polite" className="v2-meta v2-pj-note" style={{ margin: 0, color: note.error ? "var(--v2-danger)" : undefined }}>{note.text}{note.undo && <> <button type="button" className="v2-link-btn" onClick={() => void undo()} disabled={busy !== null}>Undo</button></>}</p>}
  </>;
}

function moveItem<T>(items: T[], from: number, to: number) {
  const next = items.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
