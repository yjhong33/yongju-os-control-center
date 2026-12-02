const dateMs=date=>{
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
 const ms=Date.parse(date+'T00:00:00Z');
 return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===date?ms:null;
};
/** Inclusive calendar-day position, independent of checked tasks. Day 10 / 30 is 33%. */
export function elapsedPeriod({startDate,endDate,today}){
 const start=dateMs(startDate),end=dateMs(endDate),now=dateMs(today);
 if(start===null||end===null||now===null||end<start)return null;
 const totalDays=Math.round((end-start)/86400000)+1;
 const day=Math.max(0,Math.min(totalDays,Math.floor((now-start)/86400000)+1));
 return {day,totalDays,rate:Math.round(day/totalDays*100)};
}
