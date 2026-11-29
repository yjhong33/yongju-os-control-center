"use client";
import { useT } from "@/app/components/v2/settings/preferences";
import { CalendarDots } from "@phosphor-icons/react/ssr";
import {googleEventKey,addDays} from "@/lib/integrations/calendar.mjs";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type TouchEvent } from "react";
import { EventCheck, checksVersion, eventCheckKey, importLocalEventChecks, isEventDone, loadEventChecks, subscribeChecks } from "./event-checks";
import { AlertTriangle, Check, MoreHorizontal, Plus, RefreshCw, X, Pencil, Trash2 } from "lucide-react";
import PopoverMenu from "../popover-menu";
import { calendarSyncState, type CalendarSyncPhase } from "./calendar-auto-sync";
import {PrivateReadState} from "../private-read";
import type {GoogleEvent} from "./calendar-view";
import EventEditor from "./event-editor";
import HomeCalendarAside from "./home-calendar-aside";
import HomeEventActions from "./home-event-actions";
import "./home-event-actions.css";
import { createPermission, type CalendarStatus } from "./create-permission";
import { LOCAL_CALENDAR, createCalendarHttpSource, createLocalCalendarSource } from "@/lib/integrations/calendar.mjs";

export type HomeCalendarRead = {data:{connection:{state:string;configured:boolean;lastSuccessAt:number|string|null;source?:string};events:GoogleEvent[]}|null;error:number|null;loading:boolean;retry:()=>void};
const hhmm=(iso:string)=>new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Seoul",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date(iso));

/**
 * 오늘 일정 (UX-08): heading with a small "+" (일정 추가) that opens the existing Google event form for today. Saving uses
 * the same POST /api/calendar/events as /calendar and is offered only when the status says creation is possible;
 * otherwise "+" explains why. After a save the list re-reads, so the new event appears here.
 */
