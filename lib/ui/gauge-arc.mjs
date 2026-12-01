/** Arc-length positions, matching SVG pathLength percentages rather than Bezier parameter t. */
export const HOME_ARC = [[20,132],[28,-20],[292,-20],[300,132]];
export const STRENGTH_ARC = [[16,116],[20,-22],[180,-22],[184,116]];
export const HOME_ARC_PATH = 'M20 132C28-20 292-20 300 132';
export const STRENGTH_ARC_PATH = 'M16 116C20-22 180-22 184 116';
export function gaugeTicks(points, values=[20,40,60,80]) {
 const point=t=>{
  const a=1-t,w=[a*a*a,3*a*a*t,3*a*t*t,t*t*t];
  return [0,1].map(axis=>points.reduce((sum,p,i)=>sum+p[axis]*w[i],0));
 };
 const samples=[{p:point(0),length:0}];
 for(let n=1;n<=512;n++){const p=point(n/512),last=samples.at(-1);samples.push({p,length:last.length+Math.hypot(p[0]-last.p[0],p[1]-last.p[1])});}
 const length=samples.at(-1).length;
 return values.map(value=>{const at=length*value/100,index=samples.findIndex(s=>s.length>=at),hi=samples[Math.max(1,index)],lo=samples[Math.max(0,index-1)],ratio=(at-lo.length)/(hi.length-lo.length||1);return {value,x:lo.p[0]+(hi.p[0]-lo.p[0])*ratio,y:lo.p[1]+(hi.p[1]-lo.p[1])*ratio};});
}
