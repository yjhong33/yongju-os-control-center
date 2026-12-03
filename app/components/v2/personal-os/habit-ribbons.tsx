"use client";
import {useId} from 'react';
import {useT} from '../settings/preferences';
import {autoIconKey,ITEM_ICONS} from './item-icon';
type Habit={label:string;rate:number|null};
const COLORS=[['#a39c79','#4c9384','#345e73'],['#aa8078','#577e79','#365c6b'],['#777d91','#467a83','#4b819a']];
const glyph=(label:string)=>ITEM_ICONS[autoIconKey(label)??'target'].icon;
/** One continuous curved field; each floating glyph still marks its habit's real percentage. */
export default function HabitRibbons({items}:{items:Habit[]}){
 const id=useId(),t=useT(),shown=items.slice(0,3),height=44+shown.length*30;
 if(!shown.length)return <span className="insight-teaser-copy">{t('Your first small step','첫 실천을 기다려요')}</span>;
 const band=(y:number)=>`M8 ${y} Q160 ${y-32} 312 ${y} L312 ${y+30} Q160 ${y-2} 8 ${y+30}Z`;
 const bottom=20+shown.length*30;
 return <span className="habit-ribbons">
  <span className="habit-ribbons-plot"><svg preserveAspectRatio="none" viewBox={`0 0 320 ${height}`} role="img" aria-label={t('Habit completion, zero to one hundred percent','습관별 달성률, 0부터 100퍼센트')}>
   <defs>{shown.map((_,i)=><linearGradient key={i} id={`${id}-band-${i}`} x1="0" y1="0" x2="1" y2="0"><stop stopColor={COLORS[i][0]} stopOpacity=".5"/><stop offset=".52" stopColor={COLORS[i][1]} stopOpacity=".62"/><stop offset="1" stopColor={COLORS[i][2]} stopOpacity=".7"/></linearGradient>)}</defs>
   <path className="habit-ribbons-field" d={`M8 20 Q160 -12 312 20 L312 ${bottom} Q160 ${bottom-32} 8 ${bottom}Z`} fill="#2c4c51" opacity=".7"/>
   {shown.map((item,i)=>{const y=20+i*30;return <g key={i} data-habit-rate={item.rate??undefined} className="habit-ribbon">
    <path className="habit-ribbon-surface" d={band(y)} fill={`url(#${id}-band-${i})`}/>
    {[1,2,3,4,5].map(n=><path key={n} d={`M8 ${y+n*5} Q160 ${y-32+n*5} 312 ${y+n*5}`} className="habit-ribbon-contour"/>)}
   </g>;})}
  </svg>
  {shown.map((item,i)=>{if(item.rate===null)return null;const at=Math.max(0,Math.min(100,item.rate))/100,Icon=glyph(item.label);return <i key={i} className="habit-ribbon-marker" data-band={i} aria-hidden="true" style={{left:`${(8+304*at)/320*100}%`,top:`${(35+i*30-64*at*(1-at))/height*100}%`}}><Icon size={11} weight="light"/></i>;})}
  <span className="habit-ribbon-axis" aria-hidden="true">0%</span><span className="habit-ribbon-axis" aria-hidden="true">100%</span></span>
  <span className="habit-ribbon-labels">{shown.map((item,i)=>{const Icon=glyph(item.label);return <span key={i} data-band={i}><i aria-hidden="true"><Icon size={13} weight="light"/></i><span>{item.label}</span><b className="v2-num">{item.rate===null?'—':`${item.rate}%`}</b></span>;})}</span>
 </span>;
}
