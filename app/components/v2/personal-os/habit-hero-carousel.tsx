"use client";
import {useId,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {CalendarDays,Check,ChevronLeft,ChevronRight,MoveHorizontal} from "lucide-react";
import {addDays,diffDays} from "@/lib/personal-os/model.mjs";
import {useT} from "../settings/preferences";
import {useTabSwipe} from "../tab-swipe";

const short=(date:string)=>`${Number(date.slice(5,7))}.${Number(date.slice(8,10))}`;
export default function HabitHeroCarousel({children,startDate,endDate,today,byDate,sunday=false,onOpenDay,style}:{children:ReactNode;startDate:string;endDate:string;today:string;byDate:Record<string,string>;sunday?:boolean;onOpenDay:(date:string)=>void;style?:CSSProperties}) {
 const t=useT(),id=useId(),area=useRef<HTMLDivElement>(null),suppress=useRef(0);
 const [page,setPage]=useState(0),[selected,setSelected]=useState(today<startDate?startDate:today>endDate?endDate:today);
 const total=Math.max(1,diffDays(endDate,startDate)+1),windows=Math.ceil(total/30);
 const [windowIndex,setWindowIndex]=useState(()=>Math.min(windows-1,Math.max(0,Math.floor(diffDays(today,startDate)/30))));
 const start=addDays(startDate,windowIndex*30),end=addDays(start,29)<endDate?addDays(start,29):endDate;
 const dates=Array.from({length:diffDays(end,start)+1},(_,i)=>addDays(start,i));
 const weekday=new Date(start+'T00:00:00Z').getUTCDay(),offset=(weekday-(sunday?0:1)+7)%7;
 const weekdays=sunday?[t('Sun','일'),t('Mon','월'),t('Tue','화'),t('Wed','수'),t('Thu','목'),t('Fri','금'),t('Sat','토')]:[t('Mon','월'),t('Tue','화'),t('Wed','수'),t('Thu','목'),t('Fri','금'),t('Sat','토'),t('Sun','일')];
 const status=(date:string)=>date>today?'future':byDate[date]==='done'?'done':byDate[date]==='na'?'off':date===today?'today':byDate[date]==='missed'?'missed':'unknown';
 const statusLabel=(date:string)=>({future:t('Planned','예정'),done:t('Done','완료'),off:t('Rest day','쉬는 날'),today:t('Today','오늘'),missed:t('Missed','미완료'),unknown:t('No record','기록 없음')})[status(date)];
 const changeWindow=(next:number)=>{setWindowIndex(next);const first=addDays(startDate,next*30),last=addDays(first,29)<endDate?addDays(first,29):endDate;setSelected(today>=first&&today<=last?today:first);};
 const change=(next:number)=>{setPage(Math.max(0,Math.min(1,next)));};
 const swipe=useTabSwipe(area,true,dir=>{suppress.current=Date.now()+400;change(page+dir);},dir=>page+dir>=0&&page+dir<=1);
 return <section className="ii-strength ii-rise ii-hero-carousel" style={style} aria-label={t('Habit records and growth','습관 기록과 성장')}>
  <div ref={area} className="ii-hero-viewport" {...swipe} onClickCapture={event=>{if(Date.now()<suppress.current){event.preventDefault();event.stopPropagation();}}}>
   <div id={id+'-calendar'} role="tabpanel" aria-labelledby={id+'-tab-0'} aria-hidden={page!==0} inert={page!==0} className="ii-hero-page ii-history-page">
    <div className="ii-row" data-no-swipe=""><h2 className="ii-h"><CalendarDays size={17} aria-hidden="true"/>{t('30-day record','30일 기록')}</h2><span className="ii-meta v2-num">{short(start)}–{short(end)}</span></div>
    <div className="ii-history-window" data-no-swipe="">
     <button type="button" className="v2-icon-btn" disabled={windowIndex===0} aria-label={t('Previous 30 days','이전 30일')} onClick={()=>changeWindow(windowIndex-1)}><ChevronLeft size={17}/></button>
     <span className="ii-meta v2-num">{start.slice(0,4)}{start.slice(0,4)!==end.slice(0,4)?`–${end.slice(0,4)}`:''} · {windowIndex+1}/{windows}</span>
     <button type="button" className="v2-icon-btn" disabled={windowIndex===windows-1} aria-label={t('Next 30 days','다음 30일')} onClick={()=>changeWindow(windowIndex+1)}><ChevronRight size={17}/></button>
    </div>
    <div className="ii-history-weekdays" aria-hidden="true">{weekdays.map((day,i)=><span key={i}>{day}</span>)}</div>
    <div className="ii-history-calendar" role="group" aria-label={t('Daily records','날짜별 기록')}>
     {Array.from({length:offset},(_,i)=><span key={'blank'+i} aria-hidden="true"/>)}
     {dates.map(date=><button key={date} type="button" data-state={status(date)} data-today={date===today||undefined} aria-pressed={selected===date} disabled={date>today} aria-label={`${date} · ${statusLabel(date)}${date===today&&status(date)!=='today'?` · ${t('Today','오늘')}`:''}`} onClick={()=>{setSelected(date);onOpenDay(date);}}>
      <span>{Number(date.slice(8))}</span>{status(date)==='done'?<Check size={10} strokeWidth={3} aria-hidden="true"/>:status(date)==='missed'?<i aria-hidden="true">–</i>:null}
     </button>)}
    </div>
    <div className="ii-history-legend"><span data-state="done">● {t('Done','완료')}</span><span>○ {t('Missed','미완료')}</span><span>· {t('Planned / rest','예정·쉼')}</span></div>
    <p className="ii-history-selected v2-num" aria-live="polite">{short(selected)} · {statusLabel(selected)}</p>
   </div>
   <div id={id+'-growth'} role="tabpanel" aria-labelledby={id+'-tab-1'} aria-hidden={page!==1} inert={page!==1} className="ii-hero-page">{children}</div>
  </div>
  <div className="ii-hero-tabs" role="tablist" aria-label={t('Record or growth','기록·성장 보기')} onKeyDown={event=>{const next=event.key==='ArrowRight'?1:event.key==='ArrowLeft'?0:event.key==='Home'?0:event.key==='End'?1:null;if(next!==null){event.preventDefault();change(next);document.getElementById(id+'-tab-'+next)?.focus();}}}>
   {[t('30-day record','30일 기록'),t('Growth stage','성장 단계')].map((label,i)=><button key={i} type="button" role="tab" id={id+'-tab-'+i} aria-selected={page===i} aria-controls={id+(i===0?'-calendar':'-growth')} tabIndex={page===i?0:-1} onClick={()=>change(i)}>{label}</button>)}
  </div>
  <div className="ii-hero-indicator" role="group" aria-label={t('Page','페이지')}>{[t('Record view','기록 화면'),t('Growth view','성장 화면')].map((label,i)=><button type="button" key={i} aria-label={label} aria-current={page===i?'true':undefined} onClick={()=>change(i)}><i data-active={page===i||undefined}/></button>)}</div>
  <span className="ii-hero-hint"><MoveHorizontal size={13} aria-hidden="true"/>{page===0?t('Swipe left for growth','왼쪽으로 밀어 성장 보기'):t('Swipe right for records','오른쪽으로 밀어 기록 보기')}</span>
 </section>;
}
