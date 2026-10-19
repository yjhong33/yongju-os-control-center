"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { StatusBadge, type BadgeTone } from "../ui";
import { CALENDAR_STATE, CATEGORIES, addDays, monthGrid, stepDate, weekDates, weekdayIndex } from "@/lib/integrations/calendar.mjs";
import "./calendar.css";

export type GoogleEvent = { eventId: string; etag: string; title: string; description: string; location: string; allDay: boolean; start: string; end: string; organizerSelf: boolean; recurring: boolean; otherAttendeeCount: number; htmlLink: string | null; source: string };
export type AppDateItem = { id: string; date: string; title: string; kind: "goal" | "lam_review" | "google"; category: keyof typeof CATEGORIES; label: string; source: string; href: string; done: boolean; deadline: boolean; time?: string; google?: GoogleEvent };
export type EditorState = { mode: "new"; date: string } | { mode: "edit"; date: string; event: GoogleEvent };
export type CalendarConnection = { state: keyof typeof CALENDAR_STATE; canWrite: boolean; lastSuccessAt: string | null; configured?: boolean };
type View = "month" | "week" | "day";
type Category = keyof typeof CATEGORIES;

const WD = ["월", "화", "수", "목", "금", "토", "일"];
const HOURS = Array.from({ length: 11 }, (_, index) => `${String(8 + index).padStart(2, "0")}:00`);

/** Google event operations; present only when the server reports canWrite. `renderEditor` draws the create/edit form. */
export type CalendarActions = Partial<{ createEvent: true; renderEditor: (editor: EditorState, close: () => void) => ReactNode; onMonthChange: (iso: string) => void }>;

