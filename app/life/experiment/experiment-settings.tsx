"use client";
import { useEffect, useRef, useState } from "react";
import type { createHttpAdapter } from "@/lib/personal-os/http-adapter.mjs";
import type { Habit } from "./types";

type Adapter = ReturnType<typeof createHttpAdapter>;
type Rule = { id: string; title: string; active: boolean; frequency: string };
export default function ExperimentSettings({ adapter, habits, today, mode, onSaved }: { adapter: Adapter; habits: Habit[]; today: string; mode: "tasks" | "habits"; onSaved: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [rules, setRules] = useState<Rule[]>([]);
  const [selected, setSelected] = useState("");
  const pending = useRef<{ body: string; id: string } | null>(null);
  useEffect(() => { if (mode === "tasks") adapter.getRecurrences().then(setRules).catch(() => setError("반복 규칙을 불러오지 못했습니다.")); }, [adapter, mode]);
  async function submit(form: HTMLFormElement) {
    const data = Object.fromEntries(new FormData(form));
    const input = mode === "habits" ? { name: data.name, slot: data.slot, order: selected ? (habits.find(h => h.id === selected)?.order ?? habits.findIndex(h => h.id === selected)) : habits.length }
      : { title: data.title, frequency: data.frequency, interval: 1, startDate: today, ...(data.frequency === "weekly" ? { weekdays: [Number(data.weekday)] } : {}) };
    const body = JSON.stringify({ selected, input });
    if (pending.current?.body !== body) pending.current = { body, id: crypto.randomUUID() };
    setBusy(true); setError("");
    try {
      if (mode === "habits") {
        if (selected) await adapter.updateHabit(selected, input, pending.current.id); else await adapter.createHabit(input, pending.current.id);
      } else await adapter.createRecurrence(input, pending.current.id);
      pending.current = null; form.reset(); setSelected(""); onSaved();
      if (mode === "tasks") setRules(await adapter.getRecurrences());
    } catch { setError("저장하지 못했습니다. 입력은 유지됩니다. 연결을 확인한 뒤 다시 저장해 주세요."); }
    finally { setBusy(false); }
  }
  const field = "min-h-11 w-full rounded-xl border border-white/15 bg-[#07101f] px-3 text-sm";
  const habit = habits.find(h => h.id === selected);
  return <details className="rounded-2xl border border-white/10 bg-[#0b1729] p-4">
    <summary className="min-h-11 cursor-pointer font-semibold">{mode === "habits" ? "습관 추가·편집" : "반복 과제 관리"}</summary>
    <form key={`${mode}:${selected}`} className="mt-3 space-y-3" onSubmit={e => { e.preventDefault(); void submit(e.currentTarget); }}>
      {mode === "habits" ? <>
        <label className="block text-sm">편집할 습관<select aria-label="편집할 습관" className={field} value={selected} onChange={e => setSelected(e.target.value)}><option value="">새 습관</option>{habits.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
        <label className="block text-sm">습관 이름<input aria-label="습관 이름" className={field} name="name" defaultValue={habit?.name ?? ""} required maxLength={300} /></label>
        <label className="block text-sm">시간대<select aria-label="시간대" className={field} name="slot" defaultValue={habit?.slot ?? "allday"}><option value="morning">아침</option><option value="allday">하루 동안</option><option value="evening">저녁</option></select></label>
      </> : <>
        <label className="block text-sm">반복 과제 제목<input aria-label="반복 과제 제목" name="title" className={field} required maxLength={300} /></label>
        <label className="block text-sm">반복 주기<select aria-label="반복 주기" name="frequency" className={field}><option value="daily">매일</option><option value="weekly">매주</option></select></label>
        <label className="block text-sm">주간 반복 요일<select aria-label="주간 반복 요일" name="weekday" className={field} defaultValue="5">{["일", "월", "화", "수", "목", "금", "토"].map((d, i) => <option key={d} value={i}>{d}요일</option>)}</select></label>
        <p className="text-xs text-slate-400">오늘부터 적용합니다. 날짜별 완료·보류·삭제는 각각 독립적으로 유지됩니다.</p>
      </>}
      <button type="submit" disabled={busy} className="min-h-11 rounded-xl bg-cyan-400 px-4 text-sm font-bold text-[#07101f] disabled:opacity-50">{busy ? "저장 중…" : "설정 저장"}</button>
    </form>
    {error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}
    {mode === "tasks" && <ul className="mt-3 space-y-2">{rules.map(r => <li key={r.id} className="flex items-center justify-between gap-2 text-sm"><span>{r.title} · {r.frequency === "daily" ? "매일" : "매주"}</span><button className="min-h-11 rounded-lg border border-white/20 px-3" disabled={busy} onClick={async () => { setBusy(true); try { await adapter.updateRecurrence(r.id, { active: !r.active }, crypto.randomUUID()); setRules(await adapter.getRecurrences()); } catch { setError("반복 설정을 바꾸지 못했습니다."); } finally { setBusy(false); } }}>{r.active ? "반복 중지" : "반복 재개"}</button></li>)}</ul>}
  </details>;
}
