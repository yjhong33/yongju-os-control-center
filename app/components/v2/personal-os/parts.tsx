"use client";
import {radioKeys} from "./radio-keys";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Check, LoaderCircle, Minus, MoreHorizontal, Pencil, Repeat, Star, TriangleAlert, X } from "lucide-react";
import * as M from "@/lib/personal-os/model.mjs";
import { StatusBadge } from "../ui";
import { HABIT_ORDER, HABIT_STATE_META, type Habit, type HabitLog, type HabitState, type RowStatus, type Task } from "./types";

export const cx = (...v: Array<string | false | null | undefined>) => v.filter(Boolean).join(" ");

/** Inline “Saving… / Saved” next to a row's meta line. */
export function RowNote({ status }: { status?: RowStatus }) {
  if (!status || status.kind === "error") return null;
  return status.kind === "saving"
    ? <span className="v2-pos-saving"><LoaderCircle size={12} aria-hidden="true" className="v2-pos-spin" />Saving…</span>
    : <span className="v2-pos-saved">Saved</span>;
}

/** Failed save: the value is already restored; offer the one action that can help (retry / reload / sign in). */
export function RowError({ status }: { status?: RowStatus }) {
  if (!status || status.kind !== "error") return null;
  return <div role="alert" className="v2-pos-row-error">
    <TriangleAlert size={14} aria-hidden="true" />
    <span className="v2-pos-row-error-text">{status.message}</span>
    {status.retry && <button type="button" className="v2-btn v2-pos-mini" onClick={status.retry}>Try again</button>}
    {status.reload && <button type="button" className="v2-btn v2-pos-mini" onClick={status.reload}>Reload</button>}
    {status.signInHref && <a className="v2-btn v2-pos-mini" href={status.signInHref}>Sign in again</a>}
  </div>;
}

function StateGlyph({ state, size = 20 }: { state: HabitState; size?: number }) {
  if (state === "success") return <Check size={size} strokeWidth={3} aria-hidden="true" />;
  if (state === "failure") return <X size={size} strokeWidth={3} aria-hidden="true" />;
  if (state === "not_applicable") return <Minus size={size} strokeWidth={3} aria-hidden="true" />;
  return null;
}

/**
 * Habit row. The round button is the one-tap path and only ever moves Not logged ⇄ Done — Missed can never come from
 * a stray tap. “More” opens an inline radiogroup with all four states, and Missed shows optional cause chips.
 */
export function HabitRow({ habit, log, streak, expanded, status, onTap, onToggleExpand, onPick, onToggleCause, onEdit }: {
  habit: Habit; log: HabitLog; streak: number; expanded: boolean; status?: RowStatus;
  onTap: () => void; onToggleExpand: () => void; onPick: (state: HabitState) => void; onToggleCause: (cause: string) => void; onEdit?: () => void;
}) {
  const pickerId = useId();
  const meta = HABIT_STATE_META[log.state];
  const detail = log.state === "failure" && log.causes.length ? log.causes.join(", ") : streak > 1 ? `${streak}-day streak before` : "";
  return <li className="v2-pos-habit" data-state={log.state}>
    <div className="v2-pos-habit-line">
      <button type="button" className="v2-pos-dot" data-state={log.state} onClick={onTap}
        aria-label={`${habit.name} — ${log.state === "success" ? "undo done" : "mark done"} (now ${meta.label})`}>
        <StateGlyph state={log.state} />
      </button>
      <span className="v2-pos-habit-main">
        <span className="v2-row-title" lang="ko">{habit.name}</span>
        <span className="v2-pos-meta">
          <b className="v2-pos-state" data-state={log.state}>{meta.label}</b>
          {detail && <span lang="ko">· {detail}</span>}
          <RowNote status={status} />
        </span>
      </span>
      <button type="button" className="v2-btn v2-btn-ghost v2-pos-more" aria-expanded={expanded} aria-controls={pickerId} onClick={onToggleExpand}>
        {expanded ? "Close" : "More"}<span className="v2-sr-only"> states for {habit.name}</span>
      </button>
    </div>
    <RowError status={status} />
    {expanded && <div id={pickerId} className="v2-pos-picker">
      <div role="radiogroup" onKeyDown={radioKeys} aria-label={`${habit.name} state`} className="v2-pos-states">
        {HABIT_ORDER.map(state => <button key={state} type="button" role="radio" aria-checked={log.state === state} data-state={state}
          className="v2-pos-state-btn" onClick={() => onPick(state)}>
          <span aria-hidden="true">{HABIT_STATE_META[state].symbol}</span>{HABIT_STATE_META[state].label}
        </button>)}
      </div>
      {log.state === "failure" && <div className="v2-pos-causes">
        <span className="v2-meta">Why?</span>
        <div className="v2-chips">{(M.FAILURE_CAUSES as readonly string[]).map(cause => <button key={cause} type="button" lang="ko"
          className="v2-pos-cause" aria-pressed={log.causes.includes(cause)} onClick={() => onToggleCause(cause)}>{cause}</button>)}</div>
      </div>}
      {onEdit && <button type="button" className="v2-btn v2-btn-ghost v2-pos-edit-habit" onClick={onEdit}><Pencil size={16} aria-hidden="true" />Edit habit<span className="v2-sr-only"> {habit.name}</span></button>}
    </div>}
  </li>;
}

