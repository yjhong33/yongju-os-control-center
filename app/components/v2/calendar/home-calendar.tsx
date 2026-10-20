"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import {PrivateReadState} from "../private-read";
import type {GoogleEvent} from "./calendar-view";
import EventEditor from "./event-editor";
import { createPermission, type CalendarStatus } from "./create-permission";
import { createCalendarHttpSource } from "@/lib/integrations/calendar.mjs";

export type HomeCalendarRead = {data:{connection:{state:string;configured:boolean;lastSuccessAt:number|string|null;source?:string};events:GoogleEvent[]}|null;error:number|null;loading:boolean;retry:()=>void};
const hhmm=(iso:string)=>new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date(iso));
const dayOf=(iso:string)=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul"}).format(new Date(iso));

/**
 * 오늘 일정 (UX-08): heading with a small "+" (일정 추가) that opens the existing Google event form for today. Saving uses
 * the same POST /api/calendar/events as /calendar and is offered only when the status says creation is possible;
 * otherwise "+" explains why. After a save the list re-reads, so the new event appears here.
 */
export function HomeSchedule({today,read}:{today:string;read:HomeCalendarRead}) {
 const source=useMemo(()=>createCalendarHttpSource(),[]);
 const [adding,setAdding]=useState(false);
 const [status,setStatus]=useState<CalendarStatus|null>(null);
 useEffect(()=>{
  if(!adding)return;
  let alive=true;
  source.status().then((s:CalendarStatus)=>{if(alive)setStatus(s);},()=>{if(alive)setStatus({state:"error"});});
  return()=>{alive=false;};
 },[adding,source]);
 const permission=createPermission(status);
 const saved=()=>{read.retry();window.dispatchEvent(new Event("yongju-calendar-refresh"));};
 return <section className="v2-home-sec v2-home-schedule" aria-labelledby="agenda-h" id="agenda">
  <div className="v2-home-sec-head">
   <h2 id="agenda-h" className="v2-section-label">오늘 일정</h2>
   <span className="v2-home-sec-tools">
    <button type="button" className="v2-icon-btn v2-sec-add" aria-label={adding?"일정 추가 닫기":"일정 추가"} aria-expanded={adding} title={adding?"닫기":"일정 추가"} onClick={()=>setAdding(v=>!v)}>{adding?<X size={18} aria-hidden="true"/>:<Plus size={18} aria-hidden="true"/>}</button>
    <Link href={`/calendar?date=${today}&view=day`}>캘린더</Link>
   </span>
  </div>
  {adding&&(status===null?<p role="status" className="v2-meta" style={{margin:0}}>Google Calendar 상태를 확인하는 중…</p>
   :permission.canCreate?<div className="v2-home-add"><EventEditor editor={{mode:"new",date:today}} source={source} onSaved={saved} onClose={()=>setAdding(false)} closeOnSave/></div>
   :<p className="v2-alert v2-alert-info" role="status" style={{margin:0}}>{permission.reason} <Link href="/settings#gcal-h">설정</Link></p>)}
  <HomeCalendar today={today} read={read}/>
 </section>;
}

/**
 * Today's Google Calendar events from the owner's cached read copy (GET /api/calendar/events, read-only).
 * All-day events are one group; timed events show only their time. Not connected / errors are stated, never shown as an
 * empty success.
 */
export default function HomeCalendar({today,read}:{today:string;read:HomeCalendarRead}) {
 const c=read.data?.connection;
 const events=(read.data?.events??[]).filter(e=>e.allDay?e.start<=today&&today<e.end:dayOf(e.start)===today);
 const allDay=events.filter(e=>e.allDay), timed=events.filter(e=>!e.allDay).sort((a,b)=>a.start.localeCompare(b.start));
 const shown=c&&['connected','cached'].includes(c.state);
 const synced=c?.lastSuccessAt?new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date(c.lastSuccessAt)):null;
 return <div className="v2-today" aria-label="오늘 Google 일정">
  <PrivateReadState read={read}/>
  {c&&!shown&&<p className="v2-meta v2-today-state">{c.state==='error'?<><span style={{color:'var(--v2-danger)'}}>Google Calendar 연결 확인 필요</span> · <Link href="/settings#gcal-h">설정</Link></>:c.state==='configured'?<>Google Calendar 첫 동기화 전 · <Link href="/settings#gcal-h">설정</Link></>:<>Google Calendar 연결 전 · <Link href="/settings#gcal-h">{c.configured?'연결하기':'설정 보기'}</Link></>}</p>}
  {shown&&<>
   {events.length===0&&<p className="v2-empty">오늘 일정이 없습니다.</p>}
   {allDay.length>0&&<div className="v2-today-allday"><span className="v2-today-label">종일</span><ul>{allDay.map(e=><li key={e.eventId}><Link href={`/calendar?date=${today}&view=day&event=${encodeURIComponent(e.eventId)}`}>{e.title||'(제목 없음)'}</Link></li>)}</ul></div>}
   {timed.length>0&&<ol className="v2-today-list">{timed.map(e=><li key={e.eventId}><Link href={`/calendar?date=${today}&view=day&event=${encodeURIComponent(e.eventId)}`} className="v2-today-item"><span className="v2-today-time v2-num">{hhmm(e.start)}</span><span className="v2-today-title">{e.title||'(제목 없음)'}</span></Link></li>)}</ol>}
   {(synced||c.source==='local_fixture')&&<p className="v2-meta v2-today-sync">{synced?`${synced} 동기화`:''}{c.source==='local_fixture'?' · 모의 데이터':''}</p>}
  </>}
 </div>;
}
