"use client";
import {useEffect,useId,useRef,useState,type CSSProperties} from 'react';
import {useT} from '../settings/preferences';
export type StreakPoint={day:number;rate:number;tries:number;kept:number};

/** Monotone cubic path (Fritsch–Carlson): smooth, never overshoots 0–100 between real observations. */
function smooth(pts:Array<[number,number]>){
 if(pts.length<3)return pts.map(([x,y],i)=>`${i?'L':'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
 const n=pts.length,d=pts.slice(1).map(([x,y],i)=>(y-pts[i][1])/(x-pts[i][0])),m=pts.map((_,i)=>i===0?d[0]:i===n-1?d[n-2]:d[i-1]*d[i]<=0?0:(d[i-1]+d[i])/2);
 for(let i=0;i<n-1;i++){if(d[i]===0){m[i]=m[i+1]=0;continue;}const a=m[i]/d[i],b=m[i+1]/d[i],s=a*a+b*b;if(s>9){const k=3/Math.sqrt(s);m[i]=k*a*d[i];m[i+1]=k*b*d[i];}}
 let out=`M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
 for(let i=0;i<n-1;i++){const [x0,y0]=pts[i],[x1,y1]=pts[i+1],h=(x1-x0)/3;out+=`C${(x0+h).toFixed(1)},${(y0+m[i]*h).toFixed(1)} ${(x1-h).toFixed(1)},${(y1-m[i+1]*h).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;}
 return out;
}

/** 며칠째가 고비일까 (2026-12-08 owner: "이게 뭘 나타내는지 모르겠어"; earlier "바그래프말고 선그래프"): one line of how often a
 * run broke on each streak day, so the 고비 is the peak (a hill to get over) rather than a dip in a kept-share. Each point
 * keeps its real streak day and sample count; the hard day carries its share; the sentence under it gives the count. Streak positions are not dates. */
export default function StreakContinuationChart({points,riskDay}:{points:StreakPoint[];riskDay?:number}){
 const t=useT(),gid=useId().replace(/[^a-zA-Z0-9_-]/g,'');
 // Swipe/drag across the plot moves the inspected point (owner 2026-12-08); it always opens on the 고비 (or the last day).
 const home=points.find(p=>p.day===riskDay)?.day??points.at(-1)?.day??0,[picked,setPicked]=useState<number|null>(null);
 useEffect(()=>setPicked(null),[riskDay,points.map(p=>`${p.day}:${p.tries}:${p.kept}`).join()]);
 const drag=useRef<{id:number;x:number;y:number;lock:'x'|'y'|null}|null>(null);
 if(!points.length)return null;
 const W=320,H=136,left=30,right=308,top=18,bottom=112,first=points[0].day,last=Math.max(first+1,points.at(-1)!.day),span=last-first;
 const broke=(p:StreakPoint)=>100-p.rate,ceil=Math.max(...points.map(broke))<=50?50:100;
 // Compact (owner 2026-12-09 "여백이 많은데 컴팩트하게"): when every day broke at most half the time the scale tops at 50%, so the
 // line fills the short plot instead of hugging the floor under an empty 100% band.
 const X=(day:number)=>left+(day-first)/span*(right-left),Y=(rate:number)=>bottom-rate/ceil*(bottom-top);
 const xy=points.map(p=>[X(p.day),Y(broke(p))] as [number,number]),line=smooth(xy),area=`${line}L${xy.at(-1)![0].toFixed(1)},${bottom}L${xy[0][0].toFixed(1)},${bottom}Z`;
 const step=span<=8?1:span<=16?2:span<=30?5:10,ticks=[...new Set([first,...Array.from({length:Math.floor(span/step)+1},(_,i)=>first+i*step).filter(d=>d>first&&last-d>=step*.6),last])];
 const index=Math.max(0,points.findIndex(p=>p.day===(picked??home))),sel=points[index],isRisk=sel.day===riskDay;
 const sx=X(sel.day),sy=Y(broke(sel)),below=sy-(isRisk?14:32)<top-4,onAxis=ticks.includes(sel.day),lx=Math.min(Math.max(sx,left+40),right-26);
 const describe=(p:StreakPoint)=>t(`day ${p.day}: broke ${p.tries-p.kept} of ${p.tries} (${broke(p)}%)`,`${p.day}일째 ${p.tries}번 중 ${p.tries-p.kept}번 끊김(${broke(p)}%)`);
 const pickAt=(clientX:number,el:Element)=>{const r=el.getBoundingClientRect(),vx=(clientX-r.left)/r.width*W;let best=0;points.forEach((p,i)=>{if(Math.abs(X(p.day)-vx)<Math.abs(X(points[best].day)-vx))best=i;});setPicked(points[best].day);};
 const move=(by:number)=>setPicked(points[Math.min(points.length-1,Math.max(0,index+by))].day);
 return <span className="streak-continuation-chart" data-scroll-reveal="chart" data-chart-scrub="" data-no-swipe="" data-selected-day={sel.day} tabIndex={0} role="slider"
  aria-label={t('How often a streak broke on each streak day','며칠째에 끊겼나')} aria-valuemin={first} aria-valuemax={points.at(-1)!.day} aria-valuenow={sel.day} aria-valuetext={describe(sel)}
  onKeyDown={e=>{const k=e.key;if(k==='ArrowLeft'||k==='ArrowDown')move(-1);else if(k==='ArrowRight'||k==='ArrowUp')move(1);else if(k==='Home')setPicked(points[0].day);else if(k==='End')setPicked(points.at(-1)!.day);else return;e.preventDefault();}}
  onPointerDown={e=>{if(!e.isPrimary||e.button!==0)return;drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,lock:null};}}
  onPointerMove={e=>{const g=drag.current;if(!g||g.id!==e.pointerId)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if(!g.lock&&(Math.abs(dx)>6||Math.abs(dy)>6)){g.lock=Math.abs(dx)>Math.abs(dy)*1.2?'x':'y';if(g.lock==='x')try{e.currentTarget.setPointerCapture(e.pointerId);}catch{/* pointer already gone */}}if(g.lock!=='x')return;e.preventDefault();pickAt(e.clientX,e.currentTarget);}}
  onPointerUp={e=>{const g=drag.current;if(!g||g.id!==e.pointerId)return;drag.current=null;if(g.lock!=='y')pickAt(e.clientX,e.currentTarget);}}
  onPointerCancel={()=>{drag.current=null;}}>
  <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
   <defs><linearGradient id={`sc-fill-${gid}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--at-blue)" stopOpacity=".38"/><stop offset="1" stopColor="var(--at-blue)" stopOpacity="0"/></linearGradient></defs>
   {[0,.25,.5,.75,1].map(f=>f*ceil).map((rate,i)=><g key={rate}><line className="streak-chart-grid" data-major={i%2===0||undefined} x1={left} x2={right} y1={Y(rate)} y2={Y(rate)}/>{i%2===0&&<text className="streak-chart-axis" x={left-6} y={Y(rate)+3.5} textAnchor="end">{rate}%</text>}</g>)}
   <text className="streak-chart-axis streak-chart-y-title" x={0} y={top-11}>{t('Broke','끊긴 비율')}</text>
   <line className="streak-chart-base" x1={left} x2={right} y1={bottom} y2={bottom}/>
   {ticks.map(day=><g key={day}><line className="streak-chart-tick" x1={X(day)} x2={X(day)} y1={bottom} y2={bottom+4}/><text className="streak-chart-axis" data-risk={day===riskDay||undefined} data-selected={day===sel.day||undefined} x={X(day)} y={bottom+17} textAnchor={day===first?'start':day===last?'end':'middle'}>{t(`Day ${day}`,`${day}일째`)}</text></g>)}
   <path className="streak-chart-area" d={area} fill={`url(#sc-fill-${gid})`}/>
   <path className="streak-chart-line" d={line} pathLength={1}/>
   <g className="streak-chart-risk" data-risk={isRisk||undefined}><line x1={sx} x2={sx} y1={sy+8} y2={bottom}/>
    <text x={lx} y={below?sy+22:sy-(isRisk?12:30)} textAnchor="middle">{broke(sel)}%</text>
    {!isRisk&&<text className="streak-chart-pick-note" x={lx} y={below?sy+36:sy-16} textAnchor="middle">{onAxis?t(`${sel.tries-sel.kept} of ${sel.tries}`,`${sel.tries}번 중 ${sel.tries-sel.kept}번`):t(`Day ${sel.day} · ${sel.tries-sel.kept} of ${sel.tries}`,`${sel.day}일째 · ${sel.tries}번 중 ${sel.tries-sel.kept}번`)}</text>}</g>
   {points.map((p,i)=><g key={p.day} className="streak-chart-observation" data-risk={p.day===riskDay||undefined} data-selected={p.day===sel.day||undefined} style={{'--streak-order':i} as CSSProperties}><circle cx={X(p.day)} cy={Y(broke(p))} r={p.day===riskDay||p.day===sel.day?5:2.6}/></g>)}
  </svg>
 </span>;
}
