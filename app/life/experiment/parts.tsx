"use client";

import { useState } from "react";
import { BookOpenCheck, CalendarDays, ChartNoAxesCombined, ChevronLeft, ChevronRight, ListTodo, MoreHorizontal, Pencil, X } from "lucide-react";
import { HeartPulse } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { addCalendarDays, isIsoDate } from "@/lib/personal-os/kst";
import type { Habit, HabitState, Task, TaskInput } from "@/lib/personal-os/types";

export const SECTIONS = [
  { id: "today", label: "오늘", icon: CalendarDays },
  { id: "tasks", label: "할 일", icon: ListTodo },
  { id: "habits", label: "습관", icon: HeartPulse },
  { id: "reflection", label: "회고", icon: BookOpenCheck },
  { id: "insights", label: "인사이트", icon: ChartNoAxesCombined },
] as const;
export type SectionId = (typeof SECTIONS)[number]["id"];

export function SectionTabs({ active, onSelect }: { active: SectionId; onSelect: (section: SectionId) => void }) {
  return <nav aria-label="실험 섹션" className="sticky top-0 z-20 -mx-4 grid grid-cols-5 gap-1 border-y border-white/10 bg-[#07101f]/95 px-2 py-2 shadow-sm backdrop-blur-lg sm:-mx-7 sm:px-5 lg:-mx-10 lg:px-8">
    {SECTIONS.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={active === id} onClick={() => onSelect(id)} className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-xs font-semibold transition-colors ${active === id ? "bg-primary/15 text-primary" : "text-slate-400 hover:bg-white/5 hover:text-slate-100"}`}><Icon aria-hidden="true" size={18} /><span>{label}</span></button>)}
  </nav>;
}

export function DateBar({ date, today, dayLabel, onChange }: { date: string; today: string; dayLabel: string; onChange: (date: string) => void }) {
  return <div className="flex min-h-14 items-center justify-between gap-2 rounded-2xl border border-white/10 bg-card px-2 py-2 sm:px-3">
    <button type="button" aria-label="하루 전" disabled={date <= "2026-11-03"} onClick={() => onChange(addCalendarDays(date, -1))} className="grid size-11 shrink-0 place-items-center rounded-xl text-slate-300 hover:bg-white/5 disabled:opacity-40"><ChevronLeft aria-hidden="true" /></button>
    <label className="relative flex min-h-11 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center text-center"><span className="font-semibold">{date === today ? "오늘" : "날짜 선택"} · {date}</span><span className="text-xs text-muted-foreground">{dayLabel} · KST</span><input aria-label="기록 날짜" type="date" value={date} min="2026-11-03" max={today} onChange={(event) => { if (isIsoDate(event.target.value)) onChange(event.target.value); }} className="absolute inset-0 cursor-pointer opacity-0" /></label>
    <button type="button" aria-label="하루 후" disabled={date >= today} onClick={() => onChange(addCalendarDays(date, 1))} className="grid size-11 shrink-0 place-items-center rounded-xl text-slate-300 hover:bg-white/5 disabled:opacity-40"><ChevronRight aria-hidden="true" /></button>
  </div>;
}

const STATE_META: Record<HabitState, { text: string; short: string; symbol: string }> = {
  success: { text: "완료", short: "완료", symbol: "✓" },
  failure: { text: "실패", short: "실패", symbol: "×" },
  not_applicable: { text: "해당 없음", short: "N/A", symbol: "–" },
  unknown: { text: "미확인", short: "미확인", symbol: "○" },
};
const STATES: HabitState[] = ["success", "failure", "not_applicable", "unknown"];
export const FAILURE_CAUSES = ["피곤", "스트레스", "지루함", "일정 변화", "환경"];

export function HabitRow({ habit, date, value, saving, error, onOneTap, onState, onRetry }: {
  habit: Habit; date: string; value: { state: HabitState; causes: string[] }; saving: boolean; error?: string;
  onOneTap: () => void; onState: (state: HabitState, causes?: string[]) => void; onRetry: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [pendingState, setPendingState] = useState<HabitState>(value.state);
  const [causes, setCauses] = useState<string[]>(value.causes);
  return <article className="border-b border-white/8 py-3 last:border-b-0" data-habit={habit.id} data-date={date}>
    <div className="flex min-h-12 items-center gap-3">
      <button type="button" onClick={onOneTap} aria-label={`${habit.name}: ${STATE_META[value.state].text}. 한 번 눌러 완료 또는 미확인으로 변경`} className={`grid size-12 shrink-0 place-items-center rounded-full border-2 text-lg font-bold ${value.state === "success" ? "border-primary bg-[var(--pos-state-success-bg)] text-[var(--pos-state-success-ink)]" : value.state === "failure" ? "border-destructive bg-[var(--pos-state-failure-bg)] text-[var(--pos-state-failure-ink)]" : value.state === "not_applicable" ? "border-[var(--pos-state-na-bg)] bg-[var(--pos-state-na-bg)] text-[var(--pos-state-na-ink)]" : "border-dashed border-slate-500 text-slate-400"}`}><span aria-hidden="true">{STATE_META[value.state].symbol}</span></button>
      <div className="min-w-0 flex-1"><p className="truncate font-medium">{habit.name}</p><p className="mt-0.5 text-xs text-muted-foreground">{STATE_META[value.state].text}{value.state === "failure" && value.causes.length ? ` · ${value.causes.join(", ")}` : ""}</p></div>
      <span className="min-w-12 text-right text-xs text-muted-foreground" role="status">{saving ? "반영 중" : error ? "실패" : ""}</span>
      <button type="button" aria-label={`${habit.name} 상태 선택`} aria-expanded={expanded} onClick={() => { setExpanded(!expanded); setPendingState(value.state); setCauses(value.causes); }} className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-white/5"><MoreHorizontal aria-hidden="true" /></button>
    </div>
    {error && <div className="ml-[60px] flex flex-wrap items-center gap-3 pb-2 text-sm text-rose-200"><span>{error}</span><button type="button" onClick={onRetry} className="min-h-11 underline underline-offset-4">다시 시도</button></div>}
    {expanded && <div className="ml-[60px] space-y-3 pb-2 pt-1">
      <div role="group" aria-label={`${habit.name} 상태`} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STATES.map((state) => <button key={state} type="button" aria-pressed={pendingState === state} onClick={() => { setPendingState(state); if (state !== "failure") onState(state); }} className={`min-h-11 rounded-xl border px-2 text-sm font-semibold aria-pressed:border-primary aria-pressed:bg-primary/10 ${state === "success" ? "text-[var(--pos-state-success-ink)]" : state === "failure" ? "text-[var(--pos-state-failure-ink)]" : state === "not_applicable" ? "text-[var(--pos-state-na-ink)]" : "text-[var(--pos-state-unknown-ink)]"}`}><span aria-hidden="true" className="mr-1">{STATE_META[state].symbol}</span>{STATE_META[state].short}</button>)}
      </div>
      {pendingState === "failure" && <fieldset className="space-y-2"><legend className="text-sm text-muted-foreground">원인 (선택)</legend><div className="flex flex-wrap gap-2">{FAILURE_CAUSES.map((cause) => <button key={cause} type="button" aria-pressed={causes.includes(cause)} onClick={() => setCauses((current) => current.includes(cause) ? current.filter((item) => item !== cause) : [...current, cause])} className="min-h-11 rounded-full border border-white/15 px-3 text-sm aria-pressed:border-destructive aria-pressed:bg-[var(--pos-state-failure-bg)] aria-pressed:text-[var(--pos-state-failure-ink)]">{cause}</button>)}</div><Button type="button" onClick={() => onState("failure", causes)} className="min-h-11">실패 기록</Button></fieldset>}
    </div>}
  </article>;
}

export function TaskRow({ task, today, saving, error, onToggle, onEdit, onRetry }: { task: Task; today: string; saving: boolean; error?: string; onToggle: () => void; onEdit: () => void; onRetry: () => void }) {
  const overdue = task.status === "open" && task.dueDate !== null && task.dueDate < today;
  return <article className="border-b border-white/8 py-3 last:border-b-0" data-task={task.id}>
    <div className="flex min-h-12 items-center gap-3">
      <input type="checkbox" checked={task.status === "completed"} onChange={onToggle} aria-label={`${task.title} 완료`} className="size-6 shrink-0 accent-cyan-300" />
      <div className="min-w-0 flex-1"><p className={`break-words font-medium ${task.status === "completed" ? "text-slate-500 line-through" : ""}`}>{task.title}</p><p className="mt-1 text-xs text-muted-foreground">{task.dueDate ? `기한 ${task.dueDate}` : "기한 없음"} · {task.source}{overdue ? <span className="ml-2 font-semibold text-rose-300">기한 초과 · 미완료</span> : ""}{task.status === "on_hold" ? <span className="ml-2">보류</span> : ""}</p></div>
      <span role="status" className="text-xs text-muted-foreground">{saving ? "반영 중" : error ? "실패" : ""}</span>
      <button type="button" aria-label={`${task.title} 편집`} onClick={onEdit} className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-white/5"><Pencil size={17} /></button>
    </div>
    {error && <div className="ml-9 flex flex-wrap items-center gap-3 pb-2 text-sm text-rose-200"><span>{error}</span><button type="button" onClick={onRetry} className="min-h-11 underline underline-offset-4">다시 시도</button></div>}
  </article>;
}

export type TaskDraft = TaskInput & { id?: string };
export function TaskSheet({ open, onOpenChange, initial, onSave, onDelete, busy, error: saveError }: { open: boolean; onOpenChange: (open: boolean) => void; initial?: Task; onSave: (draft: TaskDraft) => void; onDelete?: () => void; busy?: boolean; error?: string }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? "");
  const [priority, setPriority] = useState(initial?.priority ?? false);
  const [status, setStatus] = useState<Task["status"]>(initial?.status ?? "open");
  const [error, setError] = useState("");
  const submit = () => {
    if (!title.trim()) { setError("과제 이름을 입력해 주세요."); return; }
    if (dueDate && !isIsoDate(dueDate)) { setError("기한을 확인해 주세요."); return; }
    onSave({ id: initial?.id, title: title.trim(), dueDate: dueDate || null, priority, status, source: initial?.source ?? "30일 실험" });
  };
  return <Sheet open={open} onOpenChange={onOpenChange}><SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto rounded-t-3xl border-white/10 bg-[#0b1729] text-slate-100">
    <SheetHeader className="text-left"><SheetTitle>{initial ? "과제 편집" : "과제 추가"}</SheetTitle><SheetDescription>이 데모의 변경은 서버에 저장되지 않습니다.</SheetDescription></SheetHeader>
    <div className="mx-auto w-full max-w-xl space-y-4 px-4 pb-6">
      <label className="block text-sm font-medium">과제 이름<input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-white/15 bg-background px-3" maxLength={160} /></label>
      <label className="block text-sm font-medium">기한<input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-white/15 bg-background px-3" /></label>
      <label className="flex min-h-12 items-center gap-3"><input type="checkbox" checked={priority} onChange={(event) => setPriority(event.target.checked)} className="size-5 accent-cyan-300" />최우선 과제로 표시</label>
      <label className="block text-sm font-medium">상태<select value={status} onChange={(event) => setStatus(event.target.value as Task["status"])} className="mt-2 min-h-12 w-full rounded-xl border border-white/15 bg-background px-3"><option value="open">열림</option><option value="on_hold">보류</option><option value="completed">완료</option></select></label>
      {error && <p role="alert" className="text-sm text-rose-200">{error}</p>}
      {saveError && <p role="alert" className="text-sm text-rose-200">{saveError} 입력은 유지했습니다. 내용을 확인한 뒤 다시 반영할 수 있습니다.</p>}
      <div className="flex flex-wrap gap-2"><Button type="button" disabled={busy} onClick={submit} className="min-h-12 flex-1">{busy ? "반영 중…" : "반영"}</Button>{initial && onDelete && <Button type="button" disabled={busy} variant="destructive" onClick={onDelete} className="min-h-12">삭제</Button>}</div>
    </div>
  </SheetContent></Sheet>;
}

export function HabitStateSheet({ habit, value, open, saving, onOpenChange, onSave }: { habit: Habit | null; value: { state: HabitState; causes: string[] }; open: boolean; saving?: boolean; onOpenChange: (open: boolean) => void; onSave: (state: HabitState, causes: string[]) => void }) {
  const [state, setState] = useState<HabitState>(value.state);
  const [causes, setCauses] = useState(value.causes);
  return <Sheet open={open} onOpenChange={onOpenChange}><SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-3xl border-white/10 bg-[#0b1729] text-slate-100">
    <SheetHeader className="text-left"><SheetTitle>{habit?.name ?? "습관 상태"}</SheetTitle><SheetDescription>완료, 실패, 해당 없음, 미확인 중 하나를 선택하세요.</SheetDescription></SheetHeader>
    <div className="mx-auto w-full max-w-xl space-y-4 px-4 pb-6">
      <div role="group" aria-label="습관 상태 선택" className="grid grid-cols-2 gap-2 sm:grid-cols-4">{STATES.map((item) => <button key={item} type="button" aria-pressed={state === item} onClick={() => { setState(item); if (item !== "failure") onSave(item, []); }} className="min-h-12 rounded-xl border border-white/15 px-2 font-semibold aria-pressed:border-primary aria-pressed:bg-primary/10">{STATE_META[item].symbol} {STATE_META[item].text}</button>)}</div>
      {state === "failure" && <div className="space-y-3"><p className="text-sm text-muted-foreground">실패 원인 (선택)</p><div className="flex flex-wrap gap-2">{FAILURE_CAUSES.map((cause) => <button key={cause} type="button" aria-pressed={causes.includes(cause)} onClick={() => setCauses((current) => current.includes(cause) ? current.filter((item) => item !== cause) : [...current, cause])} className="min-h-11 rounded-full border border-white/15 px-3 aria-pressed:border-destructive aria-pressed:bg-[var(--pos-state-failure-bg)]">{cause}</button>)}</div><Button type="button" disabled={saving} onClick={() => onSave("failure", causes)} className="min-h-12 w-full">{saving ? "반영 중…" : "실패 기록"}</Button></div>}
      {state === "unknown" && <Button type="button" disabled={saving} onClick={() => onSave("unknown", [])} className="min-h-12 w-full">미확인으로 반영</Button>}
    </div>
  </SheetContent></Sheet>;
}

export function Toast({ message, undo, onUndo, onClose }: { message: string; undo?: boolean; onUndo?: () => void; onClose: () => void }) {
  if (!message) return null;
  return <div role="status" aria-live="polite" className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-lg items-center justify-between gap-3 rounded-2xl bg-slate-100 px-4 py-3 text-sm text-slate-900 shadow-xl sm:bottom-6"><span>{message}</span><div className="flex shrink-0 items-center gap-2">{undo && onUndo && <button type="button" onClick={onUndo} className="min-h-11 px-2 font-bold text-cyan-800">실행 취소</button>}<button type="button" onClick={onClose} aria-label="알림 닫기" className="grid size-11 place-items-center rounded-xl hover:bg-black/5"><X size={17} /></button></div></div>;
}

export function HabitWeek({ habits, logs, date, onChoose }: { habits: Habit[]; logs: Record<string, { state: HabitState; causes: string[] }>; date: string; onChoose: (date: string, habit: string) => void }) {
  const days = Array.from({ length: 7 }, (_, index) => addCalendarDays(date, index - 6));
  return <div className="overflow-x-auto"><table className="w-full min-w-[420px] border-separate border-spacing-1 text-center text-xs"><caption className="sr-only">최근 7일 습관 기록</caption><thead><tr><th scope="col" className="text-left">습관</th>{days.map((day) => <th key={day} scope="col">{day.slice(5)}</th>)}</tr></thead><tbody>{habits.map((habit) => <tr key={habit.id}><th scope="row" className="max-w-24 truncate text-left font-medium">{habit.name}</th>{days.map((day) => { const state = logs[`${habit.id}:${day}`]?.state ?? "unknown"; return <td key={day}><button type="button" onClick={() => onChoose(day, habit.id)} aria-label={`${day} ${habit.name}: ${STATE_META[state].text}, 수정`} className={`grid size-10 place-items-center rounded-xl border font-bold ${state === "success" ? "border-primary bg-[var(--pos-state-success-bg)] text-[var(--pos-state-success-ink)]" : state === "failure" ? "border-destructive bg-[var(--pos-state-failure-bg)] text-[var(--pos-state-failure-ink)]" : state === "not_applicable" ? "border-[var(--pos-state-na-bg)] bg-[var(--pos-state-na-bg)] text-[var(--pos-state-na-ink)]" : "border-dashed border-white/20 text-slate-500"}`}>{STATE_META[state].symbol}</button></td>; })}</tr>)}</tbody></table></div>;
}

export function StateLegend() { return <p className="text-xs text-muted-foreground">○ 미확인 · ✓ 완료 · × 실패 · – 해당 없음</p>; }