/** Today's section swipes one day either way: left → tomorrow, right → yesterday, and no further (UX-21). */
export function HomeSchedule({today,read}:{today:string;read:HomeCalendarRead}) {
  const t = useT();
 const source=useMemo(()=>createCalendarHttpSource(),[]);
 // Events kept in the app (2026-11-28, user: "usable right away without Google Calendar"): read for yesterday … tomorrow,
 // added here while Google can't take new events, edited and deleted in place.
 const local=useMemo(()=>createLocalCalendarSource(),[]);
 const [mine,setMine]=useState<GoogleEvent[]>([]);
 const [mineAt,setMineAt]=useState(0);
 useEffect(()=>{let alive=true;local.events(addDays(today,-1),addDays(today,2)).then((r:{events:GoogleEvent[]})=>{if(alive)setMine(r.events??[]);},()=>{if(alive)setMine([]);});return()=>{alive=false;};},[local,today,mineAt]);
 const [adding,setAdding]=useState(false);
 const [selected,setSelected]=useState<{event:GoogleEvent;mode:"edit"|"delete"}|null>(null);
 const [offset,setOffset]=useState<-1|0|1>(0);
 // Direction of the last move (1 = the next day slides in from the right), so the list enters from the side it came from.
 const [dir,setDir]=useState<1|-1>(1);
 const move=(next:-1|0|1)=>{if(next===offset)return;setDir(next>offset?1:-1);setOffset(next);};
 const day=addDays(today,offset);
 const dayWord=offset===0?"today":offset===1?"tomorrow":"yesterday";
 const swipe=useRef<{x:number;y:number}|null>(null);
 const onTouchStart=(event:TouchEvent<HTMLElement>)=>{
  const touch=event.touches[0];
  const inField=(event.target as Element).closest?.("input, textarea, select, [contenteditable='true'], [data-no-swipe]");
  swipe.current=touch&&!adding&&!selected&&!inField?{x:touch.clientX,y:touch.clientY}:null;
 };
 const onTouchEnd=(event:TouchEvent<HTMLElement>)=>{
  const from=swipe.current,touch=event.changedTouches[0];
  swipe.current=null;
  if(!from||!touch)return;
  const dx=touch.clientX-from.x,dy=touch.clientY-from.y;
  if(Math.abs(dx)<60||Math.abs(dx)<Math.abs(dy)*1.5)return;
  const next=offset+(dx<0?1:-1);
  if(next>=-1&&next<=1)move(next as -1|0|1);
 };
 const [status,setStatus]=useState<CalendarStatus|null>(null);
 useEffect(()=>{
  if(!adding)return;
  let alive=true;
  const load=()=>source.status().then((s:CalendarStatus)=>{if(alive)setStatus(s);},()=>{if(alive)setStatus({state:"error"});});void load();window.addEventListener("focus",load);
  return()=>{alive=false;window.removeEventListener("focus",load);};
 },[adding,source]);
 const permission=createPermission(status,t);
 const saved=()=>{read.retry();setMineAt(n=>n+1);window.dispatchEvent(new Event("yongju-calendar-refresh"));};
 return <section className="v2-home-sec v2-home-schedule v2-role-schedule" aria-labelledby="agenda-h" id="agenda" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
  <div className="v2-home-sec-head">
   <span className="v2-today-headline"><h2 id="agenda-h" className="v2-section-label v2-sec-title"><span className="v2-sec-glyph" data-tone="blue" aria-hidden="true"><CalendarDots size={16} weight="duotone" /></span>{offset===0?t("Today","오늘 일정"):offset===1?t("Tomorrow","내일 일정"):t("Yesterday","어제 일정")}</h2><SyncStatus read={read}/></span>
   <span className="v2-home-sec-tools">
    <button type="button" className="v2-icon-btn v2-sec-add" aria-label={adding?t("Close new event","새 일정 닫기"):t("Add event","일정 추가")} aria-expanded={adding} title={adding?t("Close","닫기"):t("Add event","일정 추가")} onClick={()=>setAdding(v=>!v)}>{adding?<X size={18} aria-hidden="true"/>:<Plus size={18} aria-hidden="true"/>}</button>
    <Link href={`/calendar?date=${day}&view=day`}>{t("Calendar","캘린더")}</Link>
   </span>
  </div>
  {adding&&(status===null?<p role="status" className="v2-meta" style={{margin:0}}>Checking Google Calendar…</p>
   :permission.canCreate?<div className="v2-home-add"><EventEditor editor={{mode:"new",date:day}} source={source} onSaved={saved} onClose={()=>setAdding(false)} closeOnSave permission={{canSave:permission.canCreate,reason:permission.reason,action:permission.action,canSelectCalendar:status?.canSelectCalendar,needsSelectionAuthorization:status?.needsCalendarSelectionAuthorization}}/></div>
   :<div className="v2-home-add"><EventEditor editor={{mode:"new",date:day}} source={local} onSaved={saved} onClose={()=>setAdding(false)} closeOnSave permission={{canSave:true,reason:null,action:null}}/></div>)}
  {/* Keyed by day: each change mounts the new day, which slides in from the side it was swiped toward. */}
  <div key={day} className="v2-today-slide" data-dir={dir}><HomeCalendar today={day} dayWord={dayWord} read={read} mine={mine} onAction={(event,mode)=>{setAdding(false);setSelected({event,mode});}}/></div>
  <HomeCalendarAside today={today}/>
  {selected&&<HomeEventActions key={googleEventKey(selected.event.eventId,selected.event.calendarId)+selected.mode} event={selected.event} mode={selected.mode} day={day} source={selected.event.calendarId===LOCAL_CALENDAR?local:source} onSaved={saved} onClose={()=>setSelected(null)}/>}
 </section>;
}

/**
 * Today's Google Calendar events from the owner's cached read copy (GET /api/calendar/events, read-only).
 * All-day events are one group; timed events show only their time. Not connected / errors are stated, never shown as an
 * empty success.
 */
