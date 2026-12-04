/** Closed-day observations for an honest 14-day graphic; missing days remain gaps, never zeroes. */
export function recordWave({items,today,startDate,endDate,itemId,activeItemIds}) {
 const shift=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
 const to=endDate<shift(today,-1)?endDate:shift(today,-1),from=startDate>shift(to,-13)?startDate:shift(to,-13);
 if(from>to)return [];
 const rows=items.filter(i=>(!itemId||i.itemId===itemId)&&(!activeItemIds||activeItemIds.includes(i.itemId)));
 const points=[];
 for(let date=from;date<=to;date=shift(date,1)){
  const states=rows.map(i=>i.byDate[date]).filter(s=>s==='done'||s==='missed'),done=states.filter(s=>s==='done').length;
  points.push({date,done,total:states.length,rate:states.length?Math.round(done/states.length*100):null});
 }
 return points;
}

/** Immersive artwork ends on observed dates; internal gaps and real zeroes stay intact.
 * @param {Array<{date:string,rate:number|null}>} points
 */
export function observedWaveWindow(points) {
 const first=points.findIndex(point=>point.rate!==null);
 if(first<0)return [];
 const last=points.findLastIndex(point=>point.rate!==null);
 return points.slice(first,last+1);
}

/** Position a decorative progress light on the rendered smooth contour. Never bridge unknown gaps. */
export function waveProgressPoint(points, progress) {
 if(progress===null||!Number.isFinite(progress))return null;
 const view=observedWaveWindow(points);if(!view.length)return null;
 const x=Math.max(0,Math.min(100,progress))*3.2;
 const at=i=>view.length===1?292:i*292/(view.length-1),y=rate=>142-rate*1.12;
 for(let i=0;i<view.length;i++){
  const a=view[i],ax=at(i);if(a.rate===null)continue;
  if(Math.abs(x-ax)<.0001)return {x,y:y(a.rate)};
  const b=view[i+1],bx=at(i+1);
  if(b&&b.rate!==null&&x>ax&&x<bx){
   const mid=(ax+bx)/2;let lo=0,hi=1;
   for(let n=0;n<30;n++){const t=(lo+hi)/2,u=1-t,px=u*u*u*ax+3*u*u*t*mid+3*u*t*t*mid+t*t*t*bx;if(px<x)lo=t;else hi=t;}
   const t=(lo+hi)/2,mix=t*t*(3-2*t);return {x,y:y(a.rate)+(y(b.rate)-y(a.rate))*mix};
  }
 }
 const last=view.at(-1);return x>=292&&last?.rate!==null?{x,y:y(last.rate)}:null;
}
