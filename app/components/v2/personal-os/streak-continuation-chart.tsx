"use client";
import type {CSSProperties} from 'react';
import {useT} from '../settings/preferences';
export type StreakPoint={day:number;rate:number;tries:number;kept:number};
/** Aggregated streak positions are not calendar dates. Each bar retains its real day, rate and sample count. */
export default function StreakContinuationChart({points,riskDay}:{points:StreakPoint[];riskDay?:number}){
 const t=useT();if(!points.length)return null;
 const W=320,H=158,left=12,right=284,top=12,bottom=122,first=points[0].day,last=Math.max(first+1,points.at(-1)!.day),span=last-first;
 const X=(day:number)=>left+(day-first)/span*(right-left),Y=(rate:number)=>bottom-rate/100*(bottom-top),bar=Math.min(20,(right-left)/(span+1)*.55);
 const ticks=[first,...(riskDay!==undefined&&riskDay-first>=2&&last-riskDay>=2?[riskDay]:[]),last];
 return <span className="streak-continuation-chart" data-scroll-reveal="chart" role="img" aria-label={t('Streak continuation: ','연속 실천 유지율: ')+points.map(p=>t(`Day ${p.day}: ${p.rate}%, ${p.kept}/${p.tries}`,`${p.day}일째 ${p.rate}%, ${p.tries}번 중 ${p.kept}번 실천`)).join(', ')}>
  <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
   {[0,50,100].map(rate=><g key={rate}><line className="streak-chart-grid" x1="0" x2="290" y1={Y(rate)} y2={Y(rate)}/><text className="streak-chart-axis" x="296" y={Y(rate)+3}>{rate}%</text></g>)}
   {points.map((p,i)=><g key={p.day} className="streak-chart-observation" data-risk={p.day===riskDay||undefined} style={{'--streak-order':i} as CSSProperties}><rect x={X(p.day)-bar/2} y={Y(p.rate)} width={bar} height={Math.max(2,bottom-Y(p.rate))} rx="3"/><circle cx={X(p.day)} cy={Y(p.rate)} r={p.day===riskDay?4:2}/></g>)}
   {ticks.map(day=><text key={day} className="streak-chart-axis" x={X(day)} y="142" textAnchor={day===first?'start':'end'}>{t(`Day ${day}`,`${day}일째`)}</text>)}
  </svg>
  <span className="streak-chart-axis-title">{t('Consecutive practice days','연속 실천일수')}</span>
 </span>;
}
