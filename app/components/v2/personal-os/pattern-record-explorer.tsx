"use client";
import {useEffect,useId,useRef,useState,type CSSProperties} from 'react';
import {ChevronLeft,ChevronRight,ArrowUpRight} from 'lucide-react';
import {useT} from '../settings/preferences';
import {patternPlayback} from '@/lib/ui/pattern-playback.mjs';
import {TARGET_RATE} from '@/lib/personal-os/thirty-days-insights.mjs';

type Day={date:string;day:number;done:number;eligible:number;rate:number|null;state:string};
const short=(date:string)=>`${Number(date.slice(5,7))}.${Number(date.slice(8,10))}`;
/** Inspect original observations without editing them. Native range owns touch and keyboard scrubbing. */
export default function PatternRecordExplorer({daily,movingAvg,onOpenDay}:{daily:Day[];movingAvg:{avg:number|null}[];onOpenDay?:(date:string)=>void}){
 const t=useT(),id=useId(),[picked,setPicked]=useState<string|null>(null),[inspecting,setInspecting]=useState(false);
 const plot=useRef<HTMLDivElement>(null),[width,setWidth]=useState(320);
 const drag=useRef<{id:number;x:number;y:number;index:number;width:number;lock:'x'|'y'|null}|null>(null);
 useEffect(()=>{const el=plot.current;if(!el)return;const resize=new ResizeObserver(entries=>{const w=entries[0]?.contentRect.width;if(w>0)setWidth(w);});resize.observe(el);return()=>resize.disconnect();},[]);
 if(!daily.length)return null;
 const initial=Math.max(0,daily.findLastIndex(d=>d.rate!==null)),found=daily.findIndex(d=>d.date===picked),index=found<0?initial:found,day=daily[index];
 const status=day.state==='future'?t('Upcoming','예정'):day.state==='today'?t('In progress','진행 중'):day.rate===null?t('No record','기록 없음'):`${day.rate}% · ${day.done}/${day.eligible}`;
 const left=(index+.5)/daily.length*100,playback=patternPlayback(daily,movingAvg.some(p=>p.avg!==null)),cursorX=width*left/100,bubbleX=Math.max(72,Math.min(width-72,cursorX));
 const pick=(n:number)=>{setInspecting(true);setPicked(daily[Math.max(0,Math.min(daily.length-1,n))].date);};
 return <div className="pattern-record-explorer" data-chart-scrub="" data-no-swipe="" data-selected-date={day.date}>
  <div className="pattern-record-readout">
   <button type="button" aria-label={t('Previous record','이전 기록')} disabled={index===0} onClick={()=>pick(index-1)}><ChevronLeft size={16}/></button>
   <button type="button" aria-label={t('Next record','다음 기록')} disabled={index===daily.length-1} onClick={()=>pick(index+1)}><ChevronRight size={16}/></button>
   {onOpenDay&&<button type="button" className="pattern-record-open" disabled={day.state==='future'} onClick={()=>onOpenDay(day.date)}>{t('Record','기록 보기')}<ArrowUpRight size={14}/></button>}
  </div>
  <div ref={plot} className="pattern-record-plot" data-inspecting={inspecting||undefined} style={{'--cursor-x':`${left}%`,'--history-end':`${playback.historyEnd}ms`,'--pattern-bar-duration':`${playback.duration}ms`,'--pattern-line-duration':`${playback.lineDuration}ms`,'--pattern-line-delay':`${playback.lineDelay}ms`} as CSSProperties}>
   <div className="pattern-record-aura" aria-hidden="true"/>
   <div className="v2-30d-bars" role="img" aria-label={t('Daily completion chart','날짜별 실천율 그래프')} style={{'--n':daily.length} as CSSProperties}>
    <span className="v2-30d-target" style={{bottom:`${TARGET_RATE}%`}} aria-hidden="true"><i>{TARGET_RATE}%</i></span>
    {daily.map((d,i)=><span key={d.date} className="v2-30d-bar" data-state={d.state} data-selected={i===index||undefined} data-level={d.rate===null?undefined:d.rate>=TARGET_RATE?'high':'low'} style={{'--h':d.rate===null?undefined:`${Math.max(d.rate,3)}%`,animationDelay:`${playback.delays[i]}ms`} as CSSProperties}>{daily.length<=10&&d.rate!==null&&<em>{d.rate}</em>}</span>)}
    {movingAvg.some(p=>p.avg!==null)&&<svg className="v2-30d-trendline" viewBox={`0 0 ${daily.length} 100`} preserveAspectRatio="none" aria-hidden="true"><polyline points={movingAvg.map((p,i)=>p.avg===null?null:`${i+.5},${100-p.avg}`).filter(Boolean).join(' ')} vectorEffect="non-scaling-stroke"/></svg>}
   </div>
   <div className="pattern-record-annotation">
    <svg className="pattern-record-tether" viewBox={`0 0 ${width} 16`} preserveAspectRatio="none" aria-hidden="true"><path d={`M ${bubbleX} 0 L ${cursorX} 16`}/></svg>
    <span className="pattern-record-cursor" aria-hidden="true"><span className="pattern-record-stem" style={{bottom:day.rate===null?(day.state==='today'?'10px':'0px'):`${day.rate}%`}}/>{day.rate!==null&&<i style={{bottom:`${day.rate}%`}}/>}</span>
    <output htmlFor={id} className="pattern-record-tooltip" style={{left:'clamp(72px, var(--cursor-x), calc(100% - 72px))'}}
     onPointerDown={e=>{if(!e.isPrimary||e.button!==0)return;drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,index,width:plot.current?.getBoundingClientRect().width??width,lock:null};}}
     onPointerMove={e=>{const g=drag.current;if(!g||g.id!==e.pointerId)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if(!g.lock&&(Math.abs(dx)>6||Math.abs(dy)>6)){g.lock=Math.abs(dx)>Math.abs(dy)*1.2?'x':'y';if(g.lock==='x')e.currentTarget.setPointerCapture(e.pointerId);}if(g.lock!=='x')return;e.preventDefault();pick(g.index+Math.round(dx/g.width*daily.length));}}
     onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}} onLostPointerCapture={e=>{if(e.target===e.currentTarget)drag.current=null;}}>
     <span className="v2-num">{short(day.date)} <small>· Day {day.day}</small></span><strong className="v2-num">{status}</strong>
    </output>
   </div>
   <input id={id} className="pattern-record-range" type="range" min={1} max={daily.length} step={1} value={index+1} aria-label={t('Explore daily records','일별 기록 탐색')} aria-valuetext={`${short(day.date)} · ${status}`} onChange={e=>pick(Number(e.target.value)-1)}/>
   <span className="pattern-record-focus" aria-hidden="true"/>
  </div>
 </div>;
}
