/** Shared timeline: closed observed bars finish before the present/future placeholders arrive. */
export function patternPlayback(days, hasLine=false) {
 const duration=1050,lineDuration=2200,lineDelay=120,stagger=Math.min(65,1400/Math.max(1,days.length));
 const barsEnd=days.reduce((end,d,i)=>d.state==='past'&&d.rate!==null?Math.max(end,i*stagger+duration):end,0);
 const historyEnd=barsEnd&&hasLine?Math.max(barsEnd,lineDuration+lineDelay):barsEnd;
 const upcoming=days.findIndex(d=>d.state!=='past');
 return {duration,lineDuration,lineDelay,historyEnd,delays:days.map((d,i)=>d.state==='past'?i*stagger:historyEnd+Math.min(320,Math.max(0,i-upcoming)*45))};
}
