import {periodDates} from './thirty-days-insights.mjs';
export const MISS_CAUSES=Object.freeze(['tired','overtime','plans','forgot','environment','other']);
export function causeCounts(misses){
 const counts=new Map(MISS_CAUSES.map(c=>[c,0]));
 for(const m of misses)for(const c of new Set(m.causes))if(counts.has(c))counts.set(c,counts.get(c)+1);
 return [...counts].filter(([,count])=>count).sort((a,b)=>b[1]-a[1]||MISS_CAUSES.indexOf(a[0])-MISS_CAUSES.indexOf(b[0])).slice(0,3).map(([cause,count])=>({cause,count}));
}
export function addMissInsights(insights,{experiment,record,misses,checks}){
 const dates=new Set(periodDates(experiment,insights.period));
 const selected=misses.filter(m=>dates.has(m.date)&&record.items.find(i=>i.itemId===m.itemId)?.byDate[m.date]==='missed');
 const items=insights.items.map(item=>{
  const own=selected.filter(m=>m.itemId===item.itemId);
  const minutes=checks.filter(c=>c.itemId===item.itemId&&dates.has(c.date)&&record.items.find(i=>i.itemId===c.itemId)?.byDate[c.date]==='done'&&Number.isFinite(Date.parse(c.checkedAt))).map(c=>{
   const d=new Date(Date.parse(c.checkedAt)+9*3600000);return d.getUTCHours()*60+d.getUTCMinutes();
  }).sort((a,b)=>a-b);
  const mid=Math.floor(minutes.length/2),value=minutes.length?Math.round(minutes.length%2?minutes[mid]:(minutes[mid-1]+minutes[mid])/2):null;
  return {...item,topCauses:causeCounts(own),causeSelections:own.reduce((n,m)=>n+m.causes.length,0),medianCheckTime:value===null?null:String(Math.floor(value/60)).padStart(2,'0')+':'+String(value%60).padStart(2,'0'),checkTimeSamples:minutes.length};
 });
 return {...insights,items,misses:selected,topCauses:causeCounts(selected),causeSelections:selected.reduce((n,m)=>n+m.causes.length,0)};
}
