"use client";

import { useState, type ReactNode } from "react";
import { BookOpenCheck, CalendarDays, ChartNoAxesCombined, ChevronLeft, ChevronRight, ListTodo, MoreHorizontal, Pencil, X } from "lucide-react";
import { HeartPulse } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { addCalendarDays, isIsoDate } from "@/lib/personal-os/kst";
import type { Habit, HabitState, HabitRepeat, HabitSlot, Task, TaskInput, TaskRepeat } from "@/lib/personal-os/types";

export const SECTIONS = [
  { id: "today", label: "오늘", icon: CalendarDays },
  { id: "tasks", label: "할 일", icon: ListTodo },
  { id: "habits", label: "습관", icon: HeartPulse },
  { id: "reflection", label: "회고", icon: BookOpenCheck },
  { id: "insights", label: "인사이트", icon: ChartNoAxesCombined },
] as const;
export type SectionId = (typeof SECTIONS)[number]["id"];

export function SectionTabs({ active, onSelect, reflectionDraft = false }: { active: SectionId; onSelect: (section: SectionId) => void; reflectionDraft?: boolean }) {
  return <nav aria-label="실험 섹션" className="sticky top-0 z-20 -mx-4 grid grid-cols-5 gap-1 border-y border-white/10 bg-[#07101f]/95 px-2 py-2 shadow-sm backdrop-blur-lg sm:-mx-7 sm:px-5 lg:-mx-10 lg:px-8">
    {SECTIONS.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={active === id} aria-current={active === id ? "page" : undefined} onClick={() => onSelect(id)} className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-xs font-semibold transition-colors ${active === id ? "bg-primary/15 text-primary" : "text-slate-400 hover:bg-white/5 hover:text-slate-100"}`}><Icon aria-hidden="true" size={18} /><span>{label}</span>{id === "reflection" && reflectionDraft && <span aria-hidden="true" className="absolute right-2 top-1 size-2 rounded-full bg-destructive" />}{id === "reflection" && reflectionDraft && <span className="sr-only">, 저장 안 된 초안 있음</span>}</button>)}
  </nav>;
}

export function DateBar({ date, today, dayLabel, onChange, startDate = "2026-11-06", endDate = "2026-12-05" }: { date: string; today: string; dayLabel: string; onChange: (date: string) => void; startDate?: string; endDate?: string }) {
  return <div className="flex min-h-[52px] items-center justify-between gap-2 rounded-2xl border border-white/10 bg-card px-2 py-1 sm:px-3">
    <button type="button" aria-label="이전 날" disabled={date <= startDate} onClick={() => onChange(addCalendarDays(date, -1))} className="grid size-11 shrink-0 place-items-center rounded-xl text-slate-300 hover:bg-white/5 disabled:opacity-40"><ChevronLeft aria-hidden="true" /></button>
    <label className="relative flex min-h-11 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center text-center"><span className="font-semibold" aria-live="polite">{date === today ? "오늘" : "날짜 선택"} · {date}</span><span className="text-xs text-muted-foreground">{dayLabel} · KST</span><input aria-label="기록 날짜" type="date" value={date} min={startDate} max={endDate} onChange={(event) => { if (isIsoDate(event.target.value)) onChange(event.target.value); }} className="absolute inset-0 cursor-pointer opacity-0" /></label>
    {date !== today && <button type="button" onClick={() => onChange(today)} className="min-h-9 rounded-full border border-white/10 px-3 text-xs font-semibold">오늘</button>}
    <button type="button" aria-label="다음 날" disabled={date >= endDate} onClick={() => onChange(addCalendarDays(date, 1))} className="grid size-11 shrink-0 place-items-center rounded-xl text-slate-300 hover:bg-white/5 disabled:opacity-40"><ChevronRight aria-hidden="true" /></button>
  </div>;
}

const STATE_META: Record<HabitState, { text: string; short: string; symbol: string; description: string }> = {
  success: { text: "완료", short: "완료", symbol: "✓", description: "오늘 실천했어요" },
  failure: { text: "실패", short: "실패", symbol: "×", description: "원인을 선택해 기록해요" },
  not_applicable: { text: "해당 없음", short: "N/A", symbol: "–", description: "오늘은 해당하지 않아요" },
  unknown: { text: "미확인", short: "미확인", symbol: "○", description: "아직 선택하지 않았어요" },
};
const STATES: HabitState[] = ["success", "failure", "not_applicable", "unknown"];
export const FAILURE_CAUSES = ["피곤함", "일정 충돌", "잊어버림", "회피", "기타"];

export function HabitRow({ habit, date, value, saving, error, onOneTap, onOpen, onRetry, disabled }: {
  habit: Habit; date: string; value: { state: HabitState; causes: string[] }; saving: boolean; error?: string; disabled?: boolean;
  onOneTap: () => void; onOpen: () => void; onRetry: () => void;
}) {
  return <article className="border-b border-white/8 py-3 last:border-b-0" data-habit={habit.id} data-date={date}>
    <div className="flex min-h-12 items-center gap-3">
      <button type="button" disabled={disabled} aria-pressed={value.state === "success"} onClick={onOneTap} aria-label={`${habit.name}: ${STATE_META[value.state].text}. ${value.state === "success" ? "누르면 미확인으로" : "누르면 완료로"}`} className={`grid size-12 shrink-0 place-items-center rounded-full border-2 text-lg font-bold transition-[background-color,border-color,color,transform] duration-[var(--pos-motion-state)] active:scale-[.97] disabled:opacity-40 ${value.state === "success" ? "border-[var(--pos-state-success-fill)] bg-[var(--pos-state-success-fill)] text-[var(--pos-state-success-on)]" : value.state === "failure" ? "border-[var(--pos-state-failure-line)] bg-[var(--pos-state-failure-weak)] text-[var(--pos-state-failure-text)]" : value.state === "not_applicable" ? "border-[var(--pos-state-na-bg)] bg-[var(--pos-state-na-bg)] text-[var(--pos-state-na-text)]" : "border-dashed border-[var(--pos-state-unknown)] text-[var(--pos-state-unknown)]"}`}><span aria-hidden="true">{STATE_META[value.state].symbol}</span></button>
      <div className="min-w-0 flex-1"><p className="truncate text-base font-medium">{habit.name}</p><p className="mt-0.5 text-sm text-muted-foreground">{value.state === "unknown" ? "미확인 · 체크하면 완료" : STATE_META[value.state].text}{value.state === "failure" && value.causes.length ? ` · ${value.causes.join(", ")}` : ""}</p></div>
      <span className="min-w-12 text-right text-xs text-muted-foreground" role="status">{saving ? "반영 중" : error ? "실패" : ""}</span>
      <button type="button" disabled={disabled} aria-label={`${habit.name} 상태 선택`} onClick={onOpen} className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-white/5 disabled:opacity-40"><MoreHorizontal aria-hidden="true" /></button>
    </div>
    {error && <div className="ml-[60px] flex flex-wrap items-center gap-3 pb-2 text-sm text-rose-200"><span>{error}</span><button type="button" onClick={onRetry} className="min-h-11 underline underline-offset-4">다시 시도</button></div>}
  </article>;
}

export function HabitRecordCard({ habit, date, value, week, streak, saving, error, futureDisabled, onChooseDate, onState, onCause, onRetry, children }: {
  habit: Habit; date: string; value: { state: HabitState; causes: string[] }; week: Array<{ date: string; state: HabitState; disabled: boolean }>;
  streak: number; saving: boolean; error?: string; futureDisabled?: boolean; onChooseDate: (date: string) => void; onState: (state: HabitState) => void; onCause: (cause: string) => void; onRetry: () => void;
  children?: ReactNode;
}) {
  const when = habit.slot === "morning" ? "아침" : habit.slot === "evening" ? "저녁" : "종일";
  return <article className="rounded-2xl border border-white/10 bg-card p-4" data-habit-card={habit.id}>
    <header className="flex items-baseline gap-2"><h3 className="min-w-0 flex-1 truncate text-base font-semibold">{habit.name}</h3><span className="text-sm text-muted-foreground">{when} · 연속 {streak}일</span></header>
    <div role="group" aria-label={`${habit.name} 최근 7일 기록`} className="mt-3 grid grid-cols-7 gap-1">
      {week.map(({ date: day, state, disabled }) => <button key={day} type="button" disabled={disabled} aria-pressed={date === day} aria-label={`${habit.name}, ${day}, ${STATE_META[state].text}`} onClick={() => onChooseDate(day)} className="flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-white/10 px-0.5 text-xs aria-pressed:border-primary aria-pressed:bg-primary/10 disabled:opacity-40"><span>{new Intl.DateTimeFormat("ko-KR", { weekday: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`))} {Number(day.slice(-2))}</span><span aria-hidden="true" className={`grid size-5 place-items-center rounded-full text-[11px] ${state === "success" ? "bg-[var(--pos-state-success-fill)] text-[var(--pos-state-success-on)]" : state === "failure" ? "border-2 border-[var(--pos-state-failure-line)] bg-[var(--pos-state-failure-weak)] text-[var(--pos-state-failure-text)]" : state === "not_applicable" ? "bg-[var(--pos-state-na-bg)] text-[var(--pos-state-na-text)]" : "border border-dashed border-[var(--pos-state-unknown)] text-[var(--pos-state-unknown)]"}`}>{STATE_META[state].symbol}</span></button>)}
    </div>
    <div role="group" aria-label={`${habit.name} ${date} 상태`} className="mt-3 grid grid-cols-4 gap-1 rounded-xl bg-white/5 p-1">
      {STATES.map((state) => <button key={state} type="button" disabled={futureDisabled} aria-pressed={value.state === state} onClick={() => onState(state)} className="min-h-11 rounded-lg px-1 text-xs font-semibold aria-pressed:bg-card aria-pressed:text-primary disabled:opacity-40">{STATE_META[state].short}</button>)}
    </div>
    {value.state === "failure" && <div role="group" aria-label="실패 원인 (선택)" className="mt-3 flex flex-wrap gap-2">{FAILURE_CAUSES.map((cause) => <button key={cause} type="button" disabled={futureDisabled} aria-pressed={value.causes.includes(cause)} onClick={() => onCause(cause)} className="min-h-10 rounded-full border border-white/15 px-3 text-sm aria-pressed:border-[var(--pos-state-failure-line)] aria-pressed:bg-[var(--pos-state-failure-weak)] aria-pressed:text-[var(--pos-state-failure-text)] disabled:opacity-40">{cause}</button>)}</div>}
    <p className="mt-3 text-sm text-muted-foreground">{saving ? "저장 중…" : error ? <>{error} <button type="button" onClick={onRetry} className="min-h-11 underline">다시 시도</button></> : `${STATE_META[value.state].text}${value.state === "failure" && value.causes.length ? ` · ${value.causes.join(", ")}` : ""}`}</p>
    {children}
  </article>;
}

