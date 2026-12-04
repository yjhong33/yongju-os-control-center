"use client";
import {useEffect,useRef,type CSSProperties} from 'react';
import {HOME_ARC_PATH} from '@/lib/ui/gauge-arc.mjs';
/** The displayed percentage follows the very same arc, including reverse scroll. */
export default function RecoveryGauge({rate}:{rate:number|null}){
 const root=useRef<HTMLSpanElement>(null),number=useRef<HTMLSpanElement>(null);
 useEffect(()=>{
  const el=root.current,path=el?.querySelector('path + path');if(!el||!path||rate===null)return;
  let frame=0,until=performance.now()+1700;
  const update=()=>{frame=0;const offset=parseFloat(getComputedStyle(path).strokeDashoffset)||0;const value=Math.round(Math.max(0,Math.min(rate,rate-offset)));if(number.current)number.current.textContent=String(value);if(performance.now()<until)frame=requestAnimationFrame(update);};
  const wake=()=>{until=performance.now()+1700;if(!frame)frame=requestAnimationFrame(update);};
  const settings=new MutationObserver(wake);settings.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});el.addEventListener('culio-chart-start',wake);window.addEventListener('scroll',wake,true);const media=matchMedia('(prefers-reduced-motion: reduce)');media.addEventListener('change',wake);wake();
  return()=>{cancelAnimationFrame(frame);settings.disconnect();el.removeEventListener('culio-chart-start',wake);window.removeEventListener('scroll',wake,true);media.removeEventListener('change',wake);};
 },[rate]);
 return <span ref={root} className="insight-teaser-gauge"><svg className="insight-teaser-arc" viewBox="0 0 320 150" aria-hidden="true"><path d={HOME_ARC_PATH} pathLength="100"/><path d={HOME_ARC_PATH} pathLength="100" style={{strokeDasharray:`${rate??0} 100`,['--return-rate' as string]:rate??0} as CSSProperties}/></svg><span className="insight-teaser-return v2-num" aria-label={rate===null?'—':`${rate}%`}><span ref={number} aria-hidden="true">{rate??'—'}</span>{rate!==null&&<small aria-hidden="true">%</small>}</span></span>;
}
