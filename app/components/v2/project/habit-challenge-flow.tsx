"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { notify } from "../notice";
import { ItemIcon } from "../personal-os/item-icon";
import { FOCUS } from "../personal-os/habit-ideas";
/** Up to 12 habits in a challenge (2026-11-25, user: "more than five is fine"); 12 is the server's limit per challenge. */
const HABIT_MAX = 12, HABIT_LEN = 30; // 30 characters: the 30 Days item rule
import { challengeHref, challengesApi, thirtyDaysApi, type ThirtyDayActive } from "../personal-os/thirty-days-data";
import { ProgressCells, daysPerCell } from "../home/thirty-days-home-card";
import { addDays } from "@/lib/personal-os/model.mjs";

/**
 * Habit challenge set-up (2026-11-25, user: "습관 챌린지 should open a page to design the challenge — 30, 60, 90 days, 6
 * months or a year — not jump to the current 30 Days"). Four short steps: a name → how long (with the progress cells
 * previewed: one cell a day for 30 days, one per 2 days for 60, …) → what to check every day → a summary to start.
 * Each challenge is its own project (2026-11-25, user: "starting anew reset my whole project — a new challenge must be a
 * separate project"): with the Projects v2 server (docs/contracts/projects-v2.md) it is created with
 * POST /api/life/30days/projects. Until that server is live only the original challenge exists: while it is in progress
 * a new one waits for it to end (it never takes it over); otherwise it starts it with the existing 30 Days APIs.
 */
type Step = "name" | "length" | "habits" | "start";
const STEPS: Step[] = ["name", "length", "habits", "start"];
const LENGTHS: Array<{ key: string; label: string; days?: number; months?: number }> = [
  { key: "30", label: "30일", days: 30 }, { key: "60", label: "60일", days: 60 }, { key: "90", label: "90일", days: 90 },
  { key: "6m", label: "6개월", months: 6 }, { key: "1y", label: "1년", months: 12 },
];
const NAME_IDEAS = ["아침 루틴", "건강한 몸", "꾸준한 공부", "나를 돌보는 시간"];
const kstToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
const endFor = (start: string, l: { days?: number; months?: number }) => {
  if (l.days) return addDays(start, l.days - 1) as string;
  const [y, m, d] = start.split("-").map(Number);
  return addDays(new Date(Date.UTC(y, m - 1 + (l.months ?? 0), d)).toISOString().slice(0, 10), -1) as string;
};
const span = (start: string, end: string) => Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000) + 1;
const cellText = (days: number) => { const per = daysPerCell(days); return per === 1 ? "한 칸이 하루예요" : Number.isInteger(per) ? `한 칸이 ${per}일이에요` : `한 칸이 약 ${Math.round(per * 10) / 10}일이에요`; };
const md = (iso: string) => `${Number(iso.slice(5, 7))}.${Number(iso.slice(8, 10))}`;

