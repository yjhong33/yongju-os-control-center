"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { BookOpen, ChevronLeft, ChevronRight, ExternalLink, Pencil, Plus, X } from "lucide-react";
import { StatusBadge, type BadgeTone } from "../ui";
import { CALENDAR_STATE, CATEGORIES, addDays, monthGrid, stepDate, weekDates, weekdayIndex } from "@/lib/integrations/calendar.mjs";
import { LESSON_FROM_CALENDAR } from "./lesson-link";
import "./calendar.css";

export type GoogleEvent = { eventId: string; etag: string; title: string; description: string; location: string; allDay: boolean; start: string; end: string; organizerSelf: boolean; recurring: boolean; otherAttendeeCount: number; htmlLink: string | null; source: string };
/** `lesson`: a Lam class placed on its 수업 날짜 (never its arrival or study date), with Day·topic for the short detail. */
export type LessonInfo = { day: number | null; topic: string; receivedOn: string | null; studiedOn: string[]; supplement: boolean };
/** UX-09: the material a Lam item opens — the saved lesson in the app (primary) and its Gmail original when stored. null = 자료 미연결. */
export type Material = { title: string; href: string; original: string | null; receivedOn: string | null };
export type AppDateItem = { id: string; date: string; title: string; kind: "goal" | "lam_review" | "google" | "lesson"; category: keyof typeof CATEGORIES; label: string; source: string; href: string; done: boolean; deadline: boolean; time?: string; google?: GoogleEvent; lesson?: LessonInfo; material?: Material | null };
export type EditorState = { mode: "new"; date: string } | { mode: "edit"; date: string; event: GoogleEvent };
export type CalendarConnection = { state: keyof typeof CALENDAR_STATE; canWrite: boolean; lastSuccessAt: string | null; configured?: boolean };
type View = "month" | "week" | "day";
type Category = keyof typeof CATEGORIES;
/** Filters shown, in order (UX-08). Goal dates ("project") are no longer drawn on the calendar; their data is untouched. */
export type Shown = Exclude<Category, "project">;
const FILTERS: Shown[] = ["personal", "learn"];

const WD = ["월", "화", "수", "목", "금", "토", "일"];
// Google events use the "personal" category; the chip names what it actually filters.
const CATEGORY_LABEL: Record<Shown, string> = { personal: "Google 일정", learn: "Lam 리터치" };

/** Google event operations; present only when the server reports canWrite. `renderEditor` draws the create/edit form. */
export type CalendarActions = Partial<{ createEvent: true; editEvent: true; createReason: string | null; renderEditor: (editor: EditorState, close: () => void) => ReactNode; onMonthChange: (iso: string) => void }>;

