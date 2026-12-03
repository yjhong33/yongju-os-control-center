"use client";
import {useId} from 'react';
import {useT} from '../settings/preferences';
type Habit={label:string;rate:number|null};
/** The ribbons give context; each numbered marker encodes its habit's real percentage. */
export default function HabitRibbons({items}:{items:Habit[]}){
 const id=useId(),t=useT(),shown=items.slice(0,3);
 if(!shown.length)return <span className="insight-teaser-copy">{t('Your first small step','첫 실천을 기다려요')}</span>;
 return <span className="habit-ribbons">
  <span className="habit-ribbons-plot"><svg preserveAspectRatio="none" viewBox="0 0 320 104" role="img" aria-label={t('Habit completion, zero to one hundred percent','습관별 달성률, 0부터 100퍼센트')}>
   <defs><linearGradient id={`${id}-band`}><stop stopColor="#8c9485" stopOpacity=".1"/><stop offset=".52" stopColor="#7da9a0" stopOpacity=".32"/><stop offset="1" stopColor="#7e9db6" stopOpacity=".16"/></linearGradient></defs>
   {shown.map((item,i)=>{const y=24+i*24;return <g key={i} data-habit-rate={item.rate??undefined} className="habit-ribbon">
    <path d={`M12 ${y} Q160 ${y-32} 308 ${y} L308 ${y+14} Q160 ${y-18} 12 ${y+14}Z`} fill={`url(#${id}-band)`}/>
    {[0,1,2,3,4].map(n=><path key={n} d={`M12 ${y+n*3} Q160 ${y-32+n*3} 308 ${y+n*3}`} className="habit-ribbon-contour"/>)}

   </g>;})}
  </svg>
  {shown.map((item,i)=>{if(item.rate===null)return null;const at=Math.max(0,Math.min(100,item.rate))/100;return <i key={i} className="habit-ribbon-marker" aria-hidden="true" style={{left:`${(12+296*at)/320*100}%`,top:`${(31+i*24-64*at*(1-at))/104*100}%`}}>{i+1}</i>;})}
  <span className="habit-ribbon-axis" aria-hidden="true">0%</span><span className="habit-ribbon-axis" aria-hidden="true">100%</span></span>
  <span className="habit-ribbon-labels">{shown.map((item,i)=><span key={i}><i aria-hidden="true">{i+1}</i><span>{item.label}</span><b className="v2-num">{item.rate===null?'—':`${item.rate}%`}</b></span>)}</span>
 </span>;
}
