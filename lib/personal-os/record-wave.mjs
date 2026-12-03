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