export function HabitEditor({ habit, projects, onSave, onDeactivate }: {
  habit?: Habit;
  projects: Array<{ id: string; title: string }>;
  onSave: (value: { id?: string; name: string; description: string; slot: HabitSlot; repeat: HabitRepeat; projectId: string | null }) => void;
  onDeactivate?: () => void;
}) {
  const [name, setName] = useState(habit?.name ?? "");
  const [description, setDescription] = useState(habit?.description ?? "");
  const [slot, setSlot] = useState<HabitSlot>(habit?.slot ?? "morning");
  const [repeat, setRepeat] = useState<HabitRepeat>(habit?.repeat ?? "daily");
  const [projectId, setProjectId] = useState(habit?.projectId ?? "");
  return <details className="mt-3 rounded-xl border border-white/10 px-3 py-2">
    <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{habit ? "습관 편집" : "습관 추가"}</summary>
    <form className="space-y-3 pb-2" onSubmit={(event) => { event.preventDefault(); if (name.trim()) onSave({ id: habit?.id, name: name.trim(), description, slot, repeat, projectId: projectId || null }); }}>
      <label className="block text-sm">이름<input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required className="mt-1 min-h-11 w-full rounded-lg border border-white/15 bg-background px-3 text-base" /></label>
      <label className="block text-sm">설명<input value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} className="mt-1 min-h-11 w-full rounded-lg border border-white/15 bg-background px-3 text-base" /></label>
      <div className="grid gap-2 sm:grid-cols-3"><label className="text-sm">시간대<select value={slot} onChange={(event) => setSlot(event.target.value as HabitSlot)} className="mt-1 min-h-11 w-full rounded-lg border border-white/15 bg-background px-2 text-base"><option value="morning">아침</option><option value="allday">종일</option><option value="evening">저녁</option></select></label>
        <label className="text-sm">주기<select value={repeat} onChange={(event) => setRepeat(event.target.value as HabitRepeat)} className="mt-1 min-h-11 w-full rounded-lg border border-white/15 bg-background px-2 text-base"><option value="daily">매일</option><option value="weekday">평일</option><option value="weekly">주간 목표</option></select></label>
        <label className="text-sm">연결 프로젝트<select value={projectId} onChange={(event) => setProjectId(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-white/15 bg-background px-2 text-base"><option value="">연결 안 함</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}</select></label></div>
      <div className="flex flex-wrap gap-2"><Button type="submit" className="min-h-11">{habit ? "변경 저장" : "습관 만들기"}</Button>{habit && onDeactivate && <Button type="button" variant="outline" className="min-h-11" onClick={onDeactivate}>비활성화</Button>}</div>
    </form>
  </details>;
}

export function TaskRow({ task, today, saving, error, onToggle, onEdit, onRetry }: { task: Task; today: string; saving: boolean; error?: string; onToggle: () => void; onEdit: () => void; onRetry: () => void }) {
  const overdue = task.status === "open" && task.dueDate !== null && task.dueDate < today;
  return <article className="border-b border-white/8 py-3 last:border-b-0" data-task={task.id}>
    <div className="flex min-h-12 items-center gap-3">
      <input type="checkbox" checked={task.status === "completed"} onChange={onToggle} aria-label={`${task.title} 완료`} className="size-6 shrink-0 accent-cyan-300" />
      <div className="min-w-0 flex-1"><p className={`break-words font-medium ${task.status === "completed" ? "text-slate-500 line-through" : ""}`}>{task.title}</p><p className="mt-1 text-xs text-muted-foreground">{task.dueDate ? `기한 ${task.dueDate}` : "기한 없음"} · {task.repeat === "daily" ? "매일 반복" : task.repeat === "weekday" ? "평일 반복" : "반복 없음"} · {task.source}{task.priority ? <span className="ml-2 font-semibold text-primary">최우선</span> : ""}{overdue ? <span className="ml-2 font-semibold text-rose-300">기한 초과 · 미완료</span> : ""}{task.status === "on_hold" ? <span className="ml-2">보류</span> : ""}</p></div>
      <span role="status" className="text-xs text-muted-foreground">{saving ? "반영 중" : error ? "실패" : ""}</span>
      <button type="button" aria-label={`${task.title} 편집`} onClick={onEdit} className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-white/5"><Pencil size={17} /></button>
    </div>
    {error && <div className="ml-9 flex flex-wrap items-center gap-3 pb-2 text-sm text-rose-200"><span>{error}</span><button type="button" onClick={onRetry} className="min-h-11 underline underline-offset-4">다시 시도</button></div>}
  </article>;
}

export type TaskDraft = TaskInput & { id?: string };
export function TaskSheet({ open, onOpenChange, initial, prefill, startDate, endDate, onSave, onDelete, busy, error: saveError, dirty = false, onDirtyChange }: { open: boolean; onOpenChange: (open: boolean) => void; initial?: Task; prefill?: Partial<TaskInput>; startDate: string; endDate: string; onSave: (draft: TaskDraft) => void; onDelete?: () => void; busy?: boolean; error?: string; dirty?: boolean; onDirtyChange?: (dirty: boolean) => void }) {
  const [title, setTitle] = useState(initial?.title ?? prefill?.title ?? "");
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? prefill?.dueDate ?? "");
  const [priority, setPriority] = useState(initial?.priority ?? prefill?.priority ?? false);
  const [status, setStatus] = useState<Task["status"]>(initial?.status ?? prefill?.status ?? "open");
  const [repeat, setRepeat] = useState<TaskRepeat>(initial?.repeat ?? prefill?.repeat ?? "none");
  const [error, setError] = useState("");
  const [discardOpen, setDiscardOpen] = useState(false);
  const days = Array.from({ length: 30 }, (_, index) => addCalendarDays(startDate, index));
  const submit = () => {
    if (!title.trim()) { setError("과제 이름을 입력해 주세요."); return; }
    if (dueDate && (!isIsoDate(dueDate) || dueDate < startDate || dueDate > endDate)) { setError("기한을 실험 기간 안에서 선택해 주세요."); return; }
    onSave({ id: initial?.id, title: title.trim(), dueDate: dueDate || null, priority, status, repeat, source: initial?.source ?? "30-day experiment" });
  };
  const changed = () => { setError(""); onDirtyChange?.(true); };
  return <><Sheet open={open} onOpenChange={(next) => { if (!next && dirty) setDiscardOpen(true); else onOpenChange(next); }}><SheetContent side="bottom" showCloseButton={false} className="max-h-[88dvh] overflow-y-auto rounded-t-3xl border-white/10 bg-card text-foreground">
    <SheetHeader className="text-left"><SheetTitle>{initial ? "할 일 편집" : "새 할 일"}</SheetTitle><SheetDescription>기한과 반복을 정해 실험 일정에 추가합니다.</SheetDescription><SheetClose asChild><button type="button" aria-label="닫기" className="absolute right-4 top-4 grid size-11 place-items-center rounded-xl text-muted-foreground hover:bg-white/5"><X aria-hidden="true" /></button></SheetClose></SheetHeader>
    <div className="mx-auto w-full max-w-xl space-y-4 px-4 pb-6">
      {initial?.source && initial.source !== "30-day experiment" && initial.source !== "Demo example" && <p className="rounded-xl bg-muted p-3 text-sm">원본: {initial.source} — 복사본 만들지 않음</p>}
      <label className="block text-base font-medium">제목<input autoFocus value={title} onChange={(event) => { setTitle(event.target.value); changed(); }} className="mt-2 min-h-12 w-full rounded-xl border border-white/15 bg-background px-3" maxLength={160} /></label>
      <label className="block text-base font-medium">기한<select value={dueDate} onChange={(event) => { setDueDate(event.target.value); changed(); }} className="mt-2 min-h-12 w-full rounded-xl border border-white/15 bg-background px-3"><option value="">기한 없음</option>{days.map((day, index) => <option key={day} value={day}>Day {index + 1} · {day}</option>)}</select></label>
      <fieldset><legend className="mb-2 text-base font-medium">상태</legend><div role="group" aria-label="할 일 상태" className="grid grid-cols-3 gap-2">{([["open", "진행 중"], ["on_hold", "보류"], ["completed", "완료"]] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={status === value} onClick={() => { setStatus(value); changed(); }} className="min-h-11 rounded-xl border border-white/15 px-2 text-sm aria-pressed:border-primary aria-pressed:bg-primary/10">{label}</button>)}</div></fieldset>
      <fieldset><legend className="mb-2 text-base font-medium">반복</legend><div role="group" aria-label="반복 규칙" className="grid grid-cols-3 gap-2">{([["none", "없음"], ["daily", "매일"], ["weekday", "평일"]] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={repeat === value} onClick={() => { setRepeat(value); changed(); }} className="min-h-11 rounded-xl border border-white/15 px-2 text-sm aria-pressed:border-primary aria-pressed:bg-primary/10">{label}</button>)}</div></fieldset>
      <label className="flex min-h-12 items-center gap-3 text-base"><input type="checkbox" checked={priority} onChange={(event) => { setPriority(event.target.checked); changed(); }} className="size-5 accent-cyan-300" />최우선 할 일로 지정</label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}{saveError && <p role="alert" className="text-sm text-destructive">{saveError} 입력은 유지했습니다. 다시 반영할 수 있습니다.</p>}
      <div className="flex flex-wrap gap-2"><Button type="button" disabled={busy} onClick={submit} className="min-h-12 flex-1">{busy ? "저장 중…" : "저장"}</Button>{initial && onDelete && <Button type="button" disabled={busy} variant="destructive" onClick={onDelete} className="min-h-12">삭제</Button>}</div>
    </div>
  </SheetContent></Sheet><AlertDialog open={discardOpen} onOpenChange={setDiscardOpen}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>변경 내용을 버릴까요?</AlertDialogTitle><AlertDialogDescription>아직 저장하지 않은 수정 내용은 반영되지 않습니다.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel className="min-h-11">계속 편집</AlertDialogCancel><AlertDialogAction onClick={() => { setDiscardOpen(false); onOpenChange(false); }} className="min-h-11">버리기</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></>;
}

