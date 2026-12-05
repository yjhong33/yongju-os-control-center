import {elapsedPeriod} from '../projects/elapsed-period.mjs';
/** One reference-inspired illustration. These are drawing coordinates, not user observations. */
const anchors=[[0,114],[8,114],[22,98],[29,130],[45,84],[62,114],[104,114],[123,97],[143,143],[164,100],[183,80],[204,101],[225,115],[245,87],[268,114],[320,114]];
export const PATTERN_LANDSCAPE_PATH=anchors.reduce((d,p,i)=>i?`${d} C ${(anchors[i-1][0]+p[0])/2} ${anchors[i-1][1]}, ${(anchors[i-1][0]+p[0])/2} ${p[1]}, ${p[0]} ${p[1]}`:`M ${p[0]} ${p[1]}`,'');
/** Completed calendar days, independent of task completion, with one consistent decorative contour. */
export function patternPeriodLight({startDate,endDate,today}){
 const period=elapsedPeriod({startDate,endDate,today});if(!period)return null;
 const elapsed=Math.max(0,period.day-(today<=endDate?1:0)),progress=elapsed/period.totalDays*100,x=progress*3.2;
 let y=anchors.at(-1)[1];
 for(let i=0;i<anchors.length-1;i++){
  const [ax,ay]=anchors[i],[bx,by]=anchors[i+1];if(x<ax||x>bx)continue;
  let lo=0,hi=1;const mid=(ax+bx)/2;
  for(let j=0;j<32;j++){const t=(lo+hi)/2,u=1-t,px=u*u*u*ax+3*u*u*t*mid+3*u*t*t*mid+t*t*t*bx;if(px<x)lo=t;else hi=t;}
  const t=(lo+hi)/2;y=ay+(by-ay)*t*t*(3-2*t);break;
 }
 return {elapsed,totalDays:period.totalDays,progress,x,y};
}
