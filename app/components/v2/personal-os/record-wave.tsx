"use client";
import {useId} from 'react';
import {PATTERN_LANDSCAPE_PATH,patternPeriodLight} from '@/lib/ui/pattern-landscape.mjs';
import {useT} from '../settings/preferences';
const md=(d:string)=>`${Number(d.slice(5,7))}.${Number(d.slice(8))}`;
/** A fixed period illustration; only its light represents elapsed project time. */
export default function RecordWave({startDate,endDate,today,compact=false,immersive=false}:{startDate:string;endDate:string;today:string;compact?:boolean;immersive?:boolean}){
 const id=useId(),t=useT(),light=patternPeriodLight({startDate,endDate,today}),area=immersive?`M -160 114 L 0 114 ${PATTERN_LANDSCAPE_PATH.replace(/^M 0 114/,'')} L 480 114 L 480 180 L -160 180 Z`:`${PATTERN_LANDSCAPE_PATH} L 320 180 L 0 180 Z`;
 return <figure className={`discovery-wave${compact?' insight-teaser-wave':''}${immersive?' insight-wave-immersive':''}`} data-artwork="period-landscape" data-elapsed={light?.elapsed} data-period-days={light?.totalDays}>
  <svg viewBox="0 0 320 180" preserveAspectRatio={compact?'none':'xMidYMid meet'} aria-hidden="true">
   <defs>
    <linearGradient id={`${id}-ink`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a7b4d0" stopOpacity=".85"/><stop offset=".52" stopColor="#526a91" stopOpacity=".6"/><stop offset="1" stopColor="#182337" stopOpacity="0"/></linearGradient>
    <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="2" seed="7"/><feColorMatrix type="saturate" values="0"/></filter>
    <clipPath id={`${id}-mask`}><path d={area}/></clipPath>
   </defs>
   <g className="discovery-wave-draw"><path d={area} fill={`url(#${id}-ink)`}/><rect x={immersive?-160:0} width={immersive?640:320} height="180" filter={`url(#${id}-grain)`} clipPath={`url(#${id}-mask)`} opacity={immersive?'.20':'.10'}/><path d={immersive?`M -160 114 H 0 ${PATTERN_LANDSCAPE_PATH.replace(/^M 0 114/,'')} H 480`:PATTERN_LANDSCAPE_PATH} fill="none" stroke="#a5b8d4" strokeWidth="1.2" opacity=".65"/></g>
  </svg>
  {immersive&&light&&<span className="insight-wave-arrival" data-progress={light.progress} style={{left:light.x<3?'3px':light.x>317?'calc(100% - 3px)':`${light.progress}%`,top:`${light.y/180*100}%`}} aria-hidden="true"><span className="insight-wave-endpoint"/></span>}
  <figcaption><span>{light?t(`${light.elapsed}/${light.totalDays} days elapsed`,`경과 ${light.elapsed}/${light.totalDays}일`):t('Project period','프로젝트 기간')}</span><span className="v2-num">{md(startDate)}–{md(endDate)}</span></figcaption>
 </figure>;
}
