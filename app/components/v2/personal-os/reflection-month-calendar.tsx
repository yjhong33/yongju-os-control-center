"use client";
import {useEffect,useRef,useState,type KeyboardEvent,type PointerEvent} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {usePrefs,useT} from '../settings/preferences';
const monthShift=(month:string,delta:number)=>new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5))-1+delta,1)).toISOString().slice(0,7);
const shift=(date:string,n:number)=>new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10);
export default function ReflectionMonthCalendar({start,end,today,dates,selected,onSelect,onOpenDate,disabled=false}:{start:string;end:string;today:string;dates:Set<string>;selected:string|null;onSelect:(date:string|null)=>void;onOpenDate?:(date:string)=>void;disabled?:boolean}){
 const t=useT(),prefs=usePrefs(),max=end<today?end:today,anchor=today<start?start:today>end?end:today;
 const [month,setMonth]=useState(anchor.slice(0,7)),[focusDate,setFocusDate]=useState(anchor),root=useRef<HTMLDivElement|null>(null);
 const firstMonth=start.slice(0,7),lastMonth=(max<start?start:max).slice(0,7),weekdayOffset=prefs.weekStart==='mon'?1:0;
 useEffect(()=>{if(selected){setMonth(selected.slice(0,7));setFocusDate(selected);}},[selected]);
 const year=Number(month.slice(0,4)),index=Number(month.slice(5))-1,days=new Date(Date.UTC(year,index+1,0)).getUTCDate(),leading=(new Date(Date.UTC(year,index,1)).getUTCDay()-weekdayOffset+7)%7;
 const monthLabel=new Intl.DateTimeFormat(t('en-US','ko-KR'),{year:'numeric',month:'long',timeZone:'UTC'}).format(new Date(month+'-01T00:00:00Z'));
 const fullDate=(date:string)=>new Intl.DateTimeFormat(t('en-US','ko-KR'),{year:'numeric',month:'long',day:'numeric',weekday:'long',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
 const move=(delta:number)=>{const next=monthShift(month,delta);if(disabled||next<firstMonth||next>lastMonth)return;setMonth(next);setFocusDate(next+'-01'<start?start:next+'-01');};
 // Only claim horizontal drags; native vertical scrolling and pinch zoom remain available.
 const swipe=useRef<{id:number;x:number;y:number;axis:'pending'|'x'|'y'}|null>(null),suppressClick=useRef(false);
 const swipeStart=(event:PointerEvent<HTMLDivElement>)=>{
  if(!event.isPrimary){swipe.current=null;return;}
  suppressClick.current=false;
  if(disabled||event.button!==0)return;
  swipe.current={id:event.pointerId,x:event.clientX,y:event.clientY,axis:'pending'};
 };
 const swipeMove=(event:PointerEvent<HTMLDivElement>)=>{
  const g=swipe.current;if(!g||g.id!==event.pointerId||g.axis!=='pending')return;
  const dx=Math.abs(event.clientX-g.x),dy=Math.abs(event.clientY-g.y);
  if(Math.max(dx,dy)<12)return;
  if(dy>=dx){g.axis='y';return;}
  if(dx>dy*1.3){g.axis='x';suppressClick.current=true;event.currentTarget.setPointerCapture(event.pointerId);}
 };
 const swipeEnd=(event:PointerEvent<HTMLDivElement>)=>{
  const g=swipe.current;if(!g||g.id!==event.pointerId)return;swipe.current=null;
  const dx=event.clientX-g.x,dy=event.clientY-g.y;
  if(g.axis==='x'&&Math.abs(dx)>=44&&Math.abs(dx)>Math.abs(dy)*1.3)move(dx<0?1:-1);
 };
 const keyboard=(event:KeyboardEvent<HTMLButtonElement>,date:string)=>{
  let next:string;const weekIndex=(new Date(date+'T00:00:00Z').getUTCDay()-weekdayOffset+7)%7;
  if(event.key==='ArrowLeft')next=shift(date,-1);else if(event.key==='ArrowRight')next=shift(date,1);else if(event.key==='ArrowUp')next=shift(date,-7);else if(event.key==='ArrowDown')next=shift(date,7);else if(event.key==='Home')next=shift(date,-weekIndex);else if(event.key==='End')next=shift(date,6-weekIndex);else return;
  event.preventDefault();if(next<start||next>max||disabled)return;setMonth(next.slice(0,7));setFocusDate(next);requestAnimationFrame(()=>root.current?.querySelector<HTMLButtonElement>(`[data-reflection-date="${next}"]`)?.focus());
 };
 const weekdays=prefs.weekStart==='mon'?t(['M','T','W','T','F','S','S'].join(','),'월,화,수,목,금,토,일').split(','):t('S,M,T,W,T,F,S','일,월,화,수,목,금,토').split(',');
 return <div ref={root} className="reflection-month" data-month={month} aria-label={t('Reflection calendar','회고 달력')} data-no-swipe="true">
  <div className="reflection-month-head"><span className="v2-num" aria-live="polite">{monthLabel}</span><div><button type="button" className="v2-icon-btn" aria-label={t('Previous month','이전 달')} disabled={disabled||month<=firstMonth} onClick={()=>move(-1)}><ChevronLeft size={16}/></button><button type="button" className="v2-icon-btn" aria-label={t('Next month','다음 달')} disabled={disabled||month>=lastMonth} onClick={()=>move(1)}><ChevronRight size={16}/></button></div></div>
  <div className="reflection-month-days" onPointerDown={swipeStart} onPointerMove={swipeMove} onPointerUp={swipeEnd} onPointerCancel={()=>{swipe.current=null;}} onLostPointerCapture={event=>{if(event.target===event.currentTarget)swipe.current=null;}} onClickCapture={event=>{if(suppressClick.current&&event.detail!==0){event.preventDefault();event.stopPropagation();suppressClick.current=false;}}}>
  <div className="reflection-month-weekdays" aria-hidden="true">{weekdays.map((day,i)=><span key={i}>{day}</span>)}</div>
  <div className="reflection-month-grid" role="group" aria-label={monthLabel}>
   {Array.from({length:leading},(_,i)=><span key={`blank-${i}`} aria-hidden="true"/>)}
   {Array.from({length:days},(_,i)=>{const date=`${month}-${String(i+1).padStart(2,'0')}`,hasNote=dates.has(date);return <button type="button" key={date} data-reflection-date={date} data-has-note={hasNote||undefined} aria-current={date===today?'date':undefined} aria-pressed={selected===date} aria-label={`${fullDate(date)}${hasNote?t(' · Reflection recorded',' · 회고 있음'):''}`} disabled={disabled||date<start||date>max} tabIndex={date===focusDate?0:-1} onFocus={()=>setFocusDate(date)} onKeyDown={e=>keyboard(e,date)} onClick={()=>onSelect(date)}><span className="v2-num">{i+1}</span>{hasNote&&<i aria-hidden="true"/>}</button>;})}
  </div>
  </div>
  {selected&&<div className="reflection-month-selection"><button type="button" className="v2-link-btn reflection-month-date-link v2-num" disabled={disabled||!onOpenDate} aria-label={t(`View ${fullDate(selected)} record`,`${fullDate(selected)} 기록 보기`)} onClick={()=>onOpenDate?.(selected)}>{fullDate(selected)}</button><button type="button" className="v2-link-btn" disabled={disabled} onClick={()=>onSelect(null)}>{t('All entries','전체 회고')}</button></div>}
 </div>;
}