export function HabitStateSheet({ habit, value, open, saving, onOpenChange, onSave }: { habit: Habit | null; value: { state: HabitState; causes: string[] }; open: boolean; saving?: boolean; onOpenChange: (open: boolean) => void; onSave: (state: HabitState, causes: string[]) => void }) {
  const [state, setState] = useState<HabitState>(value.state);
  const [causes, setCauses] = useState(value.causes);
  return <Sheet open={open} onOpenChange={onOpenChange}><SheetContent side="bottom" showCloseButton={false} className="max-h-[88dvh] overflow-y-auto rounded-t-3xl border-white/10 bg-card text-foreground">
    <SheetHeader className="text-left"><SheetTitle>{habit?.name ?? "습관 상태"}</SheetTitle><SheetDescription>완료, 실패, 해당 없음, 미확인 중 하나를 선택하세요.</SheetDescription><SheetClose asChild><button type="button" aria-label="닫기" className="absolute right-4 top-4 grid size-11 place-items-center rounded-xl text-muted-foreground hover:bg-white/5"><X aria-hidden="true" /></button></SheetClose></SheetHeader>
    <div className="mx-auto w-full max-w-xl space-y-4 px-4 pb-6">
      <div role="group" aria-label="습관 상태 선택" className="grid grid-cols-2 gap-2">{STATES.map((item) => <button key={item} type="button" aria-pressed={state === item} onClick={() => { setState(item); if (item !== "failure") { onSave(item, []); onOpenChange(false); } }} className="flex min-h-24 flex-col items-start justify-between rounded-2xl border border-white/15 p-3 text-left aria-pressed:border-primary aria-pressed:bg-primary/10"><span className="text-xl" aria-hidden="true">{STATE_META[item].symbol}</span><span><span className="block font-semibold">{STATE_META[item].text}</span><span className="mt-1 block text-xs text-muted-foreground">{STATE_META[item].description}</span></span></button>)}</div>
      {state === "failure" && <div className="space-y-3"><p className="text-sm text-muted-foreground">실패 원인 (선택)</p><div className="flex flex-wrap gap-2">{FAILURE_CAUSES.map((cause) => <button key={cause} type="button" aria-pressed={causes.includes(cause)} onClick={() => setCauses((current) => current.includes(cause) ? current.filter((item) => item !== cause) : [...current, cause])} className="min-h-11 rounded-full border border-white/15 px-3 aria-pressed:border-[var(--pos-state-failure-line)] aria-pressed:bg-[var(--pos-state-failure-weak)] aria-pressed:text-[var(--pos-state-failure-text)]">{cause}</button>)}</div><Button type="button" disabled={saving} onClick={() => { onSave("failure", causes); onOpenChange(false); }} className="min-h-12 w-full">{saving ? "기록 중…" : "실패로 기록"}</Button></div>}
    </div>
  </SheetContent></Sheet>;
}

