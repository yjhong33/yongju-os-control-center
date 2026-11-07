"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, TriangleAlert } from "lucide-react";
import * as M from "@/lib/personal-os/model.mjs";
import { cx, Segmented } from "./ui";
import { HABIT_STATE_META, type Decision, type Habit, type HabitState, type Reflection, type Snapshot, type TextSaveStatus } from "./types";

const HABITS = M.HABITS as unknown as Habit[];

const cellClass: Record<HabitState, string> = {
  success: "bg-cyan-400 text-[#07101f]",
  failure: "bg-rose-400 text-[#1a0710]",
  not_applicable: "bg-slate-700 text-slate-100",
  unknown: "border-2 border-dashed border-slate-600 text-transparent",
};

export function HabitsWeekGrid({ habits = HABITS, logs, selected, today, minDate, onPick }: {
  habits?: Habit[];
  logs: Snapshot["habitLogs"];
  selected: string;
  today: string;
  minDate: string;
  onPick: (date: string, habitId: string) => void;
}) {
  // Up to 7 days ending near the selected date. Prep days (before Day 1) only appear when one is selected.
  const floor: string = selected < M.EXPERIMENT.start ? minDate : M.EXPERIMENT.start;
  let end: string = M.addDays(selected, 3) > today ? today : M.addDays(selected, 3);
  let start: string = M.addDays(end, -6);
  if (start < floor) {
    start = floor;
    end = M.addDays(start, 6) > today ? today : M.addDays(start, 6);
  }
  const days: string[] = [];
  for (let day = start; day <= end; day = M.addDays(day, 1)) days.push(day);

  // On narrow screens the table scrolls inside its box; keep the selected (usually today's) column in view.
  const scrollerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const scroller = scrollerRef.current;
    const column = scroller?.querySelector<HTMLElement>("th[data-selected]");
    if (!scroller || !column) return;
    const overflow = column.offsetLeft + column.offsetWidth - (scroller.scrollLeft + scroller.clientWidth);
    if (overflow > 0) scroller.scrollLeft += overflow + 4;
    else if (column.offsetLeft < scroller.scrollLeft + 64) scroller.scrollLeft = Math.max(0, column.offsetLeft - 64);
  }, [selected, start, end]);
  return (
    <section aria-labelledby="week-grid-heading" className="min-w-0 rounded-3xl border border-white/8 bg-[#0b1729] p-3 sm:p-5">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 id="week-grid-heading" className="text-[15px] font-bold">주간 기록</h2>
        <p className="text-xs text-slate-400">칸을 누르면 그 날짜로 이동해 고칩니다</p>
      </div>
      <div ref={scrollerRef} className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-center">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 bg-[#0b1729] text-left text-xs font-normal text-slate-500"><span className="sr-only">습관</span></th>
              {days.map((day) => (
                <th key={day} scope="col" data-selected={day === selected ? "" : undefined} className={cx("pb-1 text-[11px] leading-4", day === selected ? "font-extrabold text-cyan-300" : "font-medium text-slate-400")}>
                  {M.weekdayLabel(day)}<br />{Number(day.slice(8))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {habits.map((habit) => (
              <tr key={habit.id}>
                <th scope="row" className="sticky left-0 z-10 whitespace-nowrap bg-[#0b1729] pl-1 pr-2 text-left text-xs font-medium text-slate-300">{habit.short}</th>
                {days.map((day) => {
                  const state = M.getHabitState(logs, habit.id, day) as HabitState;
                  return (
                    <td key={day} className="p-0">
                      <button
                        type="button"
                        onClick={() => onPick(day, habit.id)}
                        aria-label={`${habit.name} ${M.formatKoreanDate(day)} ${HABIT_STATE_META[state].label} — 이 날짜로 이동`}
                        className="mx-auto grid h-11 w-11 place-items-center rounded-xl hover:bg-white/5"
                      >
                        <span className={cx("grid h-7 w-7 place-items-center rounded-full text-[13px] font-black", cellClass[state], day === selected && "ring-2 ring-cyan-300 ring-offset-2 ring-offset-[#0b1729]")}>
                          {state === "unknown" ? "" : HABIT_STATE_META[state].symbol}
                        </span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function statusText(status: TextSaveStatus, dirty: boolean, hasSaved: boolean) {
  if (status === "saving") return { text: "저장 중…", tone: "text-slate-400" };
  if (status === "error" && dirty) return { text: "저장 실패 · 이 기기에 초안 보관", tone: "text-rose-300" };
  if (dirty) return { text: "로컬 초안 · 서버 저장 안 됨", tone: "text-amber-300" };
  if (hasSaved) return { text: "저장됨 (Demo)", tone: "text-cyan-300" };
  return { text: "아직 작성하지 않음", tone: "text-slate-400" };
}

export function reflectionStatusText(status: TextSaveStatus, dirty: boolean, hasSaved: boolean) {
  return statusText(status, dirty, hasSaved);
}

function SaveFailure({ errorText, signInHref }: { errorText: string | null; signInHref: string | null }) {
  return (
    <span>
      서버 저장에 실패했습니다{errorText ? ` (${errorText})` : ""}. 작성한 글은 이 기기에 초안으로 남아 있습니다.
      {signInHref && <> <a href={signInHref} className="font-bold underline underline-offset-2">다시 로그인</a>하면 초안이 그대로 복구됩니다.</>}
    </span>
  );
}

export function ReflectionPanel({ date, draft, dirty, hasSaved, status, failedHabits, onEdit, onSave, onTomorrowTask, errorText = null, signInHref = null }: {
  date: string;
  draft: Reflection;
  dirty: boolean;
  hasSaved: boolean;
  status: TextSaveStatus;
  failedHabits: string[];
  onEdit: (patch: Partial<Reflection>) => void;
  onSave: () => void;
  onTomorrowTask: (title: string) => void;
  errorText?: string | null;
  signInHref?: string | null;
}) {
  const baseId = useId();
  const state = statusText(status, dirty, hasSaved);
  const filled = M.reflectionFilledCount(draft);
  const tomorrow = draft.answers[M.TOMORROW_QUESTION_INDEX].trim();
  return (
    <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); if (dirty && status !== "saving") onSave(); }}>
      <div className="flex items-center justify-between px-1 text-xs">
        <span className="text-slate-400">{M.formatKoreanDate(date)} · {filled}/6 작성</span>
        <span className={cx("font-bold", state.tone)} aria-live="polite">{state.text}</span>
      </div>
      {(M.REFLECTION_QUESTIONS as readonly string[]).map((question, index) => (
        <div key={question} className="space-y-1.5 rounded-2xl border border-white/7 bg-[#0b1729] p-3">
          <label htmlFor={`${baseId}-q${index}`} className="block text-sm font-semibold">{index + 1}. {question}</label>
          {index === M.FAILURE_QUESTION_INDEX && failedHabits.length > 0 && <p className="text-xs text-rose-300">이날 실패로 기록: {failedHabits.join(", ")}</p>}
          <textarea
            id={`${baseId}-q${index}`}
            value={draft.answers[index]}
            onChange={(event) => { const answers = [...draft.answers]; answers[index] = event.target.value; onEdit({ answers }); }}
            rows={2}
            placeholder="비워 둬도 됩니다"
            className="min-h-[52px] w-full resize-y rounded-xl border border-white/10 bg-[#07101f] px-3 py-2.5 text-sm leading-6 text-slate-100 placeholder:text-slate-500 focus-visible:border-cyan-300 focus-visible:outline-none"
          />
          {index === M.TOMORROW_QUESTION_INDEX && (
            <button type="button" disabled={!tomorrow} onClick={() => onTomorrowTask(tomorrow)} className="min-h-11 rounded-xl border border-cyan-300/40 px-3 text-[13px] font-bold text-cyan-300 hover:bg-cyan-300/10 disabled:cursor-not-allowed disabled:opacity-40">
              → 다음 날 과제로 추가
            </button>
          )}
        </div>
      ))}
      <div className="space-y-1.5 rounded-2xl border border-white/7 bg-[#0b1729] p-3">
        <label htmlFor={`${baseId}-free`} className="block text-sm font-semibold">자유 일기</label>
        <textarea id={`${baseId}-free`} value={draft.freeText} onChange={(event) => onEdit({ freeText: event.target.value })} rows={4} placeholder="원문은 그대로 보관되고, 해석은 별도 기록으로만 만들어집니다." className="min-h-[88px] w-full resize-y rounded-xl border border-white/10 bg-[#07101f] px-3 py-2.5 text-sm leading-6 text-slate-100 placeholder:text-slate-500 focus-visible:border-cyan-300 focus-visible:outline-none" />
      </div>
      {status === "error" && dirty && <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-400/10 px-3 py-2.5 text-[13px] text-rose-200"><TriangleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" /><SaveFailure errorText={errorText} signInHref={signInHref} /></p>}
      <button type="submit" disabled={!dirty || status === "saving"} className="min-h-12 w-full rounded-2xl bg-cyan-400 text-[15px] font-extrabold text-[#07101f] disabled:cursor-not-allowed disabled:opacity-45">
        {status === "saving" ? "저장 중…" : status === "error" && dirty ? "다시 저장" : dirty ? "회고 저장" : hasSaved ? "저장됨" : "작성 후 저장"}
      </button>
    </form>
  );
}

export function DecisionPanel({ draft, dirty, hasSaved, status, onEdit, onSave, errorText = null, signInHref = null }: {
  draft: Decision;
  dirty: boolean;
  hasSaved: boolean;
  status: TextSaveStatus;
  onEdit: (key: string, value: string) => void;
  onSave: () => void;
  errorText?: string | null;
  signInHref?: string | null;
}) {
  const baseId = useId();
  const state = statusText(status, dirty, hasSaved);
  const filled = (M.DECISION_FIELDS as ReadonlyArray<{ key: string }>).filter(({ key }) => draft[key]?.trim()).length;
  return (
    <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); if (dirty && status !== "saving") onSave(); }}>
      <div className="rounded-2xl border border-white/7 bg-[#0b1729] p-4">
        <p className="text-xs font-bold tracking-[.06em] text-cyan-300">DECISION JOURNAL</p>
        <h2 className="mt-1 text-base font-bold">삼성디스플레이 → Lam Research Field Process Engineer</h2>
        <p className="mt-1 text-xs text-slate-400">일일 감정 기록과 분리된 장기 기록 · {filled}/6 · <span className={cx("font-bold", state.tone)}>{state.text}</span></p>
      </div>
      {(M.DECISION_FIELDS as ReadonlyArray<{ key: string; label: string; placeholder: string }>).map((field) => (
        <div key={field.key} className="space-y-1.5">
          <label htmlFor={`${baseId}-${field.key}`} className="block px-1 text-sm font-semibold">{field.label}</label>
          <textarea id={`${baseId}-${field.key}`} value={draft[field.key] ?? ""} onChange={(event) => onEdit(field.key, event.target.value)} rows={3} placeholder={field.placeholder} className="min-h-[72px] w-full resize-y rounded-2xl border border-white/10 bg-[#0b1729] px-3 py-2.5 text-sm leading-6 text-slate-100 placeholder:text-slate-500 focus-visible:border-cyan-300 focus-visible:outline-none" />
        </div>
      ))}
      <p className="rounded-2xl border border-dashed border-slate-700 p-3 text-[13px] leading-5 text-slate-400">분석 · 해석: 아직 없음. 해석은 원문을 수정하지 않고, 근거 문장을 연결한 별도 기록으로만 추가됩니다.</p>
      {status === "error" && dirty && <p role="alert" className="rounded-xl border border-rose-400/40 bg-rose-400/10 px-3 py-2.5 text-[13px] text-rose-200"><SaveFailure errorText={errorText} signInHref={signInHref} /></p>}
      <button type="submit" disabled={!dirty || status === "saving"} className="min-h-12 w-full rounded-2xl bg-cyan-400 text-[15px] font-extrabold text-[#07101f] disabled:cursor-not-allowed disabled:opacity-45">
        {status === "saving" ? "저장 중…" : status === "error" && dirty ? "다시 저장" : dirty ? "결정 일지 저장" : hasSaved ? "저장됨" : "작성 후 저장"}
      </button>
    </form>
  );
}

type Insights = ReturnType<typeof M.computeInsights>;

export function InsightsPanel({ habits = HABITS, insights, range, onRange, today, onCreateAction }: {
  habits?: Habit[];
  insights: Insights;
  range: 7 | 30;
  onRange: (range: 7 | 30) => void;
  today: string;
  onCreateAction: (title: string) => Promise<boolean>;
}) {
  const [action, setAction] = useState("");
  const [actionState, setActionState] = useState<"idle" | "saving" | "error">("idle");
  const actionId = useId();
  const days = insights.days as string[];
  const best = insights.bestStreak as { length: number; habitId: string | null };
  const bestHabit = habits.find((habit) => habit.id === best.habitId);
  const percent = (value: number | null) => (value == null ? "준비 중" : `${Math.round(value * 100)}%`);
  return (
    <div className="space-y-3">
      <Segmented<"7" | "30"> label="기간" value={String(range) as "7" | "30"} onChange={(value) => onRange(value === "7" ? 7 : 30)} options={[{ value: "7", label: "최근 7일" }, { value: "30", label: "30일" }]} />
      <p className="px-1 text-xs text-slate-400">
        {days.length ? `${M.formatShortDate(days[0])}–${M.formatShortDate(days[days.length - 1])} · ${days.length}일` : "실험 시작 전 — 통계에 포함되는 날이 없습니다"}
        {range === 30 && days.length > 0 && days.length < 30 ? ` · 30일 중 ${days.length}일 경과` : ""} · Demo 데이터
      </p>
      {!insights.ready && (
        <div className="rounded-2xl border border-dashed border-slate-600 p-4">
          <p className="text-sm font-bold">패턴 분석 준비 중</p>
          <p className="mt-1 text-[13px] leading-5 text-slate-400">기록된 날 {insights.recordedDays}/{M.MIN_RECORDED_DAYS}일. {M.MIN_RECORDED_DAYS}일 이상 기록되면 습관별 패턴과 원인을 보여줍니다. 미확인은 실패로 계산하지 않습니다.</p>
        </div>
      )}
      <section aria-labelledby="habit-rate-heading" className="rounded-3xl border border-white/7 bg-[#0b1729] px-4 py-2">
        <div className="flex justify-between py-2 text-xs text-slate-400"><h2 id="habit-rate-heading" className="font-normal">습관 성공률 = 완료 ÷ (완료 + 실패)</h2><span>기록률</span></div>
        <ul>
          {(insights.habits as Array<ReturnType<typeof M.computeHabitStats>>).map((stat) => (
            <li key={stat.habitId} className="space-y-1.5 border-t border-white/5 py-2.5">
              <div className="flex items-baseline gap-2">
                <span className="flex-1 text-sm">{stat.name}</span>
                <span className="text-[15px] font-extrabold tabular-nums">{percent(stat.rate)}</span>
                <span className="w-12 text-right text-xs tabular-nums text-slate-400">{stat.recorded}/{stat.days}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[#162238]" aria-hidden><div className="h-1.5 rounded-full bg-cyan-400" style={{ width: stat.rate == null ? "0%" : `${Math.round(stat.rate * 100)}%` }} /></div>
              <p className="text-xs text-slate-400">완료 {stat.success} · 실패 {stat.failure} · 해당없음 {stat.not_applicable} · 미확인 {stat.unknown}{stat.rate == null ? ` — 완료+실패 ${M.MIN_RATE_SAMPLES}회부터 계산` : ""}</p>
            </li>
          ))}
        </ul>
      </section>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-white/7 bg-[#0b1729] p-4"><p className="text-xs text-slate-400">과제 완료</p><p className="text-2xl font-extrabold tabular-nums">{insights.tasks.total ? `${insights.tasks.completed} / ${insights.tasks.total}` : "–"}</p><p className="text-xs text-slate-400">기간 내 기한 과제 · 보류 제외</p></div>
        <div className="rounded-2xl border border-white/7 bg-[#0b1729] p-4"><p className="text-xs text-slate-400">최장 연속 완료</p><p className="text-2xl font-extrabold tabular-nums">{best.length ? `${best.length}일` : "–"}</p><p className="text-xs text-slate-400">{bestHabit ? bestHabit.short : "아직 없음"}</p></div>
      </div>
      <p className="rounded-2xl border border-white/10 p-4 text-sm text-slate-300">회고 {insights.reflections.recorded}/{insights.reflections.days}일 기록 · 과제 완료율 {insights.taskRate == null ? "준비 중" : `${Math.round(insights.taskRate * 100)}%`}</p>
      <section aria-labelledby="causes-heading" className="space-y-2 rounded-2xl border border-white/7 bg-[#0b1729] p-4">
        <h2 id="causes-heading" className="text-sm font-bold">반복되는 실패 원인</h2>
        {insights.causes.ready ? (
          <ul className="space-y-1">{(insights.causes.top as Array<{ cause: string; count: number; habits: string[] }>).map((entry) => <li key={entry.cause} className="flex justify-between text-[13px]"><span>{entry.cause}</span><span className="text-slate-400">{entry.count}회 · {entry.habits.join(", ")}</span></li>)}</ul>
        ) : (
          <p className="text-[13px] text-slate-400">{insights.causes.failures < M.MIN_FAILURES_FOR_CAUSES ? `실패 기록 ${insights.causes.failures}건 — ${M.MIN_FAILURES_FOR_CAUSES}건 이상부터 원인을 집계합니다.` : "실패에 원인 태그가 아직 없습니다."}</p>
        )}
      </section>
      <section aria-labelledby="avoid-heading" className="space-y-2 rounded-2xl border border-white/7 bg-[#0b1729] p-4">
        <h2 id="avoid-heading" className="text-sm font-bold">회피 행동 · 근거 원문</h2>
        {insights.avoidance.length ? (
          <ul className="space-y-2">{(insights.avoidance as Array<{ date: string; text: string }>).map((entry) => <li key={entry.date} className="border-l-2 border-slate-700 pl-3 text-[13px] leading-5"><span className="text-slate-400">{M.formatKoreanDate(entry.date)} · 회고 4번</span><br />&ldquo;{entry.text}&rdquo;</li>)}</ul>
        ) : (
          <p className="text-[13px] text-slate-400">저장된 회고의 &ldquo;무엇을 회피했는가?&rdquo; 답변이 있으면 원문 그대로 여기에 모입니다.</p>
        )}
      </section>
      <form
        className="space-y-2 rounded-2xl border border-dashed border-cyan-300/30 p-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const title = action.trim();
          if (!title || actionState === "saving") return;
          setActionState("saving");
          const ok = await onCreateAction(title);
          if (ok) { setAction(""); setActionState("idle"); } else setActionState("error");
        }}
      >
        <label htmlFor={actionId} className="block text-sm font-bold">주간 리뷰 → 다음 행동</label>
        <p className="text-xs text-slate-400">위 근거를 보고 바꿀 행동 하나를 {M.formatShortDate(M.addDays(today, 1))} 과제로 만듭니다.</p>
        <div className="flex gap-2">
          <input id={actionId} value={action} onChange={(event) => { setAction(event.target.value); if (actionState === "error") setActionState("idle"); }} placeholder="예: 퇴근 직후 10분 산책" className="min-h-11 min-w-0 flex-1 rounded-xl border border-white/12 bg-[#07101f] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:border-cyan-300 focus-visible:outline-none" />
          <button type="submit" disabled={!action.trim() || actionState === "saving"} className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-cyan-400 px-3 text-sm font-extrabold text-[#07101f] disabled:opacity-45">{actionState === "saving" ? "추가 중…" : <>과제로 <ArrowRight aria-hidden className="h-4 w-4" /></>}</button>
        </div>
        {actionState === "error" && <p role="alert" className="text-xs text-rose-300">과제를 추가하지 못했습니다. 입력은 그대로 있습니다 — 다시 시도해 주세요.</p>}
      </form>
    </div>
  );
}