export default function HomeCalendar({today,dayWord="today",read,mine=[],onAction}:{today:string;dayWord?:string;read:HomeCalendarRead;mine?:GoogleEvent[];onAction?:(event:GoogleEvent,mode:"edit"|"delete")=>void}) {
  const t = useT();
 const c=read.data?.connection;
 const google=c&&['connected','cached'].includes(c.state);
 const events=[...(google?read.data?.events??[]:[]),...mine].filter(e=>e.allDay?e.start<=today&&today<e.end:Date.parse(e.start)<Date.parse(addDays(today,1)+"T00:00:00+09:00")&&Date.parse(e.end)>Date.parse(today+"T00:00:00+09:00"));
 const allDay=events.filter(e=>e.allDay), timed=events.filter(e=>!e.allDay).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start)); // instants, not text (2026-11-27)
 // Begun on an earlier day (a trip): 이어짐 instead of that day's start time.
 const when=(e:{start:string})=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(e.start))<today?t('Cont.','이어짐'):hhmm(e.start);
 // The list shows whenever there is something to show: Google connected, or events kept in the app, or neither (empty).
 const shown=Boolean(c);
 // Done marks: the server's record (CAL-CHECK-01) for the days Home swipes through; earlier on-device ticks are uploaded once.
 useSyncExternalStore(subscribeChecks,()=>checksVersion(),()=>0);
 useEffect(()=>{if(!shown)return;let alive=true;void importLocalEventChecks().finally(()=>{if(alive)void loadEventChecks(addDays(today,-1),addDays(today,1));});return()=>{alive=false;};},[shown,today]);
 const doneSet=(e:GoogleEvent)=>isEventDone(eventCheckKey(today,e.calendarId,e.eventId));
 return <div className="v2-today" aria-label={t("Today’s Google Calendar events","오늘 Google 캘린더 일정")}>
  <PrivateReadState read={read}/>
  {c&&!google&&c.state!=='not_connected'&&<p className="v2-meta v2-today-state">{c.state==='error'?<><span style={{color:'var(--v2-danger)'}}>{t("Check the Google Calendar connection","Google 캘린더 연결을 확인해 주세요")}</span> · <Link href="/settings#gcal-h">{t("Settings","설정")}</Link></>:c.state==='configured'?<>{t("Google Calendar not synced yet","Google 캘린더를 아직 불러오지 않았어요")} · <Link href="/settings#gcal-h">{t("Settings","설정")}</Link></>:<>{t("Google Calendar not connected","Google 캘린더를 연결하면 일정이 여기 보여요")} · <Link href="/settings#gcal-h">{c.configured?t('Connect','연결하기'):t('Settings','설정')}</Link></>}</p>}
  {shown&&<>
   {events.length===0&&<p className="v2-empty">{t(`Nothing scheduled ${dayWord}.`, "일정이 없어요")}</p>}
   {allDay.length>0&&<div className="v2-today-allday"><span className="v2-today-label">{t("All day","종일")}</span><ul>{allDay.map(e=><li key={googleEventKey(e.eventId,e.calendarId??"primary")} data-done={doneSet(e)||undefined}><EventCheck checkKey={eventCheckKey(today,e.calendarId,e.eventId)} title={e.title||'(No title)'}/><Link href={`/calendar?date=${today}&view=day&event=${encodeURIComponent(e.eventId)}${e.calendarId&&e.calendarId!=="primary"?"&calendar="+encodeURIComponent(e.calendarId):""}`}>{e.title||'(No title)'}</Link><EventButtons event={e} onAction={onAction}/></li>)}</ul></div>}
   {timed.length>0&&<ol className="v2-today-list">{timed.map(e=><li key={googleEventKey(e.eventId,e.calendarId??"primary")} data-done={doneSet(e)||undefined}>{/* Time, then the check, then the title — the same order as the 종일 rows (2026-11-26, user). */}<span className="v2-today-time v2-num">{when(e)}</span><EventCheck checkKey={eventCheckKey(today,e.calendarId,e.eventId)} title={e.title||'(No title)'}/><Link href={`/calendar?date=${today}&view=day&event=${encodeURIComponent(e.eventId)}${e.calendarId&&e.calendarId!=="primary"?"&calendar="+encodeURIComponent(e.calendarId):""}`} className="v2-today-item" aria-label={`${when(e)} ${e.title||'(No title)'}`}><span className="v2-today-title">{e.title||'(No title)'}</span></Link><EventButtons event={e} onAction={onAction}/></li>)}</ol>}
   {c?.source==='local_fixture'&&<p className="v2-meta v2-today-sync">Sample data</p>}
  </>}
 </div>;
}

