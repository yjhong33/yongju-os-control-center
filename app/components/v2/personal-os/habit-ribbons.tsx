"use client";
import {useEffect,useId,useRef} from 'react';
import {useT} from '../settings/preferences';
import {autoIconKey,ITEM_ICONS} from './item-icon';
type Habit={label:string;rate:number|null};
import {habitTrail,habitMarkerAt,RIBBON_VIEW as V} from '@/lib/ui/habit-ribbon.mjs';
const COLORS=[['#5a6251','#4a8c7b','#86c6b1'],['#625355','#997c76','#c3a494'],['#454e61','#517f98','#8bbbd2']];
const glyph=(label:string)=>ITEM_ICONS[autoIconKey(label)??'target'].icon;
/** Circular flight trails stop at each habit's actual completion; unknown space stays unpainted. */
export default function HabitRibbons({items}:{items:Habit[]}){
 const id=useId(),t=useT(),shown=items.slice(0,3),root=useRef<HTMLSpanElement>(null);
 // Each marker rides its band's flight. The band's CSS animation only exists once the band is rendered: in the 자리잡는
 // 습관 chapter the sheet's <dialog> opens after this effect (2026-12-09, owner: "띠만 움직이고 끝 아이콘은 그대로"), so the
 // markers sync now, again on the next frame, and whenever a band's flight (re)starts.
 useEffect(()=>{
  const el=root.current;if(!el)return;
  const made=new Map<HTMLElement,{flight:Animation;animation:Animation}>();
  const media=matchMedia('(prefers-reduced-motion: reduce)'),reduced=()=>media.matches||document.documentElement.dataset.motion==='reduce';
  const finish=()=>{if(reduced())for(const {animation} of made.values())animation.finish();};
  const sync=()=>{
   for(const marker of el.querySelectorAll<HTMLElement>('.habit-ribbon-marker')){
    const index=Number(marker.dataset.band),band=el.querySelectorAll('.habit-ribbon')[index],rate=Number(band?.getAttribute('data-habit-rate'));
    const flight=band?.getAnimations().find(a=>a.effect?.getComputedTiming().iterations!==Infinity);
    if(!flight||!Number.isFinite(rate)||rate<=0||made.get(marker)?.flight===flight)continue;
    made.get(marker)?.animation.cancel();
    const trail=habitTrail(rate,index),left=V.cx-V.radius+index*V.thickness,frames=Array.from({length:61},(_,step)=>{const point=habitMarkerAt(rate,index,left+(trail.endX-left)*step/60);return {left:`${point.x/V.width*100}%`,top:`${point.y/V.height*100}%`,offset:step/60};});
    const timing=flight.effect!.getTiming(),animation=marker.animate(frames,{duration:timing.duration,delay:timing.delay,easing:getComputedStyle(band).animationTimingFunction,fill:'both'});
    if(flight.currentTime!==null)animation.currentTime=flight.currentTime;if(flight.playState==='paused')animation.pause();made.set(marker,{flight,animation});
   }
   finish();
  };
  sync();const frame=requestAnimationFrame(sync);
  el.addEventListener('animationstart',sync);
  const settings=new MutationObserver(finish);settings.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});media.addEventListener('change',finish);
  return()=>{cancelAnimationFrame(frame);el.removeEventListener('animationstart',sync);settings.disconnect();media.removeEventListener('change',finish);for(const {animation} of made.values())animation.cancel();};
 },[items]);
 if(!shown.length)return <span className="insight-teaser-copy">{t('Your first small step','첫 실천을 기다려요')}</span>;
 return <span ref={root} className="habit-ribbons">
  <span className="habit-ribbons-plot"><svg preserveAspectRatio="none" viewBox={`0 0 ${V.width} ${V.height}`} role="img" aria-label={t('Habit completion, zero to one hundred percent','습관별 달성률, 0부터 100퍼센트')}>
   <defs>{shown.map((item,i)=>{const trail=habitTrail(item.rate,i);return <linearGradient key={i} id={`${id}-band-${i}`} gradientUnits="userSpaceOnUse" x1={trail.start} y1="0" x2={Math.max(trail.start+1,trail.endX)} y2="0"><stop stopColor="#101e24" stopOpacity=".3"/><stop offset=".38" stopColor={COLORS[i][0]} stopOpacity=".32"/><stop offset=".8" stopColor={COLORS[i][1]} stopOpacity=".78"/><stop offset="1" stopColor={COLORS[i][2]} stopOpacity=".98"/></linearGradient>;})}</defs>
   {shown.map((item,i)=><path key={`t${i}`} className="habit-ribbon-track" d={habitTrail(item.rate,i).track}/>)}
   {shown.map((item,i)=>{const trail=habitTrail(item.rate,i);return <g key={i} data-habit-rate={item.rate??undefined} data-end-x={trail.endX} data-mark-x={trail.x} className="habit-ribbon">
    {trail.surface&&<><path className="habit-ribbon-surface" d={trail.surface} fill={`url(#${id}-band-${i})`}/>{trail.contours.map((d,n)=><path key={n} d={d} className={n===0||n===4?'habit-ribbon-edge':'habit-ribbon-contour'}/>)}</>}
   </g>;})}
  </svg>
  {shown.map((item,i)=>{const trail=habitTrail(item.rate,i);if(!trail.known)return null;const Icon=glyph(item.label);return <i key={i} className="habit-ribbon-marker" data-band={i} aria-hidden="true" style={{left:`${trail.x/V.width*100}%`,top:`${trail.y/V.height*100}%`}}><Icon size={15} weight="light"/></i>;})}
  <span className="habit-ribbon-axis" aria-hidden="true">0%</span><span className="habit-ribbon-axis" aria-hidden="true">100%</span></span>
  <span className="habit-ribbon-labels">{shown.map((item,i)=>{const Icon=glyph(item.label);return <span key={i} data-band={i}><i aria-hidden="true"><Icon size={13} weight="light"/></i><span>{item.label}</span><b className="v2-num">{item.rate===null?'—':`${item.rate}%`}</b></span>;})}</span>
 </span>;
}
