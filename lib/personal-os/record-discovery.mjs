const shift = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const known = state => state === 'done' || state === 'missed';
const rate = (done, total) => total ? Math.round(done / total * 100) : null;
const windowCount = (item, from, to) => {
 const entries = Object.entries(item.byDate).filter(([date, state]) => date >= from && date <= to && known(state));
 const done = entries.filter(([, state]) => state === 'done').length;
 return {from, to, done, total:entries.length, rate:rate(done, entries.length)};
};

/** @typedef {{from:string,to:string,done:number,total:number,rate:number|null}} Count */
/** @typedef {{kind:'change',itemId:string,label:string,before:Count,after:Count,delta:number}|{kind:'weekday',weekday:number,done:number,total:number,rate:number|null,otherDone:number,otherTotal:number,otherRate:number,from:string,to:string}} Discovery */
/** Explicit habit comparisons retain zero/small changes, with the same minimum observation threshold.
 * @param {{items?:Array<{itemId:string,label:string,byDate:Record<string,string>}>,today:string,startDate:string,endDate:string,itemId:string,activeItemIds?:string[]}} input
 * @returns {Extract<Discovery,{kind:'change'}>|null}
 */
export function recordComparison({items=[],today,startDate,endDate,itemId,activeItemIds}) {
 const item=items.find(row=>row.itemId===itemId&&(!activeItemIds||activeItemIds.includes(row.itemId)));
 const end=endDate<shift(today,-1)?endDate:shift(today,-1),from=shift(end,-13);
 if(!item||from<startDate)return null;
 const before=windowCount(item,from,shift(end,-7)),after=windowCount(item,shift(end,-6),end);
 if(before.total<3||after.total<3||before.rate===null||after.rate===null)return null;
 return {kind:'change',itemId:item.itemId,label:item.label,before,after,delta:after.rate-before.rate};
}

/** Descriptive comparisons only: closed calendar days, observed scheduled occasions, no imputation or prediction.
 * @param {{items?:Array<{itemId:string,label:string,byDate:Record<string,string>}>,today:string,startDate:string,endDate:string,itemId?:string,activeItemIds?:string[]}} input
 * @returns {Discovery|null}
 */
export function recordDiscovery({items = [], today, startDate, endDate, itemId, activeItemIds}) {
 const rows = items.filter(item => (!itemId || item.itemId === itemId) && (!activeItemIds || activeItemIds.includes(item.itemId)));
 const end = endDate < shift(today, -1) ? endDate : shift(today, -1);
 const recentFrom = shift(end, -6), previousFrom = shift(end, -13);
 if (previousFrom >= startDate) {
  const changes = rows.map(item => {
   const before = windowCount(item, previousFrom, shift(end, -7)), after = windowCount(item, recentFrom, end);
   return {kind:'change', itemId:item.itemId, label:item.label, before, after, delta:before.rate === null || after.rate === null ? 0 : after.rate - before.rate};
  }).filter(item => item.before.total >= 3 && item.after.total >= 3 && Math.abs(item.delta) >= 10)
   .sort((a,b) => Math.abs(b.delta) - Math.abs(a.delta) || b.delta - a.delta || a.itemId.localeCompare(b.itemId));
  if (changes.length) return changes[0];
 }
 const days = new Set(), weekdays = Array.from({length:7}, (_,weekday)=>({weekday,done:0,total:0,dates:new Set()}));
 for (const item of rows) for (const [date,state] of Object.entries(item.byDate)) {
  if (date < startDate || date > end || !known(state)) continue;
  days.add(date); const w = weekdays[(new Date(date+'T00:00:00Z').getUTCDay()+6)%7];
  w.dates.add(date); w.total++; if (state === 'done') w.done++;
 }
 if (days.size < 14) return null;
 const ranked = weekdays.filter(w=>w.dates.size>=2).map(w=>({...w,rate:rate(w.done,w.total)})).sort((a,b)=>a.rate-b.rate || b.total-a.total || a.weekday-b.weekday);
 const worst = ranked[0]; if (!worst) return null;
 const rest = weekdays.filter(w=>w!==weekdays[worst.weekday]);
 const otherTotal = rest.reduce((n,w)=>n+w.total,0), otherDone = rest.reduce((n,w)=>n+w.done,0), otherRate = rate(otherDone,otherTotal);
 if (otherTotal < 3 || otherRate === null || otherRate - worst.rate < 15) return null;
 return {kind:'weekday',weekday:worst.weekday,done:worst.done,total:worst.total,rate:worst.rate,otherDone,otherTotal,otherRate,from:startDate,to:end};
}
