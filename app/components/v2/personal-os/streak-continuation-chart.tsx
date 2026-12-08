"use client";
import {useId,type CSSProperties} from 'react';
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
 const t=useT(),gid=useId().replace(/[^a-zA-Z0-9_-]/g,'');if(!points.length)return null;
 const W=320,H=170,left=30,right=308,top=18,bottom=130,first=points[0].day,last=Math.max(first+1,points.at(-1)!.day),span=last-first;
 const X=(day:number)=>left+(day-first)/span*(right-left),Y=(rate:number)=>bottom-rate/100*(bottom-top),broke=(p:StreakPoint)=>100-p.rate;
 const xy=points.map(p=>[X(p.day),Y(broke(p))] as [number,number]),line=smooth(xy),area=`${line}L${xy.at(-1)![0].toFixed(1)},${bottom}L${xy[0][0].toFixed(1)},${bottom}Z`;
 const step=span<=8?1:span<=16?2:span<=30?5:10,ticks=[...new Set([first,...Array.from({length:Math.floor(span/step)+1},(_,i)=>first+i*step).filter(d=>d>first&&last-d>=step*.6),last])];
 const risk=points.find(p=>p.day===riskDay),rx=risk?X(risk.day):0,ry=risk?Y(broke(risk)):0;
 return <span className="streak-continuation-chart" data-scroll-reveal="chart" role="img" aria-label={t('How often a streak broke on each day: ','며칠째에 끊겼나: ')+points.map(p=>t(`day ${p.day}: broke ${p.tries-p.kept} of ${p.tries} (${broke(p)}%)`,`${p.day}일째 ${p.tries}번 중 ${p.tries-p.kept}번 끊김(${broke(p)}%)`)).join(', ')}>
  <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
   <defs><linearGradient id={`sc-fill-${gid}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--at-blue)" stopOpacity=".38"/><stop offset="1" stopColor="var(--at-blue)" stopOpacity="0"/></linearGradient></defs>
   {[0,25,50,75,100].map(rate=><g key={rate}><line className="streak-chart-grid" data-major={rate%50===0||undefined} x1={left} x2={right} y1={Y(rate)} y2={Y(rate)}/>{rate%50===0&&<text className="streak-chart-axis" x={left-6} y={Y(rate)+3.5} textAnchor="end">{rate}%</text>}</g>)}
   <text className="streak-chart-axis streak-chart-y-title" x={0} y={top-11}>{t('Broke','끊긴 비율')}</text>
   <line className="streak-chart-base" x1={left} x2={right} y1={bottom} y2={bottom}/>
   {ticks.map(day=><g key={day}><line className="streak-chart-tick" x1={X(day)} x2={X(day)} y1={bottom} y2={bottom+4}/><text className="streak-chart-axis" data-risk={day===riskDay||undefined} x={X(day)} y={bottom+17} textAnchor={day===first?'start':day===last?'end':'middle'}>{t(`Day ${day}`,`${day}일째`)}</text></g>)}
   <path className="streak-chart-area" d={area} fill={`url(#sc-fill-${gid})`}/>
   <path className="streak-chart-line" d={line} pathLength={1}/>
   {risk&&<g className="streak-chart-risk"><line x1={rx} x2={rx} y1={ry+8} y2={bottom}/><text x={Math.min(Math.max(rx,left+40),right-18)} y={Math.max(ry-12,top-4)} textAnchor="middle">{broke(risk)}%</text></g>}
   {points.map((p,i)=><g key={p.day} className="streak-chart-observation" data-risk={p.day===riskDay||undefined} style={{'--streak-order':i} as CSSProperties}><circle cx={X(p.day)} cy={Y(broke(p))} r={p.day===riskDay?5:2.6}/></g>)}
  </svg>
 </span>;
}
