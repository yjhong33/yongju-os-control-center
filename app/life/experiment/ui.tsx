"use client";

import { useEffect, useId, useRef } from "react";
import { Check, Ellipsis, LoaderCircle, Minus, Star, TriangleAlert, X } from "lucide-react";
import { FAILURE_CAUSES } from "@/lib/personal-os/model.mjs";
import { HABIT_STATE_META, TASK_STATUS_LABEL, type Habit, type HabitLog, type HabitState, type RowStatus, type SheetState, type TaskDraft, type TaskStatus, type Toast } from "./types";

const MOTION = "transition-colors duration-150 ease-out motion-reduce:transition-none";
const HABIT_ORDER: HabitState[] = ["success", "failure", "not_applicable", "unknown"];

export function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

export function RowSaveNote({ status }: { status?: RowStatus }) {
  if (!status) return null;
  if (status.kind === "saving") return <span className="inline-flex items-center gap-1 text-slate-400"><LoaderCircle aria-hidden className="h-3 w-3 animate-spin motion-reduce:animate-none" />저장 중…</span>;
  if (status.kind === "saved") return <span className="text-cyan-300">저장됨</span>;
  return null;
}

export function RowError({ status }: { status?: RowStatus }) {
  if (!status || status.kind !== "error") return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 text-xs text-rose-300">
      <TriangleAlert aria-hidden className="h-3.5 w-3.5" />
      <span>{status.message}</span>
      {status.retry && <button type="button" onClick={status.retry} className="min-h-11 rounded-lg border border-rose-300/50 px-2.5 font-semibold hover:bg-rose-400/10">다시 시도</button>}
      {status.reload && <button type="button" onClick={status.reload} className="min-h-11 rounded-lg border border-rose-300/50 px-2.5 font-semibold hover:bg-rose-400/10">새로 불러오기</button>}
      {status.signInHref && <a href={status.signInHref} className="inline-flex min-h-11 items-center rounded-lg border border-rose-300/50 px-2.5 font-semibold hover:bg-rose-400/10">다시 로그인</a>}
    </div>
  );
}

function HabitStateIcon({ state }: { state: HabitState }) {
  if (state === "success") return <Check aria-hidden className="h-5 w-5" strokeWidth={3} />;
  if (state === "failure") return <X aria-hidden className="h-5 w-5" strokeWidth={3} />;
  if (state === "not_applicable") return <Minus aria-hidden className="h-5 w-5" strokeWidth={3} />;
  return null;
}

const habitButtonClass: Record<HabitState, string> = {
  success: "bg-cyan-400 text-[#07101f]",
  failure: "bg-rose-400 text-[#1a0710]",
  not_applicable: "bg-slate-700 text-slate-100",
  unknown: "border-2 border-dashed border-slate-500 text-slate-400 bg-transparent",
};
const habitTextClass: Record<HabitState, string> = { success: "text-cyan-300", failure: "text-rose-300", not_applicable: "text-slate-300", unknown: "text-slate-400" };
const pickerSelectedClass: Record<HabitState, string> = {
  success: "bg-cyan-400 text-[#07101f]",
  failure: "bg-rose-400 text-[#1a0710]",
  not_applicable: "bg-slate-600 text-white",
  unknown: "bg-[#2a3850] text-white",
};

