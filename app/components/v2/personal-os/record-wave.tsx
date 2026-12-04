"use client";
import {useId} from 'react';
import {observedWaveWindow,waveProgressPoint} from '@/lib/personal-os/record-wave.mjs';
import {useT} from '../settings/preferences';
type Point={date:string;done:number;total:number;rate:number|null};
const md=(d:string)=>`${Number(d.slice(5,7))}.${Number(d.slice(8))}`;
/** A textured blue landscape made from the actual closed daily completion values. */
export default function RecordWave({points,compact=false,immersive=false,progress}:{progress?:number|null;points:Pick<Point,'date'|'rate'>[];compact?:boolean;immersive?:boolean}){
 const id=useId(),t=useT(),view=immersive?observedWaveWindow(points):points,known=view.filter(p=>p.rate!==null);
 if(!known.length)return null;
 const x=(i:number)=>immersive?(view.length===1?292:i*292/(view.length-1)):12+i*296/Math.max(1,view.length-1),y=(n:number)=>142-n*1.12;
 const light=progress===undefined?undefined:waveProgressPoint(view,progress);
 const latest=known.at(-1)!,endpoint={x:x(view.length-1),y:y(latest.rate!)};
 const runs:Array<Array<{x:number;y:number}>>=[];let run:Array<{x:number;y:number}>=[];
 view.forEach((p,i)=>{if(p.rate===null){if(run.length)runs.push(run);run=[];}else run.push({x:x(i),y:y(p.rate)});});if(run.length)runs.push(run);
 const areas=runs.filter(r=>r.length>1);
 const paths=areas.map(r=>{
  const line=r.reduce((d,p,i)=>i?`${d} C ${(r[i-1].x+p.x)/2} ${r[i-1].y}, ${(r[i-1].x+p.x)/2} ${p.y}, ${p.x} ${p.y}`:`M ${p.x} ${p.y}`,'');
  return immersive&&r.at(-1)!.x===endpoint.x?`${line} L 320 ${endpoint.y}`:line;
 });
 const bottom=(r:typeof run)=>immersive&&r.at(-1)!.x===endpoint.x?320:r.at(-1)!.x;
 return <figure className={`discovery-wave${compact?' insight-teaser-wave':''}${immersive?' insight-wave-immersive':''}`} data-observed={known.length} data-last-date={latest.date} data-last-rate={latest.rate}>
  <svg viewBox="0 0 320 180" preserveAspectRatio={compact?'none':'xMidYMid meet'} role="img" aria-label={t(`Daily completion, zero to one hundred percent. Last record ${md(latest.date)}, ${latest.rate}%`,`일별 실천율, 0부터 100퍼센트. 마지막 기록 ${md(latest.date)}, ${latest.rate}%`)}>
   <defs>
    <linearGradient id={`${id}-ink`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a7b4d0" stopOpacity=".85"/><stop offset=".52" stopColor="#526a91" stopOpacity=".6"/><stop offset="1" stopColor="#182337" stopOpacity="0"/></linearGradient>
    <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="2" seed="7"/><feColorMatrix type="saturate" values="0"/></filter>
    <clipPath id={`${id}-mask`}>{areas.map((r,i)=><path key={i} d={`${paths[i]} L ${bottom(r)} 180 L ${r[0].x} 180 Z`}/>)}</clipPath>
   </defs>
   <g className="discovery-wave-draw">
    {areas.map((r,i)=><path key={i} d={`${paths[i]} L ${bottom(r)} 180 L ${r[0].x} 180 Z`} fill={`url(#${id}-ink)`}/>)}
    <rect width="320" height="180" filter={`url(#${id}-grain)`} clipPath={`url(#${id}-mask)`} opacity={immersive?".20":".10"}/>
    {paths.map((d,i)=><path key={i} d={d} fill="none" stroke="#a5b8d4" strokeWidth="1.2" opacity=".65"/>)}
    {runs.filter(r=>r.length===1).map((r,i)=><circle key={i} cx={r[0].x} cy={r[0].y} r="2.5" fill="#a5b8d4"/>)}
   </g>
   <text x="2" y="18">100%</text><text x="2" y="158">0</text>
  </svg>
  {immersive&&light!==null&&<span className="insight-wave-arrival" data-progress={progress} style={{left:light&&light.x<3?'3px':light&&light.x>317?'calc(100% - 3px)':`${(light??endpoint).x/320*100}%`,top:`${(light??endpoint).y/180*100}%`}} aria-hidden="true"><span className="insight-wave-endpoint"/></span>}
  {compact&&!immersive&&<><span className="insight-wave-axis-top" aria-hidden="true">100%</span><span className="insight-wave-axis-bottom" aria-hidden="true">0</span></>}
  <figcaption><span>{t('Daily completion','일별 실천율')} · {known.length}{t(' recorded days','일 기록')}</span><span className="v2-num">{md(view[0].date)}–{md(view.at(-1)!.date)}</span></figcaption>
 </figure>;
}
