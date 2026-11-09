"use client";
import {radioKeys} from "./radio-keys";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Pause, Play, Repeat, TriangleAlert } from "lucide-react";
import * as M from "@/lib/personal-os/model.mjs";
import { DECISION_TITLE } from "@/lib/personal-os/experiment-content.mjs";
import { cx, shortDate } from "./parts";
import { PERSONAL_OS_TAB_LABEL } from "../project/project-tab-labels";
import { SLOT_LABEL, TASK_STATUS_LABEL, WEEKDAY_SHORT, describeRule, type Decision, type Habit, type HabitSlot, type PersonalOsAdapter, type RecurrenceRule, type Reflection, type TaskRepeat, type TaskStatus, type TextSaveStatus, type WeeklyReflection } from "./types";

/** One status line for an explicitly saved text: never says “Saved” before the server confirmed it. */
export function textStatus(status: TextSaveStatus, dirty: boolean, hasSaved: boolean): { text: string; tone: string } {
  if (status === "saving") return { text: "Saving…", tone: "muted" };
  if (status === "error" && dirty) return { text: "Not saved · draft kept on this device", tone: "danger" };
  if (dirty) return { text: "Draft · not saved yet", tone: "warn" };
  if (hasSaved) return { text: "Saved", tone: "ok" };
  return { text: "Not started", tone: "muted" };
}

function SaveFailure({ reason, signInHref }: { reason: string | null; signInHref: string | null }) {
  return <p role="alert" className="v2-alert v2-alert-danger v2-pos-alert"><TriangleAlert size={16} aria-hidden="true" />
    <span>Couldn’t save to the server{reason ? ` (${reason})` : ""}. What you wrote is kept on this device.
      {signInHref && <> <a href={signInHref}>Sign in again</a> and it will still be here.</>}</span></p>;
}

export function ReflectionPanel({ date, draft, dirty, hasSaved, status, errorReason, signInHref, missedHabits, onEdit, onSave, onTomorrowTask }: {
  date: string; draft: Reflection; dirty: boolean; hasSaved: boolean; status: TextSaveStatus; errorReason: string | null; signInHref: string | null;
  missedHabits: string[]; onEdit: (patch: Partial<Reflection>) => void; onSave: () => void; onTomorrowTask: (title: string) => void;
}) {
  const base = useId();
  const state = textStatus(status, dirty, hasSaved);
  const filled = M.reflectionFilledCount(draft) as number;
  const tomorrow = draft.answers[M.TOMORROW_QUESTION_INDEX].trim();
  return <form className="v2-pos-form" onSubmit={(e: FormEvent) => { e.preventDefault(); if (dirty && status !== "saving") onSave(); }}>
    <div className="v2-pos-form-head"><span className="v2-meta">{shortDate(date)} · {filled}/6 answered</span><b className="v2-pos-tone" data-tone={state.tone} aria-live="polite">{state.text}</b></div>
    {(M.REFLECTION_QUESTIONS as readonly string[]).map((question, index) => <div key={question} className="v2-panel v2-pos-q">
      <label htmlFor={`${base}-${index}`} className="v2-label" lang="ko">{index + 1}. {question}</label>
      {index === M.FAILURE_QUESTION_INDEX && missedHabits.length > 0 && <span className="v2-meta v2-pos-danger-text" lang="ko">Missed this day: {missedHabits.join(", ")}</span>}
      <textarea id={`${base}-${index}`} className="v2-control v2-pos-textarea" lang="ko" rows={2} placeholder="Optional" value={draft.answers[index]}
        onChange={e => { const answers = [...draft.answers]; answers[index] = e.target.value; onEdit({ answers }); }} />
      {index === M.TOMORROW_QUESTION_INDEX && <button type="button" className="v2-btn v2-btn-soft" disabled={!tomorrow} onClick={() => onTomorrowTask(tomorrow)}>Add as next day’s task</button>}
    </div>)}
    <div className="v2-panel v2-pos-q">
      <label htmlFor={`${base}-free`} className="v2-label">Free journal</label>
      <textarea id={`${base}-free`} className="v2-control v2-pos-textarea" lang="ko" rows={4} placeholder="Kept exactly as you write it." value={draft.freeText} onChange={e => onEdit({ freeText: e.target.value })} />
    </div>
    {status === "error" && dirty && <SaveFailure reason={errorReason} signInHref={signInHref} />}
    <button type="submit" className="v2-btn v2-btn-primary v2-pos-wide" disabled={!dirty || status === "saving"}>
      {status === "saving" ? "Saving…" : status === "error" && dirty ? "Save again" : dirty ? "Save reflection" : hasSaved ? "Saved" : "Write to save"}
    </button>
  </form>;
}