export default function HabitChallengeFlow({ onBack }: { onBack: () => void }) {
  const router = useRouter();
  const today = kstToday();
  const [step, setStep] = useState<Step>("name");
  const [name, setName] = useState("");
  const [length, setLength] = useState(LENGTHS[0]);
  const [focus, setFocus] = useState(FOCUS[0].key);
  const [habits, setHabits] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [current, setCurrent] = useState<ThirtyDayActive["experiment"] | null>(null);
  const [separate, setSeparate] = useState<boolean | null>(null); // true: several challenges can run (Projects v2)
  const [currentName, setCurrentName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Separate challenges when the server supports them; otherwise the one in progress, if any (404 = none yet).
  useEffect(() => {
    let alive = true;
    challengesApi.list().then(list => {
      if (!alive) return;
      setSeparate(list !== null);
      if (list === null) thirtyDaysApi.active().then(a => {
        if (!alive || a.experiment.endDate < today) return;
        setCurrent(a.experiment);
        fetch(`/api/projects/${encodeURIComponent(a.experiment.id)}`, { credentials: "same-origin", cache: "no-store" }).then(r => r.ok ? r.json() as Promise<{ item?: { title?: string } }> : null)
          .then(r => { if (alive && r?.item?.title) setCurrentName(r.item.title); }, () => undefined);
      }, () => undefined);
    }, () => { if (alive) setSeparate(false); });
    return () => { alive = false; };
  }, [today]);

  const index = STEPS.indexOf(step);
  // Without the Projects v2 server a new challenge cannot be its own project, and it must not take over the one in progress
  // (user, 2026-11-25), so while one runs the flow waits for it to end.
  const blocked = Boolean(current && !separate);
  const start = today;
  const end = endFor(start, length);
  const total = span(start, end);
  const group = FOCUS.find(f => f.key === focus) ?? FOCUS[0];
  const own = habits.filter(h => !FOCUS.some(f => f.habits.includes(h)));
  const toggle = (label: string) => setHabits(list => list.includes(label) ? list.filter(x => x !== label) : list.length >= HABIT_MAX ? list : [...list, label]);
  const addDraft = () => { const label = draft.replace(/\s+/g, " ").trim().slice(0, HABIT_LEN); if (!label) return; setHabits(list => list.includes(label) || list.length >= HABIT_MAX ? list : [...list, label]); setDraft(""); };
  const go = (next: Step) => { setError(""); setStep(next); };
  const back = () => index === 0 ? onBack() : go(STEPS[index - 1]);
  const nextOk = step === "name" ? Boolean(name.trim()) : step === "habits" ? habits.length > 0 : step === "start" ? !blocked && separate !== null : true;

  const begin = async () => {
    if (saving) return;
    setSaving(true); setError("");
    try {
      const title = name.replace(/\s+/g, " ").trim().slice(0, 60);
      if (separate) {
        const made = await challengesApi.create({ title, start, end, items: habits.map(label => ({ label })) });
        if (made) {
          window.dispatchEvent(new Event("yongju-private-refresh"));
          notify(`‘${title}’ ${length.label} 챌린지를 시작했어요`);
          router.push(challengeHref(made.challenge.id)); return;
        }
        setSeparate(false); // the server isn't ready after all: fall through to the original challenge
      }
      const projectId = await thirtyDaysApi.bootstrap();
      const base = `/api/projects/${encodeURIComponent(projectId)}`;
      const read = await fetch(base, { credentials: "same-origin", cache: "no-store" }).then(r => r.json()).catch(() => null) as { item?: { version?: string; title?: string } } | null;
      if (title && read?.item?.title !== title) {
        const saved = await fetch(base, { method: "PATCH", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ expectedVersion: read?.item?.version, title }) });
        if (!saved.ok) throw new Error("이름을 저장하지 못했어요. 다시 시도해 주세요.");
      }
      const view = await thirtyDaysApi.day(projectId).catch(() => null);
      if (!view || view.experiment.startDate !== start || view.experiment.endDate !== end) await thirtyDaysApi.updatePeriod(projectId, start, end);
      const existing = new Set(view?.items.map(i => i.label) ?? []);
      for (const label of habits) if (!existing.has(label)) await thirtyDaysApi.addItem(projectId, label);
      window.dispatchEvent(new Event("yongju-private-refresh"));
      notify(`‘${title}’ ${length.label} 챌린지를 시작했어요`);
      router.push(challengeHref(projectId));
    } catch (e) { setError(e instanceof Error ? e.message : "시작하지 못했어요. 다시 시도해 주세요."); setSaving(false); }
  };

  return <form className="v2-npf-form v2-hcf" onSubmit={event => { event.preventDefault(); if (!nextOk) return; if (step === "start") void begin(); else go(STEPS[index + 1]); }}>
    <div className="v2-npf-progress" aria-label={`4단계 중 ${index + 1}단계`}>{STEPS.map((s, i) => <i key={s} data-on={i <= index || undefined} />)}</div>
    {step === "name" && <>
      <h3 id="npf-title" className="v2-npf-title">어떤 습관에 도전할까요?</h3>
      {blocked && current && <p className="v2-status" role="status">지금은 챌린지를 하나씩 진행해요. ‘{currentName || "30 Days"}’이(가) {md(current.endDate)}에 끝나면 시작할 수 있어요.</p>}
      <label className="v2-label">챌린지 이름<input className="v2-control" autoFocus maxLength={60} value={name} placeholder="예: 아침 루틴" onChange={e => setName(e.target.value)} /></label>
      <div className="v2-30d-quick" role="group" aria-label="이름 추천">{NAME_IDEAS.map(idea => <button key={idea} type="button" className="v2-30d-chip" aria-pressed={name === idea} onClick={() => setName(idea)}>{idea}</button>)}</div>
    </>}
    {step === "length" && <>
      <h3 id="npf-title" className="v2-npf-title">얼마 동안 해볼까요?</h3>
      <div className="v2-30d-quick" role="radiogroup" aria-label="기간">{LENGTHS.map(l => <button key={l.key} type="button" role="radio" className="v2-30d-chip" aria-checked={length.key === l.key} onClick={() => setLength(l)}>{l.label}</button>)}</div>
      <div className="v2-hcf-preview">
        <p className="v2-hcf-dates v2-num"><span>{md(today)}</span><i aria-hidden="true" /><span>{md(endFor(today, length))}</span></p>
        <ProgressCells total={span(today, endFor(today, length))} day={1} grid />
        <p className="v2-hcf-unit">{cellText(span(today, endFor(today, length)))} · {span(today, endFor(today, length))}일</p>
      </div>
    </>}
    {step === "habits" && <>
      <h3 id="npf-title" className="v2-npf-title">매일 무엇을 체크할까요?</h3>
      <div className="v2-hcf-tabs" role="tablist" aria-label="분야">{FOCUS.map(f => <button key={f.key} type="button" role="tab" aria-selected={f.key === focus} onClick={() => setFocus(f.key)}>{f.label}{f.habits.some(h => habits.includes(h)) && <i aria-hidden="true" />}</button>)}</div>
      <div className="v2-hcf-habits" role="group" aria-label={`${group.label} 습관`}>
        {[...group.habits, ...own].map(label => <button key={label} type="button" className="v2-hcf-habit" aria-pressed={habits.includes(label)} disabled={!habits.includes(label) && habits.length >= HABIT_MAX} onClick={() => toggle(label)}>
          <span className="v2-hcf-ico"><ItemIcon label={label} size={16} /></span><span>{label}</span></button>)}
      </div>
      <div className="v2-hcf-add"><input className="v2-control" maxLength={HABIT_LEN} value={draft} placeholder="직접 쓰기" aria-label="습관 직접 쓰기" enterKeyHint="done" onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addDraft(); } }} />
        <button type="button" className="v2-btn" disabled={!draft.trim() || habits.length >= HABIT_MAX} onClick={addDraft}>추가</button></div>
      <p className="v2-hcf-count v2-num">{habits.length}/{HABIT_MAX}</p>
    </>}
    {step === "start" && <>
      <h3 id="npf-title" className="v2-npf-title">이렇게 시작할게요</h3>
      <div className="v2-hcf-preview">
        <p className="v2-hcf-name">{name.trim()}</p>
        <p className="v2-hcf-dates v2-num"><span>{md(start)}</span><i aria-hidden="true" /><span>{md(end)}</span></p>
        <ProgressCells total={total} day={span(start, today)} grid />
        <p className="v2-hcf-unit">{cellText(total)} · {total}일</p>
        <ul className="v2-hcf-list">{habits.map(h => <li key={h}><span className="v2-hcf-ico"><ItemIcon label={h} size={14} /></span>{h}</li>)}</ul>
      </div>
      {blocked && current && <p className="v2-status" role="status">지금은 챌린지를 하나씩 진행해요. ‘{currentName || "30 Days"}’이(가) {md(current.endDate)}에 끝나면 시작할 수 있어요.</p>}
    </>}
    {error && <p className="v2-status v2-status-error" role="alert">{error}</p>}
    <div className="v2-npf-foot"><button type="button" className="v2-btn" onClick={back} disabled={saving}>뒤로</button>
      <button type="submit" className="v2-btn v2-btn-primary" disabled={saving || !nextOk}>{step === "start" ? (saving ? "시작하는 중…" : "시작하기") : step === "habits" && !habits.length ? "습관을 골라 주세요" : "다음"}</button></div>
  </form>;
}