/** To-do row: one tap completes (a binary state, so a check is the right control); hold, due date and delete live in the sheet. */
export function TaskRow({ task, today, status, onToggle, onEdit }: { task: Task; today: string; status?: RowStatus; onToggle: () => void; onEdit: () => void }) {
  const done = task.status === "completed";
  const overdue = M.overdueDays(task, today) as number;
  const due = !task.dueDate ? "No date" : task.dueDate === today ? "Today" : task.dueDate === M.addDays(today, 1) ? "Tomorrow" : shortDate(task.dueDate);
  return <li className="v2-pos-task" data-done={done || undefined}>
    <div className="v2-pos-task-line">
      <button type="button" className="v2-todo-check v2-pos-check" aria-pressed={done} onClick={onToggle} aria-label={`${task.title} — ${done ? "mark not done" : "mark done"}`}>
        <span className="v2-pos-check-ring">{done && <Check size={14} strokeWidth={3.2} aria-hidden="true" />}</span>
      </button>
      <span className="v2-pos-task-main">
        <span className="v2-row-title v2-pos-task-title" lang="ko">{task.title}</span>
        <span className="v2-pos-meta">
          {task.priority && !done && <span className="v2-pos-priority"><Star size={12} aria-hidden="true" />{task.priorityLevel === "critical" ? "Critical" : "Top priority"}</span>}
          {overdue > 0 && <StatusBadge tone="danger">Overdue {overdue}d</StatusBadge>}
          {task.status === "on_hold" && <StatusBadge tone="waiting">On hold</StatusBadge>}
          {task.recurrenceId && <span className="v2-pos-repeat-tag"><Repeat size={12} aria-hidden="true" />Repeats</span>}
          <span>{due}</span>
          {task.source && <span lang="ko">· {task.source}</span>}
          <RowNote status={status} />
        </span>
      </span>
      <button type="button" className="v2-icon-btn" onClick={onEdit} aria-label={`Edit, hold or delete ${task.title}`}><MoreHorizontal size={18} aria-hidden="true" /></button>
    </div>
    <RowError status={status} />
  </li>;
}

export function shortDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}
export function longDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}

/**
 * Last 7 days. Rows are days (oldest → today), columns are habits, so five habits fit a 360px phone with real 44px
 * cells and no sideways scrolling. With more habits the table keeps 44px cells and scrolls inside its own panel. Each cell moves the screen to that date with the habit's picker open.
 */
export function WeekGrid({ habits, logs, selected, today, minDate, onPick }: {
  habits: Habit[]; logs: Record<string, HabitLog>; selected: string; today: string; minDate: string; onPick: (day: string, habitId: string) => void;
}) {
  const days: string[] = [];
  for (let i = 6; i >= 0; i -= 1) { const day = M.addDays(today, -i) as string; if (day >= minDate) days.push(day); }
  const weekday = (iso: string) => new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  return <section className="v2-panel v2-pos-week" aria-labelledby="pos-week-h">
    <div className="v2-pos-sec-head"><h2 id="pos-week-h" className="v2-h2">Last 7 days</h2></div>
    <div className="v2-pos-week-scroll">
      {/* 42px day column + 47px (44px cell + 3px spacing) per habit; the page itself never scrolls sideways. */}
      <table className="v2-pos-week-table" style={{ minWidth: 48 + habits.length * 47 }}>
        <thead><tr><th scope="col"><span className="v2-sr-only">Day</span></th>{habits.map(habit => <th key={habit.id} scope="col" lang="ko"><span className="v2-pos-week-habit">{habit.short}</span></th>)}</tr></thead>
        <tbody>{days.map(day => <tr key={day} data-selected={day === selected || undefined}>
          <th scope="row"><span aria-hidden="true">{weekday(day)} {Number(day.slice(8))}</span><span className="v2-sr-only">{longDate(day)}</span></th>
          {habits.map(habit => {
            const log = M.getHabitLog(logs, habit.id, day) as HabitLog;
            return <td key={habit.id}><button type="button" className="v2-pos-cell" data-state={log.state} data-selected={day === selected || undefined}
              aria-label={`${habit.name}, ${longDate(day)}: ${HABIT_STATE_META[log.state].label}. Edit this day`} onClick={() => onPick(day, habit.id)}>
              <span aria-hidden="true">{HABIT_STATE_META[log.state].symbol}</span></button></td>;
          })}
        </tr>)}</tbody>
      </table>
    </div>
    <p className="v2-meta" style={{ margin: 0 }}>✓ Done · ✕ Missed · – N/A · ○ Not logged</p>
  </section>;
}

/**
 * Bottom sheet on phones, centred dialog from 640px. Native modal <dialog>: the page behind is inert, focus stays inside,
 * Escape and a backdrop tap close it, and focus returns to the control that opened it.
 */