export function DemoSettingsSheet({ open, onOpenChange, failNext, onToggleFail }: { open: boolean; onOpenChange: (open: boolean) => void; failNext: boolean; onToggleFail: (value: boolean) => void }) {
  return <Sheet open={open} onOpenChange={onOpenChange}><SheetContent side="bottom" showCloseButton={false} className="max-h-[88dvh] overflow-y-auto rounded-t-3xl border-white/10 bg-card text-foreground">
    <SheetHeader className="text-left"><SheetTitle>Demo 설정</SheetTitle><SheetDescription>서버 미연결 — 변경은 메모리에만 있고 새로고침하면 사라집니다. 회고 초안은 이 기기에 보관됩니다.</SheetDescription><SheetClose asChild><button type="button" aria-label="닫기" className="absolute right-4 top-4 grid size-11 place-items-center rounded-xl text-muted-foreground hover:bg-white/5"><X aria-hidden="true" /></button></SheetClose></SheetHeader>
    <label className="mx-4 flex min-h-14 items-center gap-3 rounded-xl border border-white/10 px-4"><span className="flex-1">다음 저장을 실패시키기</span><button type="button" role="switch" aria-label="다음 저장을 실패시키기" aria-checked={failNext} onClick={() => onToggleFail(!failNext)} className={`relative h-8 w-14 rounded-full transition-colors duration-[var(--pos-motion-state)] ${failNext ? "bg-primary" : "bg-muted"}`}><span className={`absolute top-1 size-6 rounded-full bg-white transition-transform duration-[var(--pos-motion-state)] ${failNext ? "translate-x-7" : "translate-x-1"}`} /></button></label>
    <p className="px-4 pb-6 text-sm text-muted-foreground">오류 표시와 재시도 흐름을 확인할 때만 사용하세요.</p>
  </SheetContent></Sheet>;
}

