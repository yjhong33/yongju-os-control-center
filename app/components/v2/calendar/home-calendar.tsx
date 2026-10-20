"use client";
import Link from "next/link";
import {PrivateReadState} from "../private-read";
import type {GoogleEvent} from "./calendar-view";

export type HomeCalendarRead = {data:{connection:{state:string;configured:boolean;lastSuccessAt:number|string|null;source?:string};events:GoogleEvent[]}|null;error:number|null;loading:boolean;retry:()=>void};
const hhmm=(iso:string)=>new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date(iso));
const dayOf=(iso:string)=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul"}).format(new Date(iso));

/**
 * 오늘 일정: today's Google Calendar events from the owner's cached read copy (GET /api/calendar/events, read-only).
 * All-day events are one group; timed events show only their time. App dates (goal/review) are not mixed in — they are
 * to-dos and appear under "지금 할 일". Not connected / errors are stated, never shown as an empty success.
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