export default function CalendarView({ todayIso, initialDate, initialView = "week", items, connection, loadFailed = false, actions = {} }: {
  todayIso: string; initialDate?: string; initialView?: View; items: AppDateItem[]; connection: CalendarConnection; loadFailed?: boolean; actions?: CalendarActions;
}) {
  const pendingId = "calendar-pending-note";
  const [view, setView] = useState<View>(initialView);
  const [date, setDate] = useState(initialDate ?? todayIso);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cats, setCats] = useState<Record<Category, boolean>>({ project: true, learn: true, personal: true });
  const [editor, setEditor] = useState<EditorState | null>(null);
  // Google events are on screen only while the connection has events to show; empty-day copy follows that.
  const googleShown = ["connected", "cached", "configured"].includes(connection.state);
  // Keep the shown date/view in the URL (replace, not push) so refresh and back from another page return here.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("date") === date && url.searchParams.get("view") === view) return;
    url.searchParams.set("date", date);
    url.searchParams.set("view", view);
    window.history.replaceState(window.history.state, "", url);
  }, [date, view]);
  const monthRef = useRef<HTMLDivElement>(null);
  const onMonthChange = actions.onMonthChange;
  const month = date.slice(0, 7);
  useEffect(() => { onMonthChange?.(`${month}-01`); }, [month, onMonthChange]);

  const visible = useMemo(() => items.filter(item => cats[item.category]), [items, cats]);
  const byDate = useMemo(() => {
    const map = new Map<string, AppDateItem[]>();
    for (const item of visible) map.set(item.date, [...(map.get(item.date) ?? []), item]);
    return map;
  }, [visible]);
  const week = weekDates(date);
  const selected = visible.find(item => item.id === selectedId) ?? null;
  const dayItems = byDate.get(date) ?? [];
  const state = CALENDAR_STATE[connection.state];

  const select = (iso: string) => { setDate(iso); setSelectedId(null); };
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
        <button type="button" className="v2-btn v2-btn-primary v2-cal-add" onClick={() => { setSelectedId(null); setEditor({ mode: "new", date }); }} {...(actions.createEvent ? {} : { disabled: true, "aria-describedby": pendingId })}><Plus size={16} aria-hidden="true" />일정</button>
      </header>

      <div className="v2-cal-bar">
        <div className="v2-chips" role="group" aria-label="종류 필터">
          {(Object.keys(CATEGORIES) as Category[]).map(key => <button key={key} type="button" className="v2-chip" aria-pressed={cats[key]} onClick={() => setCats(current => ({ ...current, [key]: !current[key] }))}><span className={`v2-cal-dot v2-cal-dot-${key}`} aria-hidden="true" />{CATEGORIES[key].label}</button>)}
        </div>
        <p className="v2-meta" style={{ margin: 0 }}>실선 = Google Calendar 일정 · 점선 = 앱 날짜(목표·복습)</p>
      </div>

      <p id={pendingId} className="v2-cal-status" role="note">
        <StatusBadge tone={state.tone as BadgeTone}>{state.label}</StatusBadge>
        <span className="v2-meta">{connection.state === "not_connected" ? (connection.configured === false ? "서버에 Google Calendar 설정이 없어 연결할 수 없습니다. 앱에 저장된 목표 날짜와 Lam 복습만 보여 줍니다." : "Google Calendar가 연결되지 않았습니다. 설정에서 연결하면 기본 캘린더 일정을 함께 보여 줍니다.") : connection.state === "error" ? "Google Calendar 연결을 확인해야 합니다. 설정에서 다시 연결해 주세요. 쓰기는 막혀 있습니다." : `Google Calendar 기본 캘린더 · 마지막 동기화 ${connection.lastSuccessAt ? new Date(connection.lastSuccessAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "없음"}${connection.canWrite ? "" : " · 저장 불가 상태"}. 삭제·참석자·알림은 하지 않습니다.`}</span>
      </p>
      {loadFailed && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>앱 날짜를 불러오지 못했습니다. 저장된 기록은 그대로 있습니다. 잠시 후 새로고침해 주세요.</p>}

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
                        aria-label={`${formatDay(iso)}${cellItems.length ? ` · 앱 날짜 ${cellItems.length}건` : ""}`} className="v2-cal-cell" data-out={!inMonth || undefined}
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
                  <button key={iso} type="button" aria-pressed={iso === date} aria-current={iso === todayIso ? "date" : undefined} aria-label={`${formatDay(iso)}${byDate.get(iso)?.length ? ` · 앱 날짜 ${byDate.get(iso)!.length}건` : ""}`} onClick={() => select(iso)} className="v2-cal-strip-day">
                    <span>{WD[weekdayIndex(iso)]}</span><b className="v2-num">{Number(iso.slice(8))}</b><span className="v2-cal-strip-dot" data-has={(byDate.get(iso)?.length ?? 0) > 0 || undefined} aria-hidden="true" />
                  </button>
                ))}
              </div>
              <div className="v2-cal-week" role="table" aria-label="주간 앱 날짜">
                <div role="row" className="v2-cal-week-row v2-cal-week-allday">
                  <span role="rowheader" className="v2-meta">할 일</span>
                  {week.map(iso => (
                    <span key={iso} role="cell" className="v2-cal-week-col" data-today={iso === todayIso || undefined}>
                      {(byDate.get(iso) ?? []).map(item => <ItemButton key={item.id} item={item} selected={item.id === selectedId} onSelect={() => { setDate(iso); setSelectedId(item.id); }} />)}
                    </span>
                  ))}
                </div>
                <div className="v2-cal-hours" aria-hidden="true">
                  {HOURS.map(hour => <div key={hour} className="v2-cal-hour"><span className="v2-meta">{hour}</span></div>)}
                  <p className="v2-cal-hours-note">Google Calendar 연결 전 · 시간 일정 없음</p>
                </div>
              </div>
              <div className="v2-cal-week-mobile"><DayList items={dayItems} date={date} selectedId={selectedId} onSelect={setSelectedId} googleShown={googleShown} /></div>
            </>
          )}

          {view === "day" && <DayList items={dayItems} date={date} selectedId={selectedId} onSelect={setSelectedId} googleShown={googleShown} />}
        </section>

        <aside className="v2-panel v2-cal-detail" aria-label="선택한 항목">
          {editor && actions.renderEditor ? actions.renderEditor(editor, () => setEditor(null)) : selected?.google ? (
            <GoogleDetail event={selected.google} date={selected.date} time={selected.time} canWrite={Boolean(actions.createEvent)} onEdit={() => setEditor({ mode: "edit", date: selected.date, event: selected.google! })} />
          ) : selected ? (
            <>
              <p className="v2-meta" style={{ margin: 0, fontWeight: 700 }}>앱 날짜 · Google에 저장 안 됨</p>
              <h2 className="v2-h2" style={{ fontSize: 20, lineHeight: "28px" }}>{selected.title}</h2>
              <p className="v2-text v2-num">{formatDay(selected.date)} · 종일</p>
              <dl className="v2-cal-facts">
                <div><dt>종류</dt><dd>{selected.label}{selected.done ? " · 완료" : ""}</dd></div>
                <div><dt>출처</dt><dd>{selected.source}</dd></div>
                <div><dt>시간대</dt><dd>Asia/Seoul (KST)</dd></div>
              </dl>
              <Link href={selected.href} className="v2-btn">원래 위치 열기</Link>
              <div className="v2-form-actions">
                <button type="button" className="v2-btn" disabled aria-describedby={`${pendingId}-todo`}>완료</button>
                <button type="button" className="v2-btn" disabled aria-describedby={`${pendingId}-todo`}>날짜 변경</button>
                <button type="button" className="v2-btn" disabled aria-describedby={`${pendingId}-todo`}>보관</button>
              </div>
              <p id={`${pendingId}-todo`} className="v2-meta" style={{ margin: 0 }}>목표 날짜·Lam 복습의 완료·날짜 변경·보관 API는 계약에 없습니다. 원래 위치에서 바꿔 주세요. 사이트 날짜를 Google 일정으로 복제하지 않습니다.</p>
            </>
          ) : (
            <>
              <p className="v2-section-label">{formatDay(date)}</p>
              <p className="v2-meta" style={{ margin: 0 }}>{dayItems.length ? `${googleShown ? "일정·앱 날짜" : "앱 날짜"} ${dayItems.length}건 · 항목을 고르면 자세히 보여 줍니다.` : googleShown ? "이 날은 Google 일정과 앱 날짜가 없습니다." : "이 날은 앱에 저장된 날짜가 없습니다."}</p>
              <p className="v2-meta" style={{ margin: 0 }}>{googleShown ? "Google 일정과 앱 날짜를 함께 보여 줍니다." : "Google 일정은 연결 후 이곳에 함께 표시합니다."} 사이트 날짜를 Google 일정으로 복제하지 않습니다.</p>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

function ItemButton({ item, selected, onSelect }: { item: AppDateItem; selected: boolean; onSelect: () => void }) {
  return (
    <button type="button" className={`v2-cal-item v2-cal-item-${item.category}`} data-google={item.kind === "google" || undefined} data-deadline={item.deadline || undefined} data-done={item.done || undefined} aria-pressed={selected} onClick={onSelect}>
      <span className="v2-cal-item-title">{item.title}</span><span className="v2-meta">{item.kind === "google" ? `${item.time} · Google` : `${item.label}${item.done ? " · 완료" : ""}`}</span>
    </button>
  );
}

function DayList({ items, date, selectedId, onSelect, googleShown }: { items: AppDateItem[]; date: string; selectedId: string | null; onSelect: (id: string) => void; googleShown: boolean }) {
  return (
    <div className="v2-cal-day">
      <h2 className="v2-section-label">{formatDay(date)}</h2>
      {items.length === 0 ? <p className="v2-empty">{googleShown ? "이 날은 Google 일정과 앱 날짜가 없습니다." : "이 날은 앱에 저장된 날짜가 없습니다. Google 일정은 연결 전이라 표시하지 않습니다."}</p> : (
        <ul className="v2-cal-day-list">
          {items.map(item => (
            <li key={item.id}>
              <button type="button" className="v2-cal-day-row" aria-pressed={item.id === selectedId} onClick={() => onSelect(item.id)}>
                <b className="v2-cal-day-time" data-deadline={item.deadline || undefined}>{item.kind === "google" ? item.time : item.deadline ? "마감" : item.kind === "lam_review" ? "복습" : "종일"}</b>
                <span className={`v2-cal-day-box v2-cal-item-${item.category}`} data-google={item.kind === "google" || undefined}><span className="v2-cal-item-title">{item.title}</span><span className="v2-meta">{item.kind === "google" ? "Google Calendar · 기본 캘린더" : `${item.source} · 앱 날짜${item.done ? " · 완료" : ""}`}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const fmt = (iso: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("ko-KR", { timeZone: "UTC", ...options }).format(new Date(`${iso}T00:00:00Z`));
function formatMonth(iso: string) { return fmt(iso, { year: "numeric", month: "long" }); }
function formatDay(iso: string) { return fmt(iso, { month: "long", day: "numeric", weekday: "short" }); }
function formatShort(iso: string) { return fmt(iso, { month: "long", day: "numeric" }); }

function GoogleDetail({ event, date, time, canWrite, onEdit }: { event: GoogleEvent; date: string; time?: string; canWrite: boolean; onEdit: () => void }) {
  const reason = !event.organizerSelf ? "주최자가 아닌 일정은 보기만 합니다." : event.recurring ? "반복 일정은 Google Calendar에서 편집해 주세요." : event.otherAttendeeCount > 0 ? "참석자가 있는 일정은 Google Calendar에서 편집해 주세요." : !canWrite ? "지금은 저장할 수 없는 연결 상태입니다." : null;
  return (
    <>
      <p className="v2-meta" style={{ margin: 0, fontWeight: 700, color: "var(--v2-primary)" }}>Google Calendar · 기본 캘린더{event.source === "local_fixture" ? " · 모의 기록" : ""}</p>
      <h2 className="v2-h2" style={{ fontSize: 20, lineHeight: "28px" }}>{event.title || "(제목 없음)"}</h2>
      <p className="v2-text v2-num">{formatDay(date)} · {time}</p>
      <dl className="v2-cal-facts">
        {event.location && <div><dt>장소</dt><dd>{event.location}</dd></div>}
        {event.description && <div><dt>메모</dt><dd className="v2-plain">{event.description}</dd></div>}
        <div><dt>참석자</dt><dd>{event.otherAttendeeCount ? `${event.otherAttendeeCount}명` : "없음"}</dd></div>
        <div><dt>시간대</dt><dd>Asia/Seoul (KST)</dd></div>
      </dl>
      <div className="v2-form-actions">
        <button type="button" className="v2-btn v2-btn-primary" onClick={onEdit} disabled={Boolean(reason)} aria-describedby={reason ? "gcal-edit-reason" : undefined}>수정</button>
        {event.htmlLink && <a href={event.htmlLink} className="v2-btn" target="_blank" rel="noopener noreferrer">Google Calendar에서 열기 ↗</a>}
      </div>
      {reason && <p id="gcal-edit-reason" className="v2-meta" style={{ margin: 0 }}>{reason} 삭제·참석자 초대·알림은 이 사이트에서 하지 않습니다.</p>}
    </>
  );
}
