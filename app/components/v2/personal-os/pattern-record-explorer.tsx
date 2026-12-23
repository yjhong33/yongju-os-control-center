"use client";
import {useEffect,useLayoutEffect,useId,useMemo,useRef,useState,type CSSProperties,type PointerEvent,type ReactNode} from 'react';
import {ArrowUpRight} from 'lucide-react';
import {useT} from '../settings/preferences';
import {patternPlayback} from '@/lib/ui/pattern-playback.mjs';
import {TARGET_RATE} from '@/lib/personal-os/thirty-days-insights.mjs';

const TOOLTIP_WIDTH=128,TOOLTIP_HEIGHT=52,PLOT_HEADROOM=66;
type Day={date:string;day:number;done:number;eligible:number;rate:number|null;state:string};
const dateObject=(date:string)=>new Date(`${date}T12:00:00Z`);
const short=(date:string)=>`${Number(date.slice(5,7))}.${Number(date.slice(8,10))}`;
/** The plot owns touch/mouse inspection; the native range retains keyboard and assistive access. */
export default function PatternRecordExplorer({daily,movingAvg,onOpenDay,children}:{daily:Day[];movingAvg:{avg:number|null}[];onOpenDay?:(date:string)=>void;children?:ReactNode}){
 const t=useT(),id=useId(),[picked,setPicked]=useState<string|null>(null),[inspecting,setInspecting]=useState(false);
 const plot=useRef<HTMLDivElement>(null),rail=useRef<HTMLDivElement>(null),[size,setSize]=useState({width:320,height:198});
 const found=daily.findIndex(d=>d.date===picked),selectedIndex=found<0?(daily.findIndex(d=>d.state==='today')>=0?daily.findIndex(d=>d.state==='today'):Math.max(0,daily.findLastIndex(d=>d.rate!==null))):found;
 const locale=t('en-US','ko-KR'),labels=useMemo(()=>{const month=new Intl.DateTimeFormat(locale,{year:'numeric',month:'long',timeZone:'UTC'}),full=new Intl.DateTimeFormat(locale,{month:'long',day:'numeric',weekday:'long',timeZone:'UTC'}),weekday=new Intl.DateTimeFormat(locale,{weekday:'long',timeZone:'UTC'}),narrow=new Intl.DateTimeFormat(locale,{weekday:'narrow',timeZone:'UTC'});return daily.map(d=>{const date=dateObject(d.date);return {month:month.format(date),full:full.format(date),weekday:weekday.format(date),narrow:narrow.format(date)};});},[daily,locale]);
 const railPlaced=useRef(false);
 useLayoutEffect(()=>{
  const el=rail.current;if(!el)return;
  const center=(resize=false)=>{const button=el.querySelector<HTMLElement>('[aria-pressed="true"]');if(!button)return;const r=el.getBoundingClientRect(),b=button.getBoundingClientRect();if(!r.width||!el.clientWidth)return;const scale=r.width/el.clientWidth,reduce=document.documentElement.dataset.motion==='reduce'||matchMedia('(prefers-reduced-motion: reduce)').matches;
   const left=el.scrollLeft+(b.left-r.left+b.width/2-r.width/2)/scale;
   el.scrollTo({left:Math.max(0,Math.min(el.scrollWidth-el.clientWidth,left)),behavior:!railPlaced.current||resize||reduce?'instant':'smooth'});railPlaced.current=true;
  };
  center();const observer=new ResizeObserver(()=>center(true));observer.observe(el);return()=>observer.disconnect();
 },[selectedIndex,daily]);

 const drag=useRef<{id:number;x:number;y:number;index:number;width:number;tooltip:boolean;lock:'x'|'y'|null}|null>(null);
 useLayoutEffect(()=>{const el=plot.current;if(!el)return;const measure=(width:number)=>{if(width>0)setSize({width,height:el.offsetHeight});};measure(parseFloat(getComputedStyle(el).width));const resize=new ResizeObserver(entries=>measure(entries[0]?.contentRect.width??0));resize.observe(el);return()=>resize.disconnect();},[]);
 if(!daily.length)return null;
 const index=selectedIndex,day=daily[index];
 const status=day.state==='future'?t('Upcoming','예정'):day.state==='today'?t('In progress','진행 중'):day.rate===null?t('No record','기록 없음'):`${day.rate}% · ${day.done}/${day.eligible}`;
 const {width,height}=size;
 const left=(index+.5)/daily.length*100,playback=patternPlayback(daily,movingAvg.some(p=>p.avg!==null)),cursorX=width*left/100,bubbleX=Math.max(TOOLTIP_WIDTH/2,Math.min(width-TOOLTIP_WIDTH/2,cursorX));
 const pick=(n:number)=>{setInspecting(true);setPicked(daily[Math.max(0,Math.min(daily.length-1,n))].date);};
 const startInspect=(e:PointerEvent<HTMLDivElement>)=>{if(!e.isPrimary||e.button!==0)return;drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,index,width:e.currentTarget.getBoundingClientRect().width,tooltip:Boolean((e.target as Element).closest('.pattern-record-tooltip')),lock:null};};
 const moveInspect=(e:PointerEvent<HTMLDivElement>)=>{const g=drag.current;if(!g||g.id!==e.pointerId)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if(!g.lock&&(Math.abs(dx)>6||Math.abs(dy)>6)){g.lock=Math.abs(dx)>Math.abs(dy)*1.2?'x':'y';if(g.lock==='x')e.currentTarget.setPointerCapture(e.pointerId);}if(g.lock!=='x')return;e.preventDefault();pick(g.index+Math.round(dx/g.width*daily.length));};
 const endInspect=(e:PointerEvent<HTMLDivElement>)=>{const g=drag.current;if(!g||g.id!==e.pointerId)return;drag.current=null;if(g.lock==='x'){e.preventDefault();pick(g.index+Math.round((e.clientX-g.x)/g.width*daily.length));}else if(!g.lock&&!g.tooltip){const rect=e.currentTarget.getBoundingClientRect();pick(Math.floor((e.clientX-rect.left)/rect.width*daily.length));}};
 return <div className="pattern-record-explorer" data-chart-scrub="" data-no-swipe="" data-selected-date={day.date}>
  <div className="pattern-record-date-head">
   <span>{labels[index].month}</span>
   {daily.some(d=>d.state==='today')&&<button type="button" onClick={()=>pick(daily.findIndex(d=>d.state==='today'))}>{t('Today','오늘')}</button>}
  </div>
  <div ref={rail} className="pattern-record-dates" role="group" aria-label={t('Select a date','날짜 선택')}>
   {daily.map((d,i)=><button key={d.date} type="button" data-state={d.state} aria-pressed={i===index} aria-label={labels[i].full} style={{'--date-order':Math.min(i,6)} as CSSProperties} onClick={()=>pick(i)}>
    <small>{labels[i].narrow}</small><span>{Number(d.date.slice(8,10))}</span>
   </button>)}
  </div>
  <div ref={plot} className="pattern-record-plot" data-inspecting={inspecting||undefined} onPointerDown={startInspect} onPointerMove={moveInspect} onPointerUp={endInspect} onPointerCancel={()=>{drag.current=null;}} onLostPointerCapture={e=>{if(e.target===e.currentTarget)drag.current=null;}} style={{'--tooltip-width':`${TOOLTIP_WIDTH}px`,'--tooltip-height':`${TOOLTIP_HEIGHT}px`,'--plot-headroom':`${PLOT_HEADROOM}px`,'--cursor-x':`${left}%`,'--history-end':`${playback.historyEnd}ms`,'--pattern-bar-duration':`${playback.duration}ms`,'--pattern-line-duration':`${playback.lineDuration}ms`,'--pattern-line-delay':`${playback.lineDelay}ms`} as CSSProperties}>
   <div className="pattern-record-aura" aria-hidden="true"/>
   <div className="v2-30d-bars" role="img" aria-label={t('Daily completion chart','날짜별 실천율 그래프')} style={{'--n':daily.length} as CSSProperties}>
    {[0,50,100].map(value=><span key={value} className="pattern-record-grid" style={{bottom:`${value}%`}} aria-hidden="true"><i>{value}%</i></span>)}
    <span className="v2-30d-target" style={{bottom:`${TARGET_RATE}%`}} aria-hidden="true"><i>{TARGET_RATE}%</i></span>
    {daily.map((d,i)=><span key={d.date} className="v2-30d-bar" data-state={d.state} data-selected={i===index||undefined} data-level={d.rate===null?undefined:d.rate>=TARGET_RATE?'high':'low'} style={{'--h':d.rate===null?undefined:`${Math.max(d.rate,3)}%`,animationDelay:`${playback.delays[i]}ms`} as CSSProperties}>{daily.length<=10&&d.rate!==null&&<em>{d.rate}</em>}</span>)}
    {movingAvg.some(p=>p.avg!==null)&&<svg className="v2-30d-trendline" viewBox={`0 0 ${daily.length} 100`} preserveAspectRatio="none" aria-hidden="true"><polyline points={movingAvg.map((p,i)=>p.avg===null?null:`${i+.5},${100-p.avg}`).filter(Boolean).join(' ')} vectorEffect="non-scaling-stroke"/></svg>}
   </div>
   <div className="pattern-record-annotation">
    <svg className="pattern-record-tether" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true"><path d={`M ${bubbleX} ${TOOLTIP_HEIGHT} L ${cursorX} ${PLOT_HEADROOM} V ${height}`}/></svg>
    <span className="pattern-record-cursor" aria-hidden="true">{day.rate!==null&&<i style={{bottom:`${day.rate}%`}}/>}</span>
    <output htmlFor={id} className="pattern-record-tooltip" style={{left:'clamp(calc(var(--tooltip-width) / 2), var(--cursor-x), calc(100% - var(--tooltip-width) / 2))'}}>
     <span className="v2-num">{short(day.date)} · {labels[index].weekday}</span>
     <strong className="v2-num">{day.rate===null?status:`${day.rate}%`}{day.rate!==null&&<small>{day.done}/{day.eligible}{t(' kept','회')}</small>}</strong>
    </output>
   </div>
   <input id={id} className="pattern-record-range" type="range" min={1} max={daily.length} step={1} value={index+1} aria-label={t('Explore daily records','일별 기록 탐색')} aria-valuetext={`${short(day.date)} · ${status}`} onChange={e=>pick(Number(e.target.value)-1)}/>
   <span className="pattern-record-focus" aria-hidden="true"/>
  </div>
  <div className="v2-30d-axis pattern-record-axis v2-num" aria-hidden="true">{[...new Set([0,Math.floor((daily.length-1)/3),Math.floor((daily.length-1)*2/3),daily.length-1])].map(i=><span key={daily[i].date}>{short(daily[i].date)}</span>)}</div>
  {children}
  <div className="pattern-record-readout"><p className="v2-30d-legend"><i className="v2-30d-legend-line" aria-hidden="true"/>{t(`3-day average · Target ${TARGET_RATE}%`, `3일 평균 · 목표 ${TARGET_RATE}%`)}</p>{onOpenDay&&<button type="button" className="pattern-record-open" disabled={day.state==='future'} onClick={()=>onOpenDay(day.date)}>{t('Record','기록 보기')}<ArrowUpRight size={14}/></button>}</div>
 </div>;
}
