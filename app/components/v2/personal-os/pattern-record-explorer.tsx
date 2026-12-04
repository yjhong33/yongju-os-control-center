"use client";
import {useId,useState,type CSSProperties} from 'react';
import {ChevronLeft,ChevronRight,ArrowUpRight} from 'lucide-react';
import {useT} from '../settings/preferences';
import {TARGET_RATE} from '@/lib/personal-os/thirty-days-insights.mjs';

type Day={date:string;day:number;done:number;eligible:number;rate:number|null;state:string};
const short=(date:string)=>`${Number(date.slice(5,7))}.${Number(date.slice(8,10))}`;
/** Inspect original observations without editing them. Native range owns touch and keyboard scrubbing. */
export default function PatternRecordExplorer({daily,movingAvg,onOpenDay}:{daily:Day[];movingAvg:{avg:number|null}[];onOpenDay?:(date:string)=>void}){
 const t=useT(),id=useId(),[picked,setPicked]=useState<string|null>(null);
 if(!daily.length)return null;
 const initial=Math.max(0,daily.findLastIndex(d=>d.rate!==null)),found=daily.findIndex(d=>d.date===picked),index=found<0?initial:found,day=daily[index];
 const status=day.state==='future'?t('Upcoming','예정'):day.state==='today'?t('In progress','진행 중'):day.rate===null?t('No record','기록 없음'):`${day.rate}% · ${day.done}/${day.eligible}`;
 const left=(index+.5)/daily.length*100;
 const pick=(n:number)=>setPicked(daily[Math.max(0,Math.min(daily.length-1,n))].date);
 return <div className="pattern-record-explorer" data-chart-scrub="" data-no-swipe="" data-selected-date={day.date}>
  <div className="pattern-record-readout">
   <button type="button" aria-label={t('Previous record','이전 기록')} disabled={index===0} onClick={()=>pick(index-1)}><ChevronLeft size={16}/></button>
   <output htmlFor={id}><span className="v2-num">{short(day.date)} <small>· Day {day.day}</small></span><strong className="v2-num">{status}</strong></output>
   <button type="button" aria-label={t('Next record','다음 기록')} disabled={index===daily.length-1} onClick={()=>pick(index+1)}><ChevronRight size={16}/></button>
   {onOpenDay&&<button type="button" className="pattern-record-open" disabled={day.state==='future'} onClick={()=>onOpenDay(day.date)}>{t('Record','기록 보기')}<ArrowUpRight size={14}/></button>}
  </div>
  <div className="pattern-record-plot" style={{'--cursor-x':`${left}%`} as CSSProperties}>
   <div className="pattern-record-aura" aria-hidden="true"/>
   <div className="v2-30d-bars" role="img" aria-label={t('Daily completion chart','날짜별 실천율 그래프')} style={{'--n':daily.length} as CSSProperties}>
    <span className="v2-30d-target" style={{bottom:`${TARGET_RATE}%`}} aria-hidden="true"><i>{TARGET_RATE}%</i></span>
    {daily.map((d,i)=><span key={d.date} className="v2-30d-bar" data-state={d.state} data-selected={i===index||undefined} data-level={d.rate===null?undefined:d.rate>=TARGET_RATE?'high':'low'} style={{'--h':d.rate===null?undefined:`${Math.max(d.rate,3)}%`,animationDelay:`${i*Math.min(65,1400/daily.length)}ms`} as CSSProperties}>{daily.length<=10&&d.rate!==null&&<em>{d.rate}</em>}</span>)}
    {movingAvg.some(p=>p.avg!==null)&&<svg className="v2-30d-trendline" viewBox={`0 0 ${daily.length} 100`} preserveAspectRatio="none" aria-hidden="true"><polyline points={movingAvg.map((p,i)=>p.avg===null?null:`${i+.5},${100-p.avg}`).filter(Boolean).join(' ')} vectorEffect="non-scaling-stroke"/></svg>}
   </div>
   <span className="pattern-record-cursor" aria-hidden="true">{day.rate!==null&&<i style={{bottom:`${day.rate}%`}}/>}</span>
   <input id={id} className="pattern-record-range" type="range" min={1} max={daily.length} step={1} value={index+1} aria-label={t('Explore daily records','일별 기록 탐색')} aria-valuetext={`${short(day.date)} · ${status}`} onChange={e=>pick(Number(e.target.value)-1)}/>
   <span className="pattern-record-focus" aria-hidden="true"/>
  </div>
 </div>;
}