export default function CalendarView({ todayIso, initialDate, initialView = "week", initialEventId, initialShow, items, connection, loadFailed = false, actions = {} }: {
  todayIso: string; initialDate?: string; initialView?: View; initialEventId?: string; initialShow?: Shown[]; items: AppDateItem[]; connection: CalendarConnection; loadFailed?: boolean; actions?: CalendarActions;
}) {
  const pendingId = "calendar-pending-note";
  const [view, setView] = useState<View>(initialView);
  const [date, setDate] = useState(initialDate ?? todayIso);
  const [selectedId, setSelectedId] = useState<string | null>(initialEventId ? `g-${initialEventId}` : null);
  const detailRef = useRef<HTMLElement>(null);
  const returnFocus = useRef<string | null>(initialEventId ? `g-${initialEventId}` : null);
  // First visit shows Google 일정 only; the choice is kept in the URL (?show=) so back/refresh keep it.
  const [cats, setCats] = useState<Record<Shown, boolean>>(() => { const show = initialShow?.length ? initialShow : ["personal"]; return { personal: show.includes("personal"), learn: show.includes("learn") }; });
  const [editor, setEditor] = useState<EditorState | null>(null);
  // Google events are on screen only while the connection has events to show; empty-day copy follows that.
  const googleShown = ["connected", "cached", "configured"].includes(connection.state);
  // Keep the shown date/view in the URL (replace, not push) so refresh and back from another page return here.
  useEffect(() => {
    const url = new URL(window.location.href);
    const show = FILTERS.filter(key => cats[key]).map(key => key === "personal" ? "google" : "lam").join(",");
    if (url.searchParams.get("date") === date && url.searchParams.get("view") === view && (url.searchParams.get("show") ?? "google") === show && !url.searchParams.has("event")) return;
    url.searchParams.delete("event");
    url.searchParams.set("date", date);
    url.searchParams.set("view", view);
    if (show === "google") url.searchParams.delete("show"); else url.searchParams.set("show", show);
    window.history.replaceState(window.history.state, "", url);
  }, [date, view, cats]);
  const monthRef = useRef<HTMLDivElement>(null);
  const onMonthChange = actions.onMonthChange;
  const month = date.slice(0, 7);
  useEffect(() => { onMonthChange?.(`${month}-01`); }, [month, onMonthChange]);

  const visible = useMemo(() => items.filter(item => item.category !== "project" && cats[item.category]), [items, cats]);
  const byDate = useMemo(() => {
    const map = new Map<string, AppDateItem[]>();
    for (const item of visible) map.set(item.date, [...(map.get(item.date) ?? []), item]);
    return map;
  }, [visible]);
  const week = weekDates(date);
  const selected = visible.find(item => item.id === selectedId) ?? null;
  const dayItems = byDate.get(date) ?? [];
  const state = CALENDAR_STATE[connection.state];

  // Arriving with ?event= (from home): once the Google event has loaded, bring its detail into view on narrow screens.
  const arrived = useRef(false);
  const initialSelected = Boolean(initialEventId) && items.some(item => item.id === `g-${initialEventId}`);
  useEffect(() => {
    if (!initialSelected || arrived.current) return;
    arrived.current = true;
    if (window.matchMedia("(max-width: 1023px)").matches) requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: "start" }));
  }, [initialSelected]);
  const select = (iso: string) => { setDate(iso); setSelectedId(null); };
  // Open a detail: remember the row so closing returns focus (and scroll) to it; on narrow screens bring the detail into view.
  const openItem = (id: string, iso?: string) => {
    if (iso) setDate(iso);
    returnFocus.current = id; setSelectedId(id); setEditor(null);
    requestAnimationFrame(() => { if (window.matchMedia("(max-width: 1023px)").matches) detailRef.current?.scrollIntoView({ block: "start" }); });
  };
  const closeDetail = () => {
    const id = returnFocus.current;
    setSelectedId(null); setEditor(null);
    requestAnimationFrame(() => { const row = id ? document.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(id)}"]`) : null; row?.focus(); row?.scrollIntoView({ block: "nearest" }); });
  };
  // On narrow screens the form sits under the list, so bring it into view when it opens.
  const openEditor = (next: EditorState) => {
    setSelectedId(null); setEditor(next);
    requestAnimationFrame(() => { if (window.matchMedia("(max-width: 1023px)").matches) detailRef.current?.scrollIntoView({ block: "start" }); });
  };
  const rangeLabel = view === "month" ? formatMonth(date) : view === "day" ? formatDay(date) : `${formatShort(week[0])} – ${formatShort(week[6])}`;

  const onMonthKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (delta === undefined && event.key !== "Enter") return;
    event.preventDefault();
    if (event.key === "Enter") { setView("day"); return; }
    const next = addDays(date, delta!);
    select(next);
    requestAnimationFrame(() => monthRef.current?.querySelector<HTMLButtonElement>(`[data-date="${next}"]`)?.focus());
  };

  return (
    <div className="v2-cal">
      <header className="v2-cal-head">
        <h1 className="v2-h1 v2-num" aria-live="polite">{rangeLabel}</h1>
        <div className="v2-cal-nav" role="group" aria-label="기간 이동">
          <button type="button" className="v2-btn v2-cal-icon" aria-label={view === "month" ? "이전 달" : view === "week" ? "이전 주" : "이전 날"} onClick={() => select(stepDate(date, view, -1))}><ChevronLeft size={18} aria-hidden="true" /></button>
          <button type="button" className="v2-btn" onClick={() => select(todayIso)} aria-current={date === todayIso ? "date" : undefined}>오늘</button>
          <button type="button" className="v2-btn v2-cal-icon" aria-label={view === "month" ? "다음 달" : view === "week" ? "다음 주" : "다음 날"} onClick={() => select(stepDate(date, view, 1))}><ChevronRight size={18} aria-hidden="true" /></button>
        </div>
        <div className="v2-cal-seg" role="group" aria-label="보기">
          {(["month", "week", "day"] as const).map(key => <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}>{{ month: "월", week: "주", day: "일" }[key]}</button>)}
        </div>
        <button type="button" className="v2-btn v2-btn-primary v2-cal-add" aria-label="일정 추가" onClick={() => openEditor({ mode: "new", date })} aria-describedby={actions.createEvent ? undefined : pendingId}><Plus size={16} aria-hidden="true" />일정</button>
      </header>

      <div className="v2-cal-bar">
        <div className="v2-chips" role="group" aria-label="표시할 종류">
          {FILTERS.map(key => <button key={key} type="button" className="v2-chip" aria-pressed={cats[key]} onClick={() => setCats(current => ({ ...current, [key]: !current[key] }))}><span className={`v2-cal-dot v2-cal-dot-${key}`} aria-hidden="true" />{CATEGORY_LABEL[key]}</button>)}
        </div>
        <p id={pendingId} className="v2-cal-status" role="note">
          {googleShown && connection.state !== "configured" ? <span className="v2-meta v2-num">{connection.lastSuccessAt ? `${hhmm(connection.lastSuccessAt)} 동기화` : "동기화 기록 없음"}{connection.state === "cached" ? " · 오래된 기준" : ""}{actions.createReason ? <> · 일정 추가 불가 <Link href="/settings#gcal-h" className="v2-inline-target">설정</Link></> : ""}</span>
            : <><StatusBadge tone={state.tone as BadgeTone}>{state.label}</StatusBadge><span className="v2-meta">{connection.state === "not_connected" ? (connection.configured === false ? "서버에 Google Calendar 설정이 없어 연결할 수 없습니다." : "Google 연결 전입니다. Lam 리터치 날짜는 계속 표시합니다.") : connection.state === "error" ? "쓰기는 막혀 있습니다." : "첫 동기화 전입니다."} <Link href="/settings#gcal-h" className="v2-inline-target">설정</Link></span></>}
        </p>
      </div>
      {loadFailed && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>학습 날짜를 불러오지 못했습니다. 저장된 기록은 그대로 있습니다. 잠시 후 새로고침해 주세요.</p>}

      <div className="v2-cal-body">
        <section className="v2-panel v2-cal-main" aria-label={`${rangeLabel} ${view === "month" ? "월" : view === "week" ? "주" : "일"} 보기`}>
          {view === "month" && (
            <div ref={monthRef} className="v2-cal-month" role="grid" aria-label={formatMonth(date)} onKeyDown={onMonthKey}>
              <div role="row" className="v2-cal-month-row v2-cal-wd">{WD.map(name => <span key={name} role="columnheader">{name}</span>)}</div>
              {monthGrid(date).map(weekRow => (
                <div key={weekRow[0]} role="row" className="v2-cal-month-row">
                  {weekRow.map(iso => {
                    const cellItems = byDate.get(iso) ?? [];
                    const inMonth = iso.slice(0, 7) === date.slice(0, 7);
                    return (
                      <button key={iso} type="button" role="gridcell" data-date={iso} tabIndex={iso === date ? 0 : -1} aria-selected={iso === date} aria-current={iso === todayIso ? "date" : undefined}
                        aria-label={`${formatDay(iso)}${cellItems.length ? ` · 일정 ${cellItems.length}건` : ""}`} className="v2-cal-cell" data-out={!inMonth || undefined}
                        onClick={() => { select(iso); setView("day"); }}>
                        <span className="v2-num v2-cal-cell-n">{Number(iso.slice(8))}</span>
                        {cellItems.slice(0, 2).map(item => <span key={item.id} className={`v2-cal-pill v2-cal-pill-${item.category}`} data-deadline={item.deadline || undefined}>{item.title}</span>)}
                        {cellItems.length > 2 && <span className="v2-meta v2-cal-more">+{cellItems.length - 2}</span>}
                        {cellItems.length > 0 && <span className="v2-cal-cell-dot" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}

          {view === "week" && (
            <>
              <div className="v2-cal-strip" role="group" aria-label="날짜 선택">
                {week.map(iso => (
                  <button key={iso} type="button" aria-pressed={iso === date} aria-current={iso === todayIso ? "date" : undefined} aria-label={`${formatDay(iso)}${byDate.get(iso)?.length ? ` · 일정 ${byDate.get(iso)!.length}건` : ""}`} onClick={() => select(iso)} className="v2-cal-strip-day">
                    <span>{WD[weekdayIndex(iso)]}</span><b className="v2-num">{Number(iso.slice(8))}</b><span className="v2-cal-strip-dot" data-has={(byDate.get(iso)?.length ?? 0) > 0 || undefined} aria-hidden="true" />
                  </button>
                ))}
              </div>
              <div className="v2-cal-week" role="table" aria-label="주간 일정">
                <div role="row" className="v2-cal-week-row v2-cal-week-allday">
                  <span role="rowheader" className="v2-sr-only">일정과 날짜</span>
                  {week.map(iso => (
                    <span key={iso} role="cell" className="v2-cal-week-col" data-today={iso === todayIso || undefined}>
                      {sortDay(byDate.get(iso) ?? []).map(item => <ItemButton key={item.id} item={item} selected={item.id === selectedId} onSelect={() => openItem(item.id, iso)} />)}
                    </span>
                  ))}
                </div>
              </div>
              <div className="v2-cal-week-mobile"><DayList items={dayItems} date={date} selectedId={selectedId} onSelect={id => openItem(id)} googleShown={googleShown} /></div>
            </>
          )}

          {view === "day" && <DayList items={dayItems} date={date} selectedId={selectedId} onSelect={id => openItem(id)} googleShown={googleShown} />}
        </section>

        <aside ref={detailRef} className="v2-panel v2-cal-detail" aria-label="선택한 항목" data-empty={!(editor && actions.renderEditor) && !selected || undefined}>
          {editor && actions.renderEditor ? actions.renderEditor(editor, () => setEditor(null)) : selected ? (
            <>
              <div className="v2-cal-detail-head">
                <p className="v2-meta" style={{ margin: 0, fontWeight: 700, color: selected.google ? "var(--v2-primary)" : undefined }}>{selected.google ? "Google 일정" : selected.label}</p>
                <button type="button" className="v2-icon-btn" aria-label="상세 닫기" onClick={closeDetail}><X size={18} aria-hidden="true" /></button>
              </div>
              {selected.google ? <GoogleDetail event={selected.google} date={selected.date} time={selected.time} canWrite={Boolean(actions.editEvent)} onEdit={() => openEditor({ mode: "edit", date: selected.date, event: selected.google! })} /> : selected.category === "learn" ? <LearnDetail item={selected} /> : (
                <>
                  <h2 className="v2-h2" style={{ fontSize: 20, lineHeight: "28px" }}>{selected.title}</h2>
                  <p className="v2-text v2-num">{formatDay(selected.date)} · {selected.label}{selected.done ? " · 완료" : ""}</p>
                  <Link href={selected.href} className="v2-btn" style={{ alignSelf: "flex-start" }}>원래 위치 열기</Link>
                </>
              )}
            </>
          ) : (
            <DaySummary date={date} items={dayItems} />
          )}
        </aside>
      </div>
    </div>
  );
}

function ItemButton({ item, selected, onSelect }: { item: AppDateItem; selected: boolean; onSelect: () => void }) {
  return (
    <button type="button" data-item-id={item.id} className={`v2-cal-item v2-cal-item-${item.category}`} data-google={item.kind === "google" || undefined} data-deadline={item.deadline || undefined} data-done={item.done || undefined} aria-pressed={selected} onClick={onSelect}>
      {item.kind === "google" && item.time !== "종일" && <span className="v2-meta v2-num">{item.time}</span>}<span className="v2-cal-item-title">{item.title}</span>
    </button>
  );
}

const isAllDay = (item: AppDateItem) => item.kind !== "google" || item.time === "종일";
/** All-day first (app dates, then Google all-day), then timed events by start. */
function sortDay(items: AppDateItem[]) {
  return [...items].sort((a, b) => Number(isAllDay(b)) - Number(isAllDay(a)) || (a.google?.start ?? "").localeCompare(b.google?.start ?? "") || a.title.localeCompare(b.title, "ko"));
}

function DayList({ items, date, selectedId, onSelect }: { items: AppDateItem[]; date: string; selectedId: string | null; onSelect: (id: string) => void; googleShown?: boolean }) {
  const allDay = sortDay(items.filter(isAllDay)), timed = sortDay(items.filter(item => !isAllDay(item)));
  const row = (item: AppDateItem, time: string | null) => (
    <li key={item.id}>
      <button type="button" data-item-id={item.id} className="v2-cal-day-row" aria-pressed={item.id === selectedId} onClick={() => onSelect(item.id)}>
        {time !== null && <b className="v2-cal-day-time v2-num">{time}</b>}
        <span className={`v2-cal-day-box v2-cal-item-${item.category}`} data-google={item.kind === "google" || undefined} data-deadline={item.deadline || undefined}>
          <span className="v2-cal-item-title">{item.title}</span>
          {item.kind !== "google" && <span className="v2-meta">{item.kind === "lesson" ? `수업${item.lesson?.supplement ? " · 보강" : ""}${item.lesson?.studiedOn.length ? " · 학습함" : ""}` : item.kind === "lam_review" ? `복습${item.material ? "" : " · 자료 미연결"}` : item.label}{item.done ? " · 완료" : ""}</span>}
        </span>
      </button>
    </li>
  );
  return (
    <div className="v2-cal-day">
      <h2 className="v2-section-label">{formatDay(date)}</h2>
      {items.length === 0 ? <p className="v2-empty">이 날은 일정이 없습니다.</p> : <>
        {allDay.length > 0 && <div className="v2-cal-group"><p className="v2-cal-group-label">종일</p><ul className="v2-cal-day-list">{allDay.map(item => row(item, null))}</ul></div>}
        {timed.length > 0 && <div className="v2-cal-group">{allDay.length > 0 && <p className="v2-cal-group-label">시간</p>}<ul className="v2-cal-day-list">{timed.map(item => row(item, item.time?.split("–")[0] ?? ""))}</ul></div>}
      </>}
    </div>
  );
}

const hhmm = (iso: string) => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
const fmt = (iso: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("ko-KR", { timeZone: "UTC", ...options }).format(new Date(`${iso}T00:00:00Z`));
function formatMonth(iso: string) { return fmt(iso, { year: "numeric", month: "long" }); }
function formatDay(iso: string) { return fmt(iso, { month: "long", day: "numeric", weekday: "short" }); }
function formatShort(iso: string) { return fmt(iso, { month: "long", day: "numeric" }); }

function GoogleDetail({ event, date, time, canWrite, onEdit }: { event: GoogleEvent; date: string; time?: string; canWrite: boolean; onEdit: () => void }) {
  const reason = !event.organizerSelf ? "주최자가 아닌 일정은 보기만 합니다." : event.recurring ? "반복 일정은 Google Calendar에서 편집해 주세요." : event.otherAttendeeCount > 0 ? "참석자가 있는 일정은 Google Calendar에서 편집해 주세요." : !canWrite ? "지금은 저장할 수 없는 연결 상태입니다." : null;
  return (
    <>
      <h2 className="v2-h2" style={{ fontSize: 20, lineHeight: "28px" }}>{event.title || "(제목 없음)"}</h2>
      <p className="v2-text v2-num">{formatDay(date)} · {time}</p>
      {event.location && <p className="v2-meta" style={{ margin: 0 }}>{event.location}</p>}
      {event.description && <p className="v2-body v2-plain">{event.description}</p>}
      <div className="v2-cal-actions">
        <button type="button" className="v2-btn" onClick={onEdit} disabled={Boolean(reason)} aria-describedby={reason ? "gcal-edit-reason" : undefined}><Pencil size={15} aria-hidden="true" />수정</button>
        {event.htmlLink && <a href={event.htmlLink} className="v2-btn" target="_blank" rel="noopener noreferrer" aria-label="Google Calendar에서 열기 (새 창)"><ExternalLink size={15} aria-hidden="true" />Google</a>}
      </div>
      {reason && <p id="gcal-edit-reason" className="v2-meta" style={{ margin: 0 }}>{reason}</p>}
      <details className="v2-details">
        <summary>자세히</summary>
        <dl className="v2-cal-facts">
          <div><dt>참석자</dt><dd>{event.otherAttendeeCount ? `${event.otherAttendeeCount}명` : "없음"}</dd></div>
          <div><dt>시간대</dt><dd>Asia/Seoul (KST)</dd></div>
          <div><dt>캘린더</dt><dd>기본 캘린더{event.source === "local_fixture" ? " · 모의 기록" : ""}</dd></div>
          <div><dt>안내</dt><dd>삭제·참석자 초대·알림은 이 사이트에서 하지 않습니다.</dd></div>
        </dl>
      </details>
    </>
  );
}

/** The chosen date with no item selected: what the day holds, or plainly that it holds nothing. */
function DaySummary({ date, items }: { date: string; items: AppDateItem[] }) {
  const google = items.filter(i => i.kind === "google").length, learn = items.filter(i => i.category === "learn").length;
  return <div className="v2-cal-daysum">
    <h2 className="v2-h2 v2-num">{formatDay(date)}</h2>
    {items.length === 0 ? <p className="v2-meta" style={{ margin: 0 }}>이 날은 일정이 없습니다.</p>
      : <p className="v2-meta" style={{ margin: 0 }}>{[google ? `Google 일정 ${google}` : null, learn ? `Lam 리터치 ${learn}` : null].filter(Boolean).join(" · ")} · 항목을 누르면 자료와 링크가 보입니다.</p>}
  </div>;
}

/**
 * Lam 리터치 item (a class on its 수업 날짜, or a 복습 date from a study record). Hierarchy: date → title → 연결 자료 → open.
 * The saved lesson opens in the app (primary); Gmail is a secondary link. No material is a distinct state, not an empty day.
 */
function LearnDetail({ item }: { item: AppDateItem }) {
  const lesson = item.lesson, material = item.material ?? null;
  return (
    <>
      <p className="v2-cal-when v2-num"><b>{formatDay(item.date)}</b><span className="v2-meta">{lesson ? `수업 날짜${lesson.day !== null ? ` · Day ${lesson.day}` : ""}${lesson.supplement ? " · 보강 메일" : ""}` : "복습 예정일"}</span></p>
      <h2 className="v2-h2" style={{ fontSize: 20, lineHeight: "28px" }}>{lesson ? lesson.topic : item.title}</h2>
      <section className="v2-cal-material" aria-labelledby={`mat-${item.id}`}>
        <h3 id={`mat-${item.id}`} className="v2-section-label">연결 자료</h3>
        {material ? <>
          <p className="v2-cal-material-title"><BookOpen size={16} aria-hidden="true" /><span className="v2-break-any">{material.title}</span></p>
          {material.receivedOn && <p className="v2-meta v2-num" style={{ margin: 0 }}>메일 도착 {formatShort(material.receivedOn)}</p>}
          <div className="v2-cal-actions">
            <Link href={material.href} className="v2-btn v2-btn-primary" onClick={() => { try { sessionStorage.setItem(LESSON_FROM_CALENDAR, window.location.href); } catch { /* ignore */ } }}>자료 열기</Link>
            {material.original ? <a href={material.original} className="v2-btn v2-btn-ghost" target="_blank" rel="noopener noreferrer" aria-label="수업 메일 Gmail에서 열기 (새 창)"><ExternalLink size={15} aria-hidden="true" />Gmail</a>
              : <span className="v2-meta">수업 메일 링크 없음</span>}
          </div>
        </> : <p className="v2-empty" style={{ padding: 12 }}>자료 미연결 · 이 날짜에 연결된 수업 자료가 없습니다.{item.kind === "lam_review" ? " 같은 Day의 수업이 저장되면 여기에서 열 수 있습니다." : ""}</p>}
      </section>
      {lesson && <dl className="v2-lam-facts v2-num">
        <div><dt>수업</dt><dd>{formatShort(item.date)}</dd></div>
        <div><dt>도착</dt><dd>{lesson.receivedOn ? formatShort(lesson.receivedOn) : "—"}</dd></div>
        <div><dt>학습</dt><dd>{lesson.studiedOn.length ? lesson.studiedOn.map(formatShort).join(", ") : "기록 없음"}</dd></div>
      </dl>}
    </>
  );
}