export function DecisionPanel({ draft, dirty, hasSaved, status, errorReason, signInHref, onEdit, onSave }: {
  draft: Decision; dirty: boolean; hasSaved: boolean; status: TextSaveStatus; errorReason: string | null; signInHref: string | null;
  onEdit: (key: string, value: string) => void; onSave: () => void;
}) {
  const base = useId();
  const state = textStatus(status, dirty, hasSaved);
  const fields = M.DECISION_FIELDS as ReadonlyArray<{ key: string; label: string; placeholder: string }>;
  const filled = fields.filter(f => draft[f.key]?.trim()).length;
  return <form className="v2-pos-form" onSubmit={(e: FormEvent) => { e.preventDefault(); if (dirty && status !== "saving") onSave(); }}>
    <div className="v2-panel v2-pos-decision-head">
      <span className="v2-section-label">Decision journal</span>
      <b lang="ko">{DECISION_TITLE}</b>
      <span className="v2-meta">Kept apart from daily feelings · {filled}/6 · <b className="v2-pos-tone" data-tone={state.tone}>{state.text}</b></span>
    </div>
    {fields.map(field => <div key={field.key} className="v2-pos-q-plain">
      <label htmlFor={`${base}-${field.key}`} className="v2-label" lang="ko">{field.label}</label>
      <textarea id={`${base}-${field.key}`} className="v2-control v2-pos-textarea" lang="ko" rows={3} placeholder={field.placeholder} value={draft[field.key] ?? ""} onChange={e => onEdit(field.key, e.target.value)} />
    </div>)}
    <p className="v2-meta v2-pos-dashed">Analysis: none yet. Any interpretation is stored as a separate record linked to your sentences; your source text is never edited.</p>
    {status === "error" && dirty && <SaveFailure reason={errorReason} signInHref={signInHref} />}
    <button type="submit" className="v2-btn v2-btn-primary v2-pos-wide" disabled={!dirty || status === "saving"}>
      {status === "saving" ? "Saving…" : status === "error" && dirty ? "Save again" : dirty ? "Save decision journal" : hasSaved ? "Saved" : "Write to save"}
    </button>
  </form>;
}

const emptyWeekly = (weekStart: string): WeeklyReflection => ({ weekStart, goal: "", achievements: "", failures: "", nextActions: "", freeText: "" });
const WEEKLY_FIELDS = [
  ["goal", "Weekly goal"], ["achievements", "Key achievements"], ["failures", "Failure causes"], ["nextActions", "Improvements for next week"], ["freeText", "Personal reflection"],
] as const;

