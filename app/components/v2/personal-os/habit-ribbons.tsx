"use client";
import {useEffect,useId,useRef} from 'react';
import {useT} from '../settings/preferences';
import {autoIconKey,ITEM_ICONS} from './item-icon';
type Habit={label:string;rate:number|null};
import {habitTrail,RIBBON_VIEW as V} from '@/lib/ui/habit-ribbon.mjs';
const COLORS=[['#5a6251','#4a8c7b','#86c6b1'],['#625355','#997c76','#c3a494'],['#454e61','#517f98','#8bbbd2']];
const glyph=(label:string)=>ITEM_ICONS[autoIconKey(label)??'target'].icon;
/** Circular flight trails stop at each habit's actual completion; unknown space stays unpainted. */
export default function HabitRibbons({items}:{items:Habit[]}){
 const id=useId(),t=useT(),shown=items.slice(0,3),root=useRef<HTMLSpanElement>(null);
 // The band grows along its own arc with a round nose under the glyph (2026-12-09 owner: "띠 끝이 뾰족한데 둥근 아이콘에 맞는
 // 상태에서 늘어나도록"). CSS times the flight via --habit-grow (eased 0 → 1, paused while waiting for scroll reveal, absent under
 // reduced motion so it reads 1); each frame redraws the band at that share of its rate and puts the glyph on its nose. In the
 // chapter sheet the <dialog> opens after this effect, so the loop restarts whenever a band's flight starts.
 useEffect(()=>{
  const el=root.current;if(!el)return;
  let frame=0;const last=new Map<Element,number>();
  const draw=()=>{
   frame=0;let moving=false;
   el.querySelectorAll<SVGGElement>('.habit-ribbon').forEach((band,index)=>{
    const rate=Number(band.getAttribute('data-habit-rate'));if(!Number.isFinite(rate)||rate<=0||!band.hasAttribute('data-habit-rate'))return;
    const raw=parseFloat(getComputedStyle(band).getPropertyValue('--habit-grow')),share=Number.isFinite(raw)?Math.max(0,Math.min(1,raw)):1;
    if(band.getAnimations().some(a=>a.playState==='running'))moving=true;
    if(last.get(band)===share)return;last.set(band,share);
    const trail=habitTrail(rate*share,index),surface=band.querySelector('.habit-ribbon-surface'),lines=band.querySelectorAll('.habit-ribbon-edge,.habit-ribbon-contour');
    surface?.setAttribute('d',trail.surface);lines.forEach((line,n)=>line.setAttribute('d',trail.contours[n]??''));
    const marker=el.querySelector<HTMLElement>(`.habit-ribbon-marker[data-band="${index}"]`);if(marker){marker.style.left=`${trail.x/V.width*100}%`;marker.style.top=`${trail.y/V.height*100}%`;}
   });
   if(moving)frame=requestAnimationFrame(draw);
  };
  const kick=()=>{if(!frame)frame=requestAnimationFrame(draw);};
  draw();kick();
  el.addEventListener('animationstart',kick);
  const settings=new MutationObserver(kick);settings.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});
  const states=new MutationObserver(kick);states.observe(el,{attributes:true,subtree:true,attributeFilter:['data-motion-state','data-scroll-reveal']});
  return()=>{cancelAnimationFrame(frame);el.removeEventListener('animationstart',kick);settings.disconnect();states.disconnect();};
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
