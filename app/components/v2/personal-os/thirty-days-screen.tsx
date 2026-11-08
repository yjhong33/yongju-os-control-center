"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Plus, RotateCcw, Trash2 } from "lucide-react";
import AppShell from "../app-shell";
import { addDays, isIsoDate } from "@/lib/personal-os/model.mjs";
import { mutationId, thirtyDaysApi, type ThirtyDayItem, type ThirtyDayView } from "./thirty-days-data";

type PageState = "loading" | "ready" | "missing" | "error";
type SaveState = "idle" | "pending" | "saving" | "saved" | "failed";
const dateLabel = (date: string) => { const d = new Date(`${date}T00:00:00Z`); return `${String(d.getUTCMonth() + 1).padStart(2, "0")}.${String(d.getUTCDate()).padStart(2, "0")}`; };
const monthLabel = (date: string) => new Intl.DateTimeFormat("ko-KR", { timeZone: "UTC", year: "numeric", month: "long" }).format(new Date(`${date}T00:00:00Z`));
const dateOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
const dayIndexMonday = (date: string) => (dateOf(date) + 6) % 7;
const draftKey = (projectId: string, date: string) => `curlio-30days:reflection:${projectId}:${date}`;

export default function ThirtyDaysScreen() {
  const [pageState, setPageState] = useState<PageState>("loading");
  const [view, setView] = useState<ThirtyDayView | null>(null);
  const [projectId, setProjectId] = useState("");
  const [date, setDate] = useState("");
  const [pageError, setPageError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [editValues, setEditValues] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ text: string; undo?: () => void } | null>(null);
  const [weeklyBusy, setWeeklyBusy] = useState(false);
  const [reflectionValue, setReflectionValue] = useState("");
  const [reflectionSave, setReflectionSave] = useState<SaveState>("idle");
  const [reflectionError, setReflectionError] = useState("");
  const reflectionRetry = useRef<{ value: string; id: string } | null>(null);
  const reflectionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canEditDate = Boolean(view && (view.date === view.calendar.find(day => day.isToday)?.date || view.date === addDays(view.calendar.find(day => day.isToday)?.date ?? view.date, -1)));
  const monthGroups = useMemo(() => {
    const groups = new Map<string, NonNullable<typeof view>["calendar"]>();
    for (const cell of view?.calendar ?? []) { const key = cell.date.slice(0, 7); groups.set(key, [...(groups.get(key) ?? []), cell]); }
    return [...groups.entries()];
  }, [view?.calendar]);

  const loadDay = useCallback(async (selected?: string) => {
    try {
      const active = await thirtyDaysApi.active();
      const bookmarked = new URL(window.location.href).searchParams.get("date");
      const requested = selected ?? bookmarked ?? undefined;
      const nextDate = requested && isIsoDate(requested) ? requested : active.date;
      const data = await thirtyDaysApi.day(active.experiment.id, nextDate);
      setProjectId(active.experiment.id); setDate(nextDate); setView(data);
      setEditValues(Object.fromEntries(data.items.map(item => [item.id, item.label])));
      let draft = data.reflection.body;
      try { const cached = localStorage.getItem(draftKey(active.experiment.id, nextDate)); if (cached !== null) draft = cached; } catch { /* local draft storage is optional */ }
      setReflectionValue(draft); setReflectionSave(draft === data.reflection.body ? "idle" : "pending"); setPageState("ready");
    } catch (error) {
      const status = (error as { status?: number }).status;
      if (status === 404) setPageState("missing");
      else { setPageError(error instanceof Error ? error.message : "불러오지 못했어요."); setPageState("error"); }
    }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => { void loadDay(); }, 0);
    return () => { window.clearTimeout(timer); if (noticeTimer.current) clearTimeout(noticeTimer.current); };
  }, [loadDay]);

  const start = async () => {
    if (busy) return;
    setBusy(true); setPageError("");
    try { const id = await thirtyDaysApi.bootstrap(); await loadDayFor(id); }
    catch (error) { setPageError(error instanceof Error ? error.message : "시작하지 못했어요."); }
    finally { setBusy(false); }
  };
  const loadDayFor = async (id: string, selected?: string) => {
    setPageState("loading");
    try {
      const data = await thirtyDaysApi.day(id, selected);
      setProjectId(id); setDate(data.date); setView(data); setEditValues(Object.fromEntries(data.items.map(item => [item.id, item.label])));
      let draft = data.reflection.body;
      try { const cached = localStorage.getItem(draftKey(id, data.date)); if (cached !== null) draft = cached; } catch { /* optional */ }
      setReflectionValue(draft); setReflectionSave(draft === data.reflection.body ? "idle" : "pending"); setPageState("ready");
    } catch (error) { setPageError(error instanceof Error ? error.message : "불러오지 못했어요."); setPageState("error"); }
  };
  const refreshDay = async (id: string, selected: string) => {
    try {
      const data = await thirtyDaysApi.day(id, selected);
      setDate(data.date); setView(data); setEditValues(Object.fromEntries(data.items.map(item => [item.id, item.label])));
      return data;
    } catch {
      showNotice("저장은 완료했지만 최신 상태를 다시 불러오지 못했어요. 새로고침해 주세요.");
      return null;
    }
  };

  const showNotice = (text: string, undo?: () => void) => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    setNotice({ text, undo });
    if (undo) noticeTimer.current = setTimeout(() => setNotice(null), 5000);
  };
  const changeDate = (next: string) => {
    if (!view || !isIsoDate(next)) return;
    const min = addDays(view.experiment.startDate, -3);
    const today = view.calendar.find(day => day.isToday)?.date ?? view.date;
    if (next < min || next > today) return;
    setDate(next);
    const url = new URL(window.location.href); if (next === today) url.searchParams.delete("date"); else url.searchParams.set("date", next);
    window.history.pushState(null, "", url); void loadDayFor(projectId, next);
  };
  const saveCheck = async (item: ThirtyDayItem) => {
    if (!view || !canEditDate || busy) return;
    const previous = item.done; const next = !previous; const selected = view.date; const id = mutationId();
    setBusy(true); setView(current => current ? { ...current, items: current.items.map(row => row.id === item.id ? { ...row, done: next } : row) } : current);
    try { await thirtyDaysApi.check(item.id, selected, next, id); const refreshed = await refreshDay(projectId, selected); if (refreshed) showNotice(next ? "체크했어요." : "체크를 해제했어요."); }
    catch (error) { setView(current => current ? { ...current, items: current.items.map(row => row.id === item.id ? { ...row, done: previous } : row) } : current); showNotice(`저장하지 못했어요. ${error instanceof Error ? error.message : "다시 시도해 주세요."}`); }
    finally { setBusy(false); }
  };
  const addItem = async (event: FormEvent) => {
    event.preventDefault(); const label = newLabel.trim(); if (!label || !view || busy) return;
    if ([...label].length > 30) { showNotice("이름은 30자까지 입력할 수 있어요."); return; }
    setBusy(true);
    try { await thirtyDaysApi.addItem(projectId, label); setNewLabel(""); const refreshed = await refreshDay(projectId, view.date); if (refreshed) showNotice("항목을 추가했어요."); }
    catch (error) { showNotice(error instanceof Error ? error.message : "저장하지 못했어요."); }
    finally { setBusy(false); }
  };
  const saveLabel = async (item: ThirtyDayItem) => {
    const label = (editValues[item.id] ?? item.label).trim();
    if (label === item.label) return;
    if (!label || [...label].length > 30) { setEditValues(values => ({ ...values, [item.id]: item.label })); showNotice("이름은 1–30자여야 합니다."); return; }
    setBusy(true);
    try { await thirtyDaysApi.updateItem(item.id, { label }); const refreshed = view ? await refreshDay(projectId, view.date) : null; if (refreshed) showNotice("항목 이름을 저장했어요."); }
    catch (error) { setEditValues(values => ({ ...values, [item.id]: item.label })); showNotice(error instanceof Error ? error.message : "저장하지 못했어요."); }
    finally { setBusy(false); }
  };
  const archive = async (item: ThirtyDayItem) => {
    setBusy(true);
    try {
      await thirtyDaysApi.archiveItem(item.id); if (view) await refreshDay(projectId, view.date);
      showNotice(`“${item.label}” 삭제됨`, () => { void (async () => { setBusy(true); try { await thirtyDaysApi.restoreItem(item.id); await refreshDay(projectId, date); setNotice(null); } catch (error) { showNotice(error instanceof Error ? error.message : "실행 취소하지 못했어요."); } finally { setBusy(false); } })(); });
    } catch (error) { showNotice(error instanceof Error ? error.message : "삭제하지 못했어요."); }
    finally { setBusy(false); }
  };
  const saveWeekly = async () => {
    if (!view || weeklyBusy) return;
    setWeeklyBusy(true); const next = view.weekly.kept !== true;
    setView(current => current ? { ...current, weekly: { ...current.weekly, kept: next } } : current);
    try { const saved = await thirtyDaysApi.weekly(projectId, view.weekly.weekStart, next); setView(current => current ? { ...current, weekly: saved } : current); }
    catch (error) { setView(current => current ? { ...current, weekly: { ...current.weekly, kept: view.weekly.kept } } : current); showNotice(error instanceof Error ? error.message : "저장하지 못했어요."); }
    finally { setWeeklyBusy(false); }
  };

  const persistReflection = useCallback(async (value: string, existingId?: string) => {
    if (!view || !canEditDate) return;
    if (reflectionTimer.current) { clearTimeout(reflectionTimer.current); reflectionTimer.current = null; }
    const selected = view.date; const id = existingId ?? mutationId();
    reflectionRetry.current = { value, id }; setReflectionSave("saving"); setReflectionError("");
    try {
      const saved = await thirtyDaysApi.reflection(projectId, selected, value, id);
      setView(current => current?.date === selected ? { ...current, reflection: saved } : current);
      try { if (value) localStorage.setItem(draftKey(projectId, selected), value); else localStorage.removeItem(draftKey(projectId, selected)); } catch { /* optional */ }
      reflectionRetry.current = null; setReflectionSave("saved");
    } catch (error) {
      try { localStorage.setItem(draftKey(projectId, selected), value); } catch { /* keep draft in memory */ }
      setReflectionSave("failed"); setReflectionError(error instanceof Error ? error.message : "저장하지 못했어요.");
    }
  }, [view, canEditDate, projectId]);
  useEffect(() => {
    if (!view || !canEditDate || reflectionValue === view.reflection.body) return;
    reflectionTimer.current = setTimeout(() => { reflectionTimer.current = null; void persistReflection(reflectionValue); }, 800);
    return () => { if (reflectionTimer.current) { clearTimeout(reflectionTimer.current); reflectionTimer.current = null; } };
  }, [reflectionValue, view, canEditDate, persistReflection]);

  if (pageState === "loading") return <AppShell active="projects" maxWidth={920} newTask={false}><p className="v2-meta" role="status">30 Days Project 불러오는 중…</p></AppShell>;
  if (pageState === "missing") return <AppShell active="projects" maxWidth={920} newTask={false}><Link href="/" className="v2-back"><ArrowLeft size={16} aria-hidden="true" /> 홈</Link><section className="v2-panel v2-30d-panel"><h1 className="v2-h1">30 Days Project</h1><p className="v2-body">첫 30일 실험 기록을 시작할 수 있어요.</p><button type="button" className="v2-btn v2-btn-primary" disabled={busy} onClick={() => void start()}>{busy ? "준비 중…" : "30 Days Project 시작하기"}</button>{pageError && <p className="v2-meta" role="alert">{pageError}</p>}</section></AppShell>;
  if (pageState === "error" || !view) return <AppShell active="projects" maxWidth={920} newTask={false}><section className="v2-panel v2-30d-panel"><h1 className="v2-h1">30 Days Project</h1><p className="v2-meta" role="alert">불러오지 못했어요 · {pageError}</p><button type="button" className="v2-btn" onClick={() => { setPageState("loading"); setPageError(""); void loadDay(date || undefined); }}>다시 시도</button></section></AppShell>;

  const today = view.calendar.find(day => day.isToday)?.date ?? view.date;
  const done = view.items.filter(item => item.done).length;
  const readOnly = !canEditDate;
  return <AppShell active="projects" maxWidth={920} newTask={false}>
    <div className="v2-30d-stack">
      <Link href="/" className="v2-back"><ArrowLeft size={16} aria-hidden="true" /> 홈</Link>
      <header className="v2-30d-header"><div><span className="v2-meta">{view.experiment.title}</span><h1 className="v2-h1">30 Days Project</h1><p className="v2-meta">Day {view.experiment.dayNumber} · {dateLabel(view.experiment.startDate)} – {dateLabel(view.experiment.endDate)}</p></div><div className="v2-30d-date-nav"><button type="button" className="v2-icon-btn" aria-label="전날" disabled={view.date <= addDays(view.experiment.startDate, -3)} onClick={() => changeDate(addDays(view.date, -1))}><ChevronLeft size={18} aria-hidden="true" /></button><label className="v2-30d-date-label"><span>{view.date === today ? "오늘" : dateLabel(view.date)}</span><input aria-label="기록 날짜 선택" type="date" min={addDays(view.experiment.startDate, -3)} max={today} value={view.date} onChange={event => changeDate(event.target.value)} /></label><button type="button" className="v2-icon-btn" aria-label="다음 날" disabled={view.date >= today} onClick={() => changeDate(addDays(view.date, 1))}><ChevronRight size={18} aria-hidden="true" /></button></div></header>
      <div className="v2-30d-tabs" role="tablist" aria-label="30 Days Project 화면"><button type="button" role="tab" aria-selected="true">기록</button><button type="button" role="tab" aria-selected="false" disabled title="7일 이상 데이터가 쌓인 뒤 제공됩니다">인사이트</button></div>

      {readOnly && <p className="v2-30d-readonly" role="status">지난 기록은 읽기 전용입니다. 체크와 회고는 오늘과 어제까지 수정할 수 있어요.</p>}
      <section className="v2-panel v2-30d-panel" aria-labelledby="todo-title">
        <div className="v2-30d-section-head"><div><h2 id="todo-title" className="v2-h2">To Do</h2><p className="v2-meta">{done} / {view.items.length} 완료</p></div><button type="button" className="v2-btn" aria-pressed={editMode} onClick={() => setEditMode(value => !value)}>{editMode ? "완료" : "편집"}</button></div>
        {!view.items.length ? <p className="v2-meta">등록된 항목이 없어요. 첫 항목을 추가해 주세요.</p> : <ul className="v2-30d-items">{view.items.map(item => <li key={item.id} className="v2-30d-item">
          {editMode ? <><input aria-label={`${item.label} 이름`} className="v2-control" maxLength={30} value={editValues[item.id] ?? item.label} onChange={event => setEditValues(values => ({ ...values, [item.id]: event.target.value }))} onBlur={() => void saveLabel(item)} onKeyDown={event => { if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.blur(); } }} /><button type="button" className="v2-icon-btn" aria-label={`${item.label} 삭제`} disabled={busy || view.items.length <= 1} onClick={() => void archive(item)}><Trash2 size={17} aria-hidden="true" /></button></>
            : <><button type="button" className="v2-30d-check" aria-pressed={item.done} aria-label={`${item.label} ${item.done ? "완료됨, 체크 해제" : "미완료, 완료로 표시"}`} disabled={readOnly || busy} onClick={() => void saveCheck(item)}><span aria-hidden="true">{item.done ? <Check size={19} strokeWidth={3} /> : ""}</span></button><span className="v2-30d-item-label">{item.label}</span></>}
        </li>)}</ul>}
        {!editMode && <p className="v2-meta v2-30d-note">체크하지 않은 항목은 하루가 끝나면 미완료로 계산돼요.</p>}
        {editMode && <form className="v2-30d-add" onSubmit={addItem}><label className="v2-sr-only" htmlFor="thirty-day-new-item">새 To Do 항목</label><input id="thirty-day-new-item" className="v2-control" value={newLabel} maxLength={30} onChange={event => setNewLabel(event.target.value)} onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => { if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault(); }} placeholder="새 항목" /><button type="submit" className="v2-btn v2-btn-primary" disabled={busy || !newLabel.trim() || view.items.length >= 12}><Plus size={16} aria-hidden="true" />추가</button></form>}
      </section>

      <section className="v2-30d-summary" aria-label="실험 요약"><div className="v2-panel v2-30d-metric"><span className="v2-meta">누적 달성률</span><strong className="v2-num">{view.summary.cumulativeRate}%</strong></div><div className="v2-panel v2-30d-metric"><span className="v2-meta">연속 기록</span><strong className="v2-num">{view.summary.longestStreak}일</strong></div><button type="button" className="v2-panel v2-30d-metric v2-30d-keep" aria-pressed={view.weekly.kept === true} disabled={weeklyBusy || view.weekly.weekStart > today} onClick={() => void saveWeekly()}><span className="v2-meta">정리된 상태 유지</span><strong>{weeklyBusy ? "저장 중…" : view.weekly.kept === null ? "점검 전" : view.weekly.kept ? "✓ 유지 중" : "점검 완료 · 보류"}</strong></button></section>

      <section className="v2-panel v2-30d-panel"><div className="v2-30d-section-head"><h2 className="v2-h2">30일 달력</h2><span className="v2-meta">선택한 날로 이동</span></div><div className="v2-30d-calendar">{monthGroups.map(([month, cells]) => <div className="v2-30d-month" key={month}><h3 className="v2-section-label">{monthLabel(`${month}-01`)}</h3><div className="v2-30d-calendar-grid" aria-label={`${monthLabel(`${month}-01`)} 달력`}>{cells.length > 0 && Array.from({ length: dayIndexMonday(cells[0].date) }, (_, index) => <span key={`pad-${index}`} aria-hidden="true" />)}{cells.map(cell => <button key={cell.date} type="button" className="v2-30d-calendar-day" data-rate={cell.rate === null ? "none" : cell.rate >= 80 ? "high" : cell.rate >= 60 ? "medium" : "low"} data-today={cell.isToday || undefined} data-selected={cell.date === view.date || undefined} disabled={cell.isFuture} aria-label={`${cell.date}, ${cell.isFuture ? "예정" : cell.rate === null ? "대상 없음" : `달성률 ${cell.rate}%`}${cell.isToday ? ", 오늘" : ""}`} onClick={() => changeDate(cell.date)}>{Number(cell.date.slice(-2))}</button>)}</div></div>)}</div></section>

      <section className="v2-panel v2-30d-panel"><div className="v2-30d-section-head"><h2 className="v2-h2">최근 기록</h2><span className="v2-meta">완료 · 미완료 · 진행 중 · 대상 아님</span></div><div className="v2-30d-history-scroll"><table className="v2-30d-history"><thead><tr><th scope="col">항목</th>{[...Array(4)].map((_, index) => <th scope="col" key={index}>{dateLabel(addDays(view.date, index - 3))}</th>)}</tr></thead><tbody>{view.history.map(row => <tr key={row.itemId}><th scope="row">{row.label}</th>{row.days.map((status, index) => <td key={`${row.itemId}-${index}`}><span className="v2-30d-history-mark" data-state={status} aria-label={`${dateLabel(addDays(view.date, index - 3))} ${status === "done" ? "완료" : status === "missed" ? "미완료" : status === "pending" ? "진행 중" : "대상 아님"}`}>{status === "done" ? "■" : status === "missed" ? "✕" : status === "pending" ? "□" : "·"}</span></td>)}</tr>)}</tbody></table></div></section>

      <section className="v2-panel v2-30d-panel" aria-labelledby="reflection-title"><div className="v2-30d-section-head"><div><h2 id="reflection-title" className="v2-h2">Daily Reflection</h2><p className="v2-meta">{dateLabel(view.date)}</p></div><span className="v2-meta" aria-live="polite">{reflectionSave === "saving" ? "저장 중…" : reflectionSave === "pending" ? "저장 대기 중" : reflectionSave === "saved" && view.reflection.updatedAt ? `저장됨 ${new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit" }).format(new Date(view.reflection.updatedAt))}` : reflectionSave === "failed" ? "저장 실패" : view.reflection.updatedAt ? "저장됨" : "작성 전"}</span></div><div className="v2-30d-prompts"><p>오늘 가장 잘한 선택은?</p><p>못 지킨 항목은 어떤 상황에서 무너졌나?</p><p>내일 하나만 바꾼다면?</p></div><label htmlFor="thirty-day-reflection" className="v2-label">오늘의 코멘트</label><textarea id="thirty-day-reflection" className="v2-control v2-30d-reflection" maxLength={5000} value={reflectionValue} disabled={readOnly} onChange={event => { setReflectionValue(event.target.value); setReflectionSave("pending"); try { localStorage.setItem(draftKey(projectId, view.date), event.target.value); } catch { /* preserve in memory */ } }} placeholder="오늘의 생각을 기록해 보세요." />{reflectionError && <p className="v2-meta v2-danger-text" role="alert">{reflectionError}</p>}<div className="v2-30d-reflection-actions"><button type="button" className="v2-btn v2-btn-primary" disabled={readOnly || reflectionSave === "saving" || reflectionValue === view.reflection.body} onClick={() => void persistReflection(reflectionValue, reflectionRetry.current?.value === reflectionValue ? reflectionRetry.current.id : undefined)}>저장</button>{reflectionSave === "failed" && <button type="button" className="v2-btn" onClick={() => void persistReflection(reflectionValue, reflectionRetry.current?.id)}>다시 시도</button>}<span className="v2-meta">{reflectionValue.length} / 5,000</span></div></section>

      {notice && <div className="v2-30d-snackbar" role="status">{notice.text}{notice.undo && <button type="button" className="v2-link-btn" onClick={notice.undo}><RotateCcw size={14} aria-hidden="true" /> 실행 취소</button>}</div>}
      {pageError && <p className="v2-meta" role="alert">{pageError}</p>}
    </div>
  </AppShell>;
}