export function WeeklyReflectionCard({ adapter, weekStart, summary }: { adapter: PersonalOsAdapter; weekStart: string; summary: string }) {
  const [value, setValue] = useState<WeeklyReflection>(() => emptyWeekly(weekStart));
  const [saved, setSaved] = useState<WeeklyReflection | null>(null);
  const [status, setStatus] = useState<TextSaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const pending = useRef<{ body: string; id: string } | null>(null);
  useEffect(() => {
    let active = true;
    adapter.getWeeklyReflection(weekStart).then(result => {
      if (!active) return;
      setSaved(result); setValue(result ?? emptyWeekly(weekStart));
    }).catch(() => { if (active) setError("Couldn’t load this week’s reflection."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [adapter, weekStart]);
  const dirty = JSON.stringify(value) !== JSON.stringify(saved ?? emptyWeekly(weekStart));
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!dirty || status === "saving") return;
    const body = { ...value }; const encoded = JSON.stringify(body);
    if (!pending.current || pending.current.body !== encoded) pending.current = { body: encoded, id: crypto.randomUUID() };
    setStatus("saving"); setError(null);
    adapter.saveWeeklyReflection(body, pending.current.id).then(result => {
      pending.current = null; setSaved(result); setValue(result); setStatus("saved");
    }).catch(() => { setStatus("error"); setError("Couldn’t save. Your text is still here; try again."); });
  }
  return <section className="v2-panel v2-pos-q" aria-labelledby="pos-weekly-review-title">
    <div className="v2-pos-form-head"><div><h2 id="pos-weekly-review-title" className="v2-h2">Weekly reflection</h2><p className="v2-meta">Week of {weekStart} · {summary}</p></div>
      <span className="v2-pos-tone" data-tone={status === "saved" && !dirty ? "ok" : status === "error" ? "danger" : "muted"} aria-live="polite">{loading ? "Loading" : status === "saving" ? "Saving" : status === "saved" && !dirty ? "Saved" : dirty ? "Editing" : saved ? "Saved reflection" : "Not started"}</span></div>
    <form className="v2-pos-form" onSubmit={save}>
      {WEEKLY_FIELDS.map(([key, label]) => <label key={key} className="v2-label">{label}<textarea className="v2-control v2-pos-textarea" lang="ko" rows={key === "freeText" ? 4 : 2} maxLength={12000} value={value[key]} disabled={loading} onChange={event => setValue(current => ({ ...current, [key]: event.target.value }))} /></label>)}
      {error && <p role="alert" className="v2-alert v2-alert-danger v2-pos-alert">{error}</p>}
      <button type="submit" className="v2-btn v2-btn-primary v2-pos-wide" disabled={loading || !dirty || status === "saving"}>{status === "saving" ? "Saving…" : status === "error" ? "Try again" : saved ? "Save weekly reflection" : "Save weekly reflection"}</button>
    </form>
  </section>;
}

type Insights = {
  days: string[]; recordedDays: number; ready: boolean;
  habits: Array<{ habitId: string; name: string; success: number; failure: number; not_applicable: number; unknown: number; rate: number | null; recorded: number; days: number }>;
  tasks: { completed: number; total: number }; bestStreak: { length: number; habitId: string | null };
  causes: { failures: number; ready: boolean; top: Array<{ cause: string; count: number }> }; avoidance: Array<{ date: string; text: string }>;
};

export function InsightsPanel({ habits, insights, range, onRange, onCreateAction }: { habits: Habit[]; insights: Insights; range: 7 | 30; onRange: (r: 7 | 30) => void; onCreateAction: (title: string) => Promise<boolean> }) {
  const [action, setAction] = useState("");
  const [actionState, setActionState] = useState<"idle" | "saving" | "error">("idle");
  const actionId = useId();
  const first = insights.days[0], last = insights.days[insights.days.length - 1];
  return <div className="v2-pos-stack">
    <div role="radiogroup" onKeyDown={radioKeys} aria-label="Range" className="v2-seg v2-pos-seg">
      {([7, 30] as const).map(r => <button key={r} type="button" role="radio" aria-checked={range === r} className="v2-seg-btn" onClick={() => onRange(r)}>Last {r} days</button>)}
    </div>
    <p className="v2-meta" style={{ margin: 0 }}>{first ? `${shortDate(first)} – ${shortDate(last)}` : "Before the experiment"} · {insights.recordedDays} of {insights.days.length} days have records</p>
    <dl className="v2-pos-metrics">
      <div className="v2-panel"><dt className="v2-meta">To-dos done</dt><dd className="v2-num">{insights.tasks.total ? `${Math.round((insights.tasks.completed / insights.tasks.total) * 100)}%` : "—"}</dd>
        <dd className="v2-meta">{insights.tasks.total ? `${insights.tasks.completed} of ${insights.tasks.total} due in range` : "No to-dos due in range"}</dd></div>
      <div className="v2-panel"><dt className="v2-meta">Best streak</dt><dd className="v2-num">{insights.bestStreak.length ? `${insights.bestStreak.length} day${insights.bestStreak.length === 1 ? "" : "s"}` : "—"}</dd>
        <dd className="v2-meta" lang="ko">{habits.find(h => h.id === insights.bestStreak.habitId)?.name ?? "No Done days yet"}</dd></div>
      <div className="v2-panel"><dt className="v2-meta">Days logged</dt><dd className="v2-num">{insights.days.length ? `${Math.round((insights.recordedDays / insights.days.length) * 100)}%` : "—"}</dd>
        <dd className="v2-meta">{insights.recordedDays} of {insights.days.length} days</dd></div>
    </dl>
    {!insights.ready && <section className="v2-panel v2-pos-dashed-panel">
      <b>Patterns appear after {M.MIN_RECORDED_DAYS} recorded days</b>
      <span className="v2-meta">{insights.recordedDays} so far. A habit’s rate stays hidden until it has {M.MIN_RATE_SAMPLES} Done or Missed days, so one bad day can’t look like a trend.</span>
      <span className="v2-pos-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, (insights.recordedDays / M.MIN_RECORDED_DAYS) * 100)}%` }} /></span>
    </section>}
    <section className="v2-panel" aria-labelledby="pos-rate-h">
      <div className="v2-pos-sec-head"><h2 id="pos-rate-h" className="v2-h2">Habit success</h2><span className="v2-meta">Done ÷ (Done + Missed)</span></div>
      <ul className="v2-pos-plain">{insights.habits.map(h => <li key={h.habitId} className="v2-row v2-pos-rate">
        <span className="v2-row-main">
          <span className="v2-pos-rate-top"><span lang="ko">{h.name}</span><b className="v2-num">{h.rate === null ? "Not enough data" : `${Math.round(h.rate * 100)}%`}</b></span>
          <span className="v2-pos-bar" aria-hidden="true"><span style={{ width: `${h.rate === null ? 0 : Math.round(h.rate * 100)}%` }} /></span>
          <span className="v2-meta">{h.success} done · {h.failure} missed · {h.not_applicable} N/A · logged {h.recorded}/{h.days} days</span>
        </span>
      </li>)}</ul>
    </section>
    <section className="v2-panel" aria-labelledby="pos-cause-h">
      <h2 id="pos-cause-h" className="v2-h2">Why habits were missed</h2>
      {insights.causes.ready
        ? <div className="v2-chips">{insights.causes.top.map(c => <span key={c.cause} className="v2-badge v2-badge-danger" lang="ko">{c.cause} · {c.count}</span>)}</div>
        : <p className="v2-meta" style={{ margin: 0 }}>Shown after {M.MIN_FAILURES_FOR_CAUSES} missed days with a reason ({insights.causes.failures} so far).</p>}
    </section>
    <section className="v2-panel" aria-labelledby="pos-avoid-h">
      <h2 id="pos-avoid-h" className="v2-h2">What you avoided — in your words</h2>
      {insights.avoidance.length
        ? <ul className="v2-pos-plain">{insights.avoidance.map(a => <li key={a.date} className="v2-row"><span className="v2-row-main"><span className="v2-body" lang="ko">“{a.text}”</span><span className="v2-meta">{shortDate(a.date)}</span></span></li>)}</ul>
        : <p className="v2-meta" style={{ margin: 0 }}>Nothing written for question 4 in this range.</p>}
    </section>
    <form className="v2-panel v2-pos-action" onSubmit={async e => {
      e.preventDefault(); const title = action.trim(); if (!title) return;
      setActionState("saving"); const ok = await onCreateAction(title);
      if (ok) { setAction(""); setActionState("idle"); } else setActionState("error");
    }}>
      <label htmlFor={actionId} className="v2-h2">Weekly review · next action</label>
      <div className="v2-pos-inline">
        <input id={actionId} className="v2-control" lang="ko" value={action} placeholder="e.g. a 10-minute walk after work" onChange={e => { setAction(e.target.value); if (actionState === "error") setActionState("idle"); }} />
        <button type="submit" className="v2-btn v2-btn-soft" disabled={!action.trim() || actionState === "saving"}>{actionState === "saving" ? "Adding…" : "Add to tasks"}</button>
      </div>
      {actionState === "error" && <p role="alert" className="v2-meta v2-pos-danger-text" style={{ margin: 0 }}>Couldn’t add it. What you typed is kept — try again.</p>}
    </form>
  </div>;
}

export type TaskDraft = { title: string; dueDate: string | null; status: TaskStatus; priority: boolean; source: string; repeat: TaskRepeat; weekdays: number[] };

const REPEAT_OPTIONS: Array<[TaskRepeat, string]> = [["never", "Never"], ["daily", "Daily"], ["weekly", "Weekly"]];

/**
 * New / edit task. A new task with Repeat ≠ Never is saved as a repeat rule (template) instead of a single task; the
 * server then creates that date's own task. An existing task created by a rule shows the rule and edits only that date.
 */
export function TaskSheetBody({ draft, mode, rule, dueOptions, projectOptions, saving, error, canDelete, onChange, onSave, onDelete }: {
  draft: TaskDraft; mode: "new" | "edit"; rule: RecurrenceRule | null; dueOptions: Array<{ value: string | null; label: string }>; projectOptions: string[];
  saving: boolean; error: string | null; canDelete: boolean;
  onChange: (patch: Partial<TaskDraft>) => void; onSave: () => void; onDelete: () => void;
}) {
  const id = useId();
  const repeating = mode === "new" && draft.repeat !== "never";
  const weeklyEmpty = repeating && draft.repeat === "weekly" && !draft.weekdays.length;
  const startOptions = dueOptions.filter(o => o.value !== null);
  return <form className="v2-pos-sheet-form" onSubmit={e => { e.preventDefault(); if (draft.title.trim() && !saving && !weeklyEmpty) onSave(); }}>
    <label htmlFor={`${id}-t`} className="v2-label">Title</label>
    <input id={`${id}-t`} className="v2-control" lang="ko" value={draft.title} autoFocus maxLength={300} onChange={e => onChange({ title: e.target.value })} />
    {mode === "new" && <>
      <span id={`${id}-r`} className="v2-label">Repeat</span>
      <div role="radiogroup" onKeyDown={radioKeys} aria-labelledby={`${id}-r`} className="v2-seg v2-pos-seg">
        {REPEAT_OPTIONS.map(([value, label]) => <button key={value} type="button" role="radio" aria-checked={draft.repeat === value} className="v2-seg-btn"
          onClick={() => onChange({ repeat: value, ...(value !== "never" && !draft.dueDate ? { dueDate: startOptions[0]?.value ?? null } : {}) })}>{label}</button>)}
      </div>
      {draft.repeat === "weekly" && <div role="group" aria-label="Repeat on" className="v2-chips v2-pos-weekdays">
        {WEEKDAY_SHORT.map((label, day) => <button key={label} type="button" className="v2-pos-chip" aria-pressed={draft.weekdays.includes(day)}
          onClick={() => onChange({ weekdays: draft.weekdays.includes(day) ? draft.weekdays.filter(d => d !== day) : [...draft.weekdays, day].sort() })}>{label}</button>)}
      </div>}
      {weeklyEmpty && <span className="v2-meta v2-pos-danger-text">Pick at least one day.</span>}
    </>}
    {rule && <p className="v2-pos-rule-note"><Repeat size={16} aria-hidden="true" /><span><b>{describeRule(rule)}</b>{rule.active ? "" : " · paused"}. Changes here apply to this date only; the rule is managed under Repeat rules in <span lang="ko">{PERSONAL_OS_TAB_LABEL.tasks}</span>.</span></p>}
    <span id={`${id}-d`} className="v2-label">{repeating ? "Starts" : "Due"}</span>
    <div role="radiogroup" onKeyDown={radioKeys} aria-labelledby={`${id}-d`} className="v2-chips">
      {(repeating ? startOptions : dueOptions).map(o => <button key={o.value ?? "none"} type="button" role="radio" aria-checked={draft.dueDate === o.value} className="v2-pos-chip" onClick={() => onChange({ dueDate: o.value })}>{o.label}</button>)}
    </div>
    {repeating
      ? <p className="v2-meta" style={{ margin: 0 }}>Each matching day gets its own task when you open that day. Earlier days aren’t filled in, and missed days stay as they are.</p>
      : <>
        <span id={`${id}-s`} className="v2-label">Status</span>
        <div role="radiogroup" onKeyDown={radioKeys} aria-labelledby={`${id}-s`} className="v2-seg v2-pos-seg">
          {(["open", "on_hold", "completed"] as TaskStatus[]).map(s => <button key={s} type="button" role="radio" aria-checked={draft.status === s} className="v2-seg-btn" onClick={() => onChange({ status: s })}>{TASK_STATUS_LABEL[s]}</button>)}
        </div>
        <label htmlFor={`${id}-p`} className="v2-label">Project</label>
        <select id={`${id}-p`} className="v2-control" lang="ko" value={draft.source} aria-describedby={`${id}-pn`} onChange={e => onChange({ source: e.target.value })}>
          {[...new Set([draft.source, ...projectOptions].filter(Boolean))].map(o => <option key={o} value={o}>{o}</option>)}
        </select>
        <span id={`${id}-pn`} className="v2-meta">Saved as a label on the task. It doesn’t link to that project yet.</span>
      </>}
    <button type="button" role="switch" aria-checked={draft.priority} className="v2-pos-switch-row" onClick={() => onChange({ priority: !draft.priority })}>
      <span>Top priority<span className="v2-meta v2-pos-block">{repeating ? "Every task this rule creates starts as top priority" : "Shown first in the day’s list and the Now card"}</span></span><span className="v2-pos-switch" aria-hidden="true" />
    </button>
    {error && <p role="alert" className="v2-alert v2-alert-danger v2-pos-alert"><TriangleAlert size={16} aria-hidden="true" /><span>{error} What you typed is kept.</span></p>}
    <div className="v2-pos-sheet-actions">
      {canDelete && <button type="button" className="v2-btn v2-btn-danger" onClick={onDelete} disabled={saving}>{rule ? "Delete this date" : "Delete"}</button>}
      <button type="submit" className="v2-btn v2-btn-primary v2-pos-grow" disabled={!draft.title.trim() || saving || weeklyEmpty}>{saving ? "Saving…" : error ? "Save again" : repeating ? "Save repeat rule" : "Save"}</button>
    </div>
  </form>;
}

/** Add or rename a habit. Renaming keeps the habit's ID, so every dated record stays attached. */
export function HabitSheetBody({ habits, editing, saving, error, onSave }: { habits: Habit[]; editing: Habit | null; saving: boolean; error: string | null; onSave: (name: string, slot: HabitSlot) => void }) {
  const [name, setName] = useState(editing?.name ?? "");
  const [slot, setSlot] = useState<HabitSlot>(editing?.slot ?? "allday");
  const id = useId();
  const duplicate = habits.some(h => h.id !== editing?.id && h.name.trim() === name.trim());
  const unchanged = Boolean(editing && editing.name === name.trim() && editing.slot === slot);
  return <form className="v2-pos-sheet-form" onSubmit={e => { e.preventDefault(); if (name.trim() && !duplicate && !unchanged && !saving) onSave(name.trim(), slot); }}>
    <label htmlFor={`${id}-n`} className="v2-label">Habit</label>
    <input id={`${id}-n`} className="v2-control" lang="ko" value={name} autoFocus maxLength={300} placeholder="e.g. Read 10 minutes before bed" onChange={e => setName(e.target.value)} aria-describedby={duplicate ? `${id}-dup` : undefined} />
    {duplicate && <span id={`${id}-dup`} className="v2-meta v2-pos-danger-text">You already track this habit.</span>}
    <span id={`${id}-s`} className="v2-label">When</span>
    <div role="radiogroup" onKeyDown={radioKeys} aria-labelledby={`${id}-s`} className="v2-seg v2-pos-seg">
      {(["morning", "allday", "evening"] as HabitSlot[]).map(s => <button key={s} type="button" role="radio" aria-checked={slot === s} className="v2-seg-btn" onClick={() => setSlot(s)}>{SLOT_LABEL[s]}</button>)}
    </div>
    <p className="v2-meta" style={{ margin: 0 }}>{editing ? "Your records for every date stay with this habit." : "It starts as Not logged on every day. Earlier days are not filled in."}</p>
    {error && <p role="alert" className="v2-alert v2-alert-danger v2-pos-alert"><TriangleAlert size={16} aria-hidden="true" /><span>{error} What you typed is kept.</span></p>}
    <div className="v2-pos-sheet-actions"><button type="submit" className={cx("v2-btn v2-btn-primary v2-pos-grow")} disabled={!name.trim() || duplicate || unchanged || saving}>
      {saving ? (editing ? "Saving…" : "Adding…") : error ? "Try again" : editing ? "Save habit" : "Add habit"}</button></div>
  </form>;
}

/** Repeat rules (templates). Pausing stops new dated tasks; tasks already created stay as they are. */
export function RecurrencePanel({ rules, loadFailed, busy, errors, onToggle, onReload, onAdd }: {
  rules: RecurrenceRule[] | null; loadFailed: boolean; busy: Record<string, boolean>; errors: Record<string, string>;
  onToggle: (rule: RecurrenceRule) => void; onReload: () => void; onAdd: () => void;
}) {
  return <section className="v2-pos-sec" aria-labelledby="pos-rules-h">
    <div className="v2-pos-sec-head"><h2 id="pos-rules-h" className="v2-h2">Repeat rules</h2>
      <span className="v2-meta v2-num">{rules ? `${rules.filter(r => r.active).length} active` : ""}</span></div>
    {loadFailed
      ? <div className="v2-panel v2-pos-dashed v2-pos-rule-empty"><span>Couldn’t load repeat rules.</span><button type="button" className="v2-btn" onClick={onReload}>Try again</button></div>
      : rules === null ? <p role="status" className="v2-meta" style={{ margin: 0 }}>Loading repeat rules…</p>
      : rules.length === 0 ? <div className="v2-panel v2-pos-dashed v2-pos-rule-empty"><span>No repeat rules yet.</span><button type="button" className="v2-btn" onClick={onAdd}><Repeat size={16} aria-hidden="true" />New repeating task</button></div>
      : <ul className="v2-panel v2-pos-list">{rules.map(rule => <li key={rule.id} className="v2-pos-rule" data-paused={!rule.active || undefined}>
        <div className="v2-pos-task-line">
          <Repeat size={18} aria-hidden="true" className="v2-pos-rule-icon" />
          <span className="v2-pos-task-main">
            <span className="v2-row-title" lang="ko">{rule.title}</span>
            <span className="v2-pos-meta"><span>{describeRule(rule)}</span><span>· from {shortDate(rule.startDate)}</span>{!rule.active && <b className="v2-pos-paused">Paused</b>}
              {busy[rule.id] && <span role="status">· Saving…</span>}</span>
          </span>
          <button type="button" className="v2-btn" disabled={busy[rule.id]} onClick={() => onToggle(rule)} aria-label={`${rule.active ? "Pause" : "Resume"} ${rule.title}`}>
            {rule.active ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}{rule.active ? "Pause" : "Resume"}</button>
        </div>
        {errors[rule.id] && <p role="alert" className="v2-meta v2-pos-danger-text" style={{ margin: "0 0 8px" }}>{errors[rule.id]}</p>}
      </li>)}</ul>}
    <p className="v2-meta" style={{ margin: 0 }}>Pausing stops new tasks. Tasks already on earlier dates keep their own status.</p>
  </section>;
}