/**
 * UX-18: Google Calendar sync state beside the "Today" title instead of its own line. Syncing (spinning arrows), synced
 * with the real last-success time, or failed (warning icon; the time shown is then the last success, labelled as such).
 * No time is shown without a recorded success. The visible text is short; the full sentence is the accessible name and
 * tooltip. A longer explanation appears below only when the connection itself needs attention (HomeCalendar).
 */
function SyncStatus({read}:{read:HomeCalendarRead}) {
 const t=useT();
 const [phase,setPhase]=useState<CalendarSyncPhase|null>(()=>calendarSyncState.phase);
 useEffect(()=>{const on=(e:Event)=>setPhase((e as CustomEvent<CalendarSyncPhase>).detail);window.addEventListener('yongju-calendar-sync',on);return()=>window.removeEventListener('yongju-calendar-sync',on);},[]);
 const c=read.data?.connection;
 if(!c||!['connected','cached','error'].includes(c.state))return null;
 const at=c.lastSuccessAt?hhmm(new Date(c.lastSuccessAt).toISOString()):null;
 const failed=phase==='failed'||c.state==='error';
 const [kind,short,full]:[string,string,string]=phase==='syncing'?['syncing',t('Syncing','동기화 중'),t(`Syncing Google Calendar${at?` · last synced ${at}`:''}`,`Google 캘린더 동기화 중${at?` · 마지막 동기화 ${at}`:''}`)]
  :failed?['failed',t('Failed','실패'),at?t(`Couldn’t update Google Calendar · showing events synced at ${at}`,`Google 캘린더를 새로 받지 못했어요 · ${at} 기준 일정이에요`):t('Couldn’t sync Google Calendar','Google 캘린더를 동기화하지 못했어요')]
  // 2026-11-24: a normal sync shows nothing (no "✓ 12:38" time); only syncing or a failure is worth a chip.
  :['none','',''];
 if(kind==='none')return null;
 const Icon=kind==='syncing'?RefreshCw:kind==='failed'?AlertTriangle:Check;
 return <span className="v2-sync-chip v2-num" data-state={kind} role="status" aria-label={full} title={full}><Icon size={13} aria-hidden="true"/><span aria-hidden="true">{short}</span></span>;
}

/** One quiet ⋯ per event (the same menu as the Next Actions cards) instead of two icons on every row. */
function EventButtons({event,onAction}:{event:GoogleEvent;onAction?:(event:GoogleEvent,mode:"edit"|"delete")=>void}) {
 const t=useT();
 if(!onAction)return null;
 const title=event.title||t("(No title)","(제목 없음)");
 return <span className="v2-home-event-tools" data-no-swipe><PopoverMenu label={t(`Actions for ${title}`,`${title} 메뉴`)} title={t("Event actions","일정 메뉴")} triggerClassName="v2-icon-btn v2-home-event-more" items={[
  {key:"edit",label:t("Edit event","수정"),icon:Pencil,onSelect:()=>onAction(event,"edit")},
  {key:"delete",label:t("Delete…","삭제"),icon:Trash2,danger:true,separatorBefore:true,onSelect:()=>onAction(event,"delete")},
 ]}><MoreHorizontal size={18} aria-hidden="true"/></PopoverMenu></span>;
}