export function Sheet({ open, title, onClose, children, closeLabel = "Cancel", dragToDismiss = false, background }: { open: boolean; title: string; onClose: () => void; children: ReactNode; closeLabel?: string; dragToDismiss?: boolean; background?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), returnTo = useRef<HTMLElement | null>(null);
  const pageScroll = useRef({x:0,y:0});
  const drag = useRef<{id:number;x:number;y:number;dy:number;dx:number;captured:boolean}|null>(null), suppressClick = useRef(0);
  const titleId = useId();
  const dragFrame=useRef(0),settling=useRef<Animation|null>(null),closing=useRef(false);
  const motionOff=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motion==='reduce';
  const finishDrag = (cancelled = false) => {
    const gesture=drag.current,d=ref.current;drag.current=null;cancelAnimationFrame(dragFrame.current);
    if(!gesture||!d)return;
    if(gesture.captured)suppressClick.current=performance.now()+400;
    const dismiss=!cancelled&&gesture.dy>=72&&gesture.dy>Math.abs(gesture.dx)*1.3;
    const from=d.style.transform||'translateY(0)';
    if(motionOff()||!gesture.captured){d.style.transform='';if(dismiss)onClose();return;}
    settling.current?.cancel();closing.current=dismiss;
    const exitY=Math.max(innerHeight,(visualViewport?.height??innerHeight)+(visualViewport?.offsetTop??0))+24;
    const animation=d.animate([{transform:from,opacity:1},{transform:dismiss?`translateY(${exitY}px)`:'translateY(0)',opacity:1}],{duration:dismiss?440:360,easing:'cubic-bezier(.22,.65,.3,1)',fill:'forwards'});
    settling.current=animation;
    animation.onfinish=()=>{d.style.transform=dismiss?`translateY(${exitY}px)`:'';animation.cancel();settling.current=null;closing.current=false;if(dismiss)onClose();};
  };
  useEffect(()=>()=>{cancelAnimationFrame(dragFrame.current);settling.current?.cancel();},[]);
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) { returnTo.current = document.activeElement as HTMLElement | null; pageScroll.current={x:window.scrollX,y:window.scrollY}; d.showModal(); }
    if (!open && d.open) { cancelAnimationFrame(dragFrame.current);settling.current?.cancel();settling.current=null;closing.current=false;drag.current=null;d.style.transform='';d.close(); returnTo.current?.focus({preventScroll:true}); if(dragToDismiss)window.scrollTo({left:pageScroll.current.x,top:pageScroll.current.y,behavior:"instant"}); }
  }, [open]);
  return <dialog ref={ref} className="v2-pos-sheet" data-drag-dismiss={dragToDismiss||undefined} aria-labelledby={titleId}
    onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => { if(closing.current||performance.now()<suppressClick.current){e.preventDefault();e.stopPropagation();return;}if (e.target === ref.current) onClose(); }}>
    {open && background && <div className="v2-pos-sheet-scenery" aria-hidden="true">{background}</div>}
    {open && <div className="v2-pos-sheet-box">
      {dragToDismiss ? <div className="v2-pos-sheet-drag-zone" data-no-swipe=""
        onPointerDown={e=>{if(!e.isPrimary){finishDrag(true);return;}if(e.button!==0||closing.current)return;settling.current?.cancel();settling.current=null;if(ref.current)ref.current.style.transform='';drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,captured:false};}}
        onPointerMove={e=>{const g=drag.current;if(!g||g.id!==e.pointerId)return;g.dx=e.clientX-g.x;g.dy=Math.max(0,e.clientY-g.y);if(Math.abs(g.dx)>g.dy+12){finishDrag(true);return;}if(g.dy>6){if(!g.captured){e.currentTarget.setPointerCapture(e.pointerId);g.captured=true;}cancelAnimationFrame(dragFrame.current);dragFrame.current=requestAnimationFrame(()=>{if(ref.current&&drag.current===g)ref.current.style.transform=`translateY(${g.dy*.9/(1+g.dy/1500)}px)`;});}}}
        onPointerUp={()=>finishDrag()} onPointerCancel={()=>finishDrag(true)}
        onClickCapture={e=>{if(performance.now()<suppressClick.current){e.preventDefault();e.stopPropagation();}}}>
        <button type="button" className="v2-pos-sheet-drag-handle" aria-label={closeLabel} onClick={onClose}><span className="v2-pos-sheet-grip" aria-hidden="true"/></button>
        <div className="v2-pos-sheet-head"><h2 id={titleId} className="v2-h2">{title}</h2></div>
      </div> : <>
      <span className="v2-pos-sheet-grip" aria-hidden="true" />
      <div className="v2-pos-sheet-head"><h2 id={titleId} className="v2-h2">{title}</h2><button type="button" className="v2-btn v2-btn-ghost" onClick={onClose}>{closeLabel}</button></div>
      </>}
      {children}
    </div>}
  </dialog>;
}
