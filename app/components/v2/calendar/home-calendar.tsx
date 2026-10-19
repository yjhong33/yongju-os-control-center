"use client";
import Link from "next/link";
import {usePrivateRead,PrivateReadState} from "../private-read";
import type {GoogleEvent} from "./calendar-view";
import {addDays} from "@/lib/integrations/calendar.mjs";
/** Cached owner-scoped read only; no automatic remote synchronization or writes. */
export default function HomeCalendar({today}:{today:string}) {
 const read=usePrivateRead<{connection:{state:string;configured:boolean;lastSuccessAt:number|null;source?:string};events:GoogleEvent[]}>(`/api/calendar/events?from=${today}&to=${addDays(today,1)}`);
 const c=read.data?.connection;
 return <div aria-label="Google 일정"><PrivateReadState read={read}/>{c&&<>
  <p className="v2-meta">Google Calendar · {c.state==='not_connected'?<Link href="/settings">{c.configured?'연결 동의 필요':'서버 설정 전'}</Link>:c.state==='configured'?<Link href="/settings">첫 수동 동기화 필요</Link>:c.state==='error'?<Link href="/settings">연결 확인 필요</Link>:'읽기 전용 조회 사본'}{c.lastSuccessAt?' · '+new Date(c.lastSuccessAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):''}{c.source==='local_fixture'?' · 모의 데이터':''}</p>
  {read.data!.events.map(e=><p key={e.eventId} className="v2-text"><Link href="/calendar">{e.allDay?'종일':new Date(e.start).toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit'})} · {e.title||'(제목 없음)'}</Link></p>)}
  {['connected','cached'].includes(c.state)&&!read.data!.events.length&&<p className="v2-meta">조회 사본에 오늘 Google 일정이 없습니다. 설정에서 수동 동기화할 수 있습니다.</p>}
 </>}</div>;
}