export function Toast({ message, undo, onUndo, onClose }: { message: string; undo?: boolean; onUndo?: () => void; onClose: () => void }) {
  if (!message) return null;
  return <div role="status" aria-live="polite" className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-lg items-center justify-between gap-3 rounded-2xl bg-slate-100 px-4 py-3 text-sm text-slate-900 shadow-xl sm:bottom-6"><span>{message}</span><div className="flex shrink-0 items-center gap-2">{undo && onUndo && <button type="button" onClick={onUndo} className="min-h-11 px-2 font-bold text-cyan-800">실행 취소</button>}<button type="button" onClick={onClose} aria-label="알림 닫기" className="grid size-11 place-items-center rounded-xl hover:bg-black/5"><X size={17} /></button></div></div>;
}

export function HabitWeek({ date, today, onChoose }: { date: string; today: string; onChoose: (date: string) => void }) {
  const days = Array.from({ length: 7 }, (_, index) => addCalendarDays(today, index - 6));
  return <div role="group" aria-label="최근 7일 날짜 선택" className="grid grid-cols-7 gap-1.5">{days.map((day) => <button key={day} type="button" aria-pressed={date === day} onClick={() => onChoose(day)} className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border border-white/10 px-1 text-sm aria-pressed:border-primary aria-pressed:bg-primary/10"><span className="text-xs text-muted-foreground">{new Intl.DateTimeFormat("ko-KR", { weekday: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`))}</span><span className="font-semibold">{Number(day.slice(-2))}</span></button>)}</div>;
}

export function StateLegend() { return <p className="text-xs text-muted-foreground">○ 미확인 · ✓ 완료 · × 실패 · – 해당 없음</p>; }