export function HabitRow({ habit, log, streak, expanded, status, onTap, onToggleExpand, onPick, onToggleCause }: {
  habit: Habit;
  log: HabitLog;
  streak: number;
  expanded: boolean;
  status?: RowStatus;
  onTap: () => void;
  onToggleExpand: () => void;
  onPick: (state: HabitState) => void;
  onToggleCause: (cause: string) => void;
}) {
  const pickerId = useId();
  const meta = HABIT_STATE_META[log.state];
  const detail = log.state === "failure" && log.causes.length ? log.causes.join(", ") : streak > 1 ? `직전 ${streak}일 연속` : "";
  return (
    <li className="border-b border-white/5 px-2 py-1.5 last:border-b-0 sm:px-3">
      <div className="flex min-h-14 items-center gap-3">
        <button
          type="button"
          onClick={onTap}
          aria-label={`${habit.name} — ${log.state === "success" ? "완료 취소" : "완료로 표시"} (현재 ${meta.label})`}
          className={cx("grid h-11 w-11 shrink-0 place-items-center rounded-full", MOTION, habitButtonClass[log.state])}
        >
          <HabitStateIcon state={log.state} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-5 text-slate-100">{habit.name}</p>
          <p className="mt-0.5 flex flex-wrap gap-x-1.5 text-xs">
            <span className={cx("font-semibold", habitTextClass[log.state])}>{meta.label}</span>
            {detail && <span className="text-slate-400">· {detail}</span>}
            <RowSaveNote status={status} />
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={expanded}
          aria-controls={pickerId}
          className="min-h-11 min-w-14 rounded-xl border border-white/12 px-3 text-[13px] text-slate-300 hover:bg-white/5"
        >
          {expanded ? "닫기" : "상태"}
        </button>
      </div>
      <div className="pl-14"><RowError status={status} /></div>
      {expanded && (
        <div id={pickerId} className="space-y-2 pb-2 pt-1">
          <fieldset>
            <legend className="sr-only">{habit.name} 상태 선택</legend>
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#162238] p-1">
              {HABIT_ORDER.map((state) => {
                const checked = log.state === state;
                return (
                  <label key={state} className={cx("relative flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-lg px-1 text-xs font-bold focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-cyan-300", MOTION, checked ? pickerSelectedClass[state] : "text-slate-300 hover:bg-white/5")}>
                    <input type="radio" className="sr-only" name={`${pickerId}-state`} value={state} checked={checked} onChange={() => onPick(state)} />
                    <span aria-hidden>{HABIT_STATE_META[state].symbol}</span>{HABIT_STATE_META[state].label}
                  </label>
                );
              })}
            </div>
          </fieldset>
          {log.state === "failure" && (
            <div>
              <p className="mb-1.5 text-xs text-slate-400">원인 (선택 · 여러 개)</p>
              <div className="flex flex-wrap gap-1.5">
                {FAILURE_CAUSES.map((cause: string) => {
                  const on = log.causes.includes(cause);
                  return <button key={cause} type="button" aria-pressed={on} onClick={() => onToggleCause(cause)} className={cx("min-h-11 rounded-full border px-3 text-xs font-semibold", MOTION, on ? "border-rose-400 bg-rose-400/15 text-rose-200" : "border-white/14 text-slate-300 hover:bg-white/5")}>{cause}</button>;
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

export function TaskRow({ title, source, dueLabel, status, priority, overdueDays, rowStatus, onToggle, onEdit }: {
  title: string;
  source: string;
  dueLabel: string;
  status: TaskStatus;
  priority: boolean;
  overdueDays: number;
  rowStatus?: RowStatus;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const done = status === "completed";
  const hold = status === "on_hold";
  return (
    <li className="flex items-start gap-1 border-b border-white/5 px-1 py-1.5 last:border-b-0">
      <button type="button" onClick={onToggle} aria-label={`${title} — ${done ? "완료 취소" : "완료로 표시"}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl">
        <span className={cx("grid h-[22px] w-[22px] place-items-center rounded-[7px]", MOTION, done ? "bg-cyan-400 text-[#07101f]" : hold ? "border-2 border-dashed border-amber-300" : "border-2 border-slate-500")}>
          {done && <Check aria-hidden className="h-3.5 w-3.5" strokeWidth={3.5} />}
        </span>
      </button>
      <div className="min-w-0 flex-1 py-2">
        <p className={cx("text-[15px] leading-5", done ? "text-slate-400 line-through" : "text-slate-100")}>
          {priority && <Star aria-label="최우선" className="mr-1 inline h-3.5 w-3.5 -translate-y-px fill-cyan-300 text-cyan-300" />}
          {title}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
          <span>{source} · {dueLabel}</span>
          {overdueDays > 0 && <span className="rounded-full bg-rose-400/10 px-2 py-px font-bold text-rose-300">{overdueDays}일 초과</span>}
          {hold && <span className="rounded-full bg-amber-300/10 px-2 py-px font-bold text-amber-300">보류</span>}
          <RowSaveNote status={rowStatus} />
        </p>
        <div className="mt-1"><RowError status={rowStatus} /></div>
      </div>
      <button type="button" onClick={onEdit} aria-label={`${title} 편집 · 보류 · 삭제`} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-slate-400 hover:bg-white/5">
        <Ellipsis aria-hidden className="h-5 w-5" />
      </button>
    </li>
  );
}

export function Segmented<T extends string>({ label, options, value, onChange }: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-0.5 overflow-x-auto rounded-2xl bg-[#0b1729] p-1 [scrollbar-width:none]">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(option.value)}
            className={cx("shrink-0 grow rounded-xl px-3 text-[13px]", "min-h-11", MOTION, selected ? "bg-cyan-400 font-extrabold text-[#07101f]" : "font-medium text-slate-300 hover:bg-white/5")}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function RadioSegment<T extends string | null>({ name, legend, options, value, onChange }: { name: string; legend: string; options: Array<{ value: T; label: string }>; value: T; onChange: (value: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-[13px] text-slate-400">{legend}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-[#162238] p-1">
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <label key={String(option.value)} className={cx("relative flex min-h-11 cursor-pointer items-center justify-center rounded-lg text-[13px] font-bold focus-within:outline-2 focus-within:outline-cyan-300", MOTION, checked ? "bg-cyan-400 text-[#07101f]" : "text-slate-300 hover:bg-white/5")}>
              <input type="radio" className="sr-only" name={name} checked={checked} onChange={() => onChange(option.value)} />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function TaskSheet({ sheet, dueOptions, onChange, onClose, onSave, onDelete }: {
  sheet: SheetState;
  dueOptions: Array<{ value: string | null; label: string }>;
  onChange: (patch: Partial<TaskDraft>) => void;
  onClose: () => void;
  onSave: () => void;
  onDelete: () => void;
}) {
  const titleRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLFormElement>(null);
  const headingId = useId();
  const nameId = useId();
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    titleRef.current?.focus();
    return () => opener?.focus?.();
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); }
      if (event.key === "Tab") {
        const nodes = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]') ?? []);
        const first = nodes[0], last = nodes[nodes.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  useEffect(() => {
    const changed: Array<[HTMLElement, boolean]> = [];
    let node = dialogRef.current?.parentElement;
    while (node?.parentElement) {
      for (const sibling of Array.from(node.parentElement.children)) if (sibling !== node && sibling instanceof HTMLElement) { changed.push([sibling, sibling.inert]); sibling.inert = true; }
      node = node.parentElement;
      if (node === document.body) break;
    }
    return () => changed.forEach(([element, inert]) => { element.inert = inert; });
  }, []);
  const canSave = sheet.draft.title.trim().length > 0 && !sheet.saving;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center">
      <button type="button" aria-label="시트 닫기" onClick={onClose} className="absolute inset-0 bg-[#02060f]/65 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200" />
      <form
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        onSubmit={(event) => { event.preventDefault(); if (canSave) onSave(); }}
        className="relative w-full max-w-lg space-y-4 rounded-t-3xl border-t border-white/12 bg-[#0f1d33] px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 motion-safe:animate-in motion-safe:slide-in-from-bottom-6 motion-safe:duration-200 sm:rounded-3xl sm:border sm:p-6"
      >
        <div aria-hidden className="mx-auto h-1 w-10 rounded-full bg-slate-600 sm:hidden" />
        <h2 id={headingId} className="text-base font-extrabold">{sheet.mode === "new" ? "새 과제" : "과제 편집"}</h2>
        <div className="space-y-1.5">
          <label htmlFor={nameId} className="text-[13px] text-slate-400">제목</label>
          <input id={nameId} ref={titleRef} value={sheet.draft.title} onChange={(event) => onChange({ title: event.target.value })} className="min-h-11 w-full rounded-xl border border-white/14 bg-[#07101f] px-3 text-[15px] text-slate-100 outline-none focus-visible:border-cyan-300" />
        </div>
        <RadioSegment name={`${nameId}-due`} legend="기한" options={dueOptions} value={sheet.draft.dueDate} onChange={(dueDate) => onChange({ dueDate })} />
        <RadioSegment<TaskStatus> name={`${nameId}-status`} legend="상태" options={(["open", "on_hold", "completed"] as TaskStatus[]).map((value) => ({ value, label: TASK_STATUS_LABEL[value] }))} value={sheet.draft.status} onChange={(status) => onChange({ status })} />
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" checked={sheet.draft.priority} onChange={(event) => onChange({ priority: event.target.checked })} className="h-5 w-5 accent-cyan-400" />
          오늘의 최우선 과제로 지정
        </label>
        {sheet.error && <p role="alert" className="rounded-xl border border-rose-400/40 bg-rose-400/10 px-3 py-2.5 text-[13px] text-rose-200">{sheet.error} 입력은 그대로 있습니다 — 다시 저장해 주세요.</p>}
        <div className="flex gap-2">
          {sheet.mode === "edit" && <button type="button" onClick={onDelete} className="min-h-12 rounded-2xl border border-rose-400/40 px-4 text-sm font-bold text-rose-300 hover:bg-rose-400/10">삭제</button>}
          <button type="button" onClick={onClose} className="min-h-12 flex-1 rounded-2xl border border-white/14 text-sm font-bold text-slate-100 hover:bg-white/5">취소</button>
          <button type="submit" disabled={!canSave} className="min-h-12 flex-1 rounded-2xl bg-cyan-400 text-sm font-extrabold text-[#07101f] disabled:cursor-not-allowed disabled:opacity-45">{sheet.saving ? "저장 중…" : sheet.error ? "다시 저장" : "저장"}</button>
        </div>
      </form>
    </div>
  );
}

export function ToastBar({ toast, onUndo, onDismiss }: { toast: Toast | null; onUndo: () => void; onDismiss: () => void }) {
  if (!toast) return null;
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[5.5rem] z-50 flex justify-center lg:bottom-6">
      <div role="status" className={cx("pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-2xl py-1 pl-4 pr-1 text-sm shadow-[0_10px_30px_rgba(0,0,0,.4)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-200", toast.tone === "error" ? "bg-rose-200 text-[#1a0710]" : "bg-[#e8eef8] text-[#07101f]")}>
        <span className="flex-1">{toast.text}</span>
        {toast.undo ? (
          <button type="button" onClick={onUndo} className="min-h-11 rounded-xl px-3 font-extrabold text-cyan-800 hover:bg-black/5">되돌리기</button>
        ) : (
          <button type="button" onClick={onDismiss} aria-label="알림 닫기" className="grid h-11 w-11 place-items-center rounded-xl hover:bg-black/5"><X aria-hidden className="h-4 w-4" /></button>
        )}
      </div>
    </div>
  );
}
