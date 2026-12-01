"use client";
import {useId,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {CalendarDays,ChevronLeft,ChevronRight} from "lucide-react";
import {useT} from "../settings/preferences";
import {useTabSwipe} from "../tab-swipe";

const short=(date:string)=>`${Number(date.slice(5,7))}.${Number(date.slice(8,10))}`;
export default function HabitHeroCarousel({children,startDate,endDate,today,byDate,sunday=false,onOpenDay,style}:{children:ReactNode;startDate:string;endDate:string;today:string;byDate:Record<string,string>;sunday?:boolean;onOpenDay:(date:string)=>void;style?:CSSProperties}) {
 const t=useT(),id=useId(),area=useRef<HTMLDivElement>(null),suppress=useRef(0);
 const [page,setPage]=useState(0),[selected,setSelected]=useState(today<startDate?startDate:today>endDate?endDate:today);
 const initial=today<startDate?startDate:today>endDate?endDate:today;
 const [month,setMonth]=useState(()=>initial.slice(0,7));
 const [year,monthNumber]=month.split('-').map(Number);
 const first=`${month}-01`,count=new Date(Date.UTC(year,monthNumber,0)).getUTCDate();
 const dates=Array.from({length:count},(_,i)=>`${month}-${String(i+1).padStart(2,'0')}`);
 const weekday=new Date(first+'T00:00:00Z').getUTCDay(),offset=(weekday-(sunday?0:1)+7)%7;
 const goMonth=(direction:number)=>setMonth(new Date(Date.UTC(year,monthNumber-1+direction,1)).toISOString().slice(0,7));
 const weekdays=sunday?[t('Sun','일'),t('Mon','월'),t('Tue','화'),t('Wed','수'),t('Thu','목'),t('Fri','금'),t('Sat','토')]:[t('Mon','월'),t('Tue','화'),t('Wed','수'),t('Thu','목'),t('Fri','금'),t('Sat','토'),t('Sun','일')];
 const status=(date:string)=>date>today?'future':byDate[date]==='done'?'done':byDate[date]==='na'?'off':date===today?'today':byDate[date]==='missed'?'missed':'unknown';
 const statusLabel=(date:string)=>({future:t('Planned','예정'),done:t('Done','완료'),off:t('Rest day','쉬는 날'),today:t('Today','오늘'),missed:t('Missed','미완료'),unknown:t('No record','기록 없음')})[status(date)];
 const change=(next:number)=>{setPage(Math.max(0,Math.min(1,next)));};
 const swipe=useTabSwipe(area,true,dir=>{suppress.current=Date.now()+400;change(page+dir);},dir=>page+dir>=0&&page+dir<=1);
 return <section className="ii-strength ii-rise ii-hero-carousel" data-page={page===1?"growth":"calendar"} style={style} aria-label={t('Habit records and growth','습관 기록과 성장')}>
  <div ref={area} className="ii-hero-viewport" {...swipe} onClickCapture={event=>{if(Date.now()<suppress.current){event.preventDefault();event.stopPropagation();}}}>
   <div id={id+'-calendar'} role="tabpanel" aria-labelledby={id+'-tab-0'} aria-hidden={page!==0} inert={page!==0} className="ii-hero-page ii-history-page">
    <div className="ii-row" data-no-swipe=""><div className="ii-history-heading"><h2 className="ii-h"><span className="v2-30d-ico" data-tone="blue"><CalendarDays size={15} aria-hidden="true"/></span>{t('Calendar','달력')}</h2><span className="ii-meta v2-num">{short(startDate)}–{short(endDate)}</span></div><span className="v2-30d-scale ii-history-scale" aria-label={t('Missed / done','미완료·완료')}><i data-rate="low"/><i data-rate="high"/></span></div>
    <div className="v2-30d-month">
     <div className="v2-30d-month-head" data-no-swipe="">
      <button type="button" className="v2-30d-month-arrow" disabled={month<=startDate.slice(0,7)} aria-label={t('Previous month','이전 달')} onClick={()=>goMonth(-1)}><ChevronLeft size={17} aria-hidden="true"/></button>
      <span className="v2-30d-month-title v2-num" aria-live="polite">{t(new Intl.DateTimeFormat('en',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(first+'T00:00:00Z')),`${year}년 ${monthNumber}월`)}</span>
      <button type="button" className="v2-30d-month-arrow" disabled={month>=endDate.slice(0,7)} aria-label={t('Next month','다음 달')} onClick={()=>goMonth(1)}><ChevronRight size={17} aria-hidden="true"/></button>
     </div>
     <div className="v2-30d-weekdays ii-history-weekdays" aria-hidden="true">{weekdays.map((day,i)=><span key={i}>{day}</span>)}</div>
     <div className="v2-30d-calendar-grid ii-history-calendar" role="group" aria-label={t('Daily records','날짜별 기록')}>
      {Array.from({length:offset},(_,i)=><span key={'blank'+i} aria-hidden="true"/>)}
      {dates.map(date=>date<startDate||date>endDate?<span key={date} className="v2-30d-calendar-day v2-num" data-outside="" aria-hidden="true">{Number(date.slice(8))}</span>:<button key={date} type="button" className="v2-30d-calendar-day v2-num" data-state={status(date)} data-rate={status(date)==='done'?'high':status(date)==='missed'?'low':'none'} data-today={date===today||undefined} data-selected={selected===date||undefined} aria-pressed={selected===date} disabled={date>today} aria-label={`${date} · ${statusLabel(date)}${date===today&&status(date)!=='today'?` · ${t('Today','오늘')}`:''}`} onClick={()=>{setSelected(date);onOpenDay(date);}}>{Number(date.slice(8))}</button>)}
     </div>
    </div>
   </div>
   <div id={id+'-growth'} role="tabpanel" aria-labelledby={id+'-tab-1'} aria-hidden={page!==1} inert={page!==1} className="ii-hero-page">{children}</div>
  </div>
  <div className="ii-hero-nav"><div className="ii-hero-tabs" role="tablist" aria-label={t('Record or growth','기록·성장 보기')} onKeyDown={event=>{const next=event.key==='ArrowRight'?1:event.key==='ArrowLeft'?0:event.key==='Home'?0:event.key==='End'?1:null;if(next!==null){event.preventDefault();change(next);document.getElementById(id+'-tab-'+next)?.focus();}}}>
   {[t('Monthly record','월간 기록'),t('Growth stage','성장 단계')].map((label,i)=><button key={i} type="button" role="tab" id={id+'-tab-'+i} aria-selected={page===i} aria-controls={id+(i===0?'-calendar':'-growth')} tabIndex={page===i?0:-1} aria-label={label} onClick={()=>change(i)}>{i===0?t('Record','기록'):t('Growth','성장')}</button>)}
  </div>
  <div className="ii-hero-indicator" role="group" aria-label={t('Page','페이지')}>{[t('Record view','기록 화면'),t('Growth view','성장 화면')].map((label,i)=><button type="button" key={i} aria-label={label} aria-current={page===i?'true':undefined} onClick={()=>change(i)}><i data-active={page===i||undefined}/></button>)}</div>
  </div>
 </section>;
}
