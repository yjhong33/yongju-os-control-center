/** Project cards share a legible three-row grid; full detail views can keep their day-level resolution. */
export function compactProgressShape(_days) { return {count:30,cols:10}; }
/** Highlight the last filled cell, or the first cell at zero progress. */
export function progressEndIndex(filled,count){return Math.max(0,Math.min(count-1,filled-1));}
/** End-of-today position in an aggregated period grid, including a partially filled final cell. */
export function periodProgress(total,day,count){
 const units=Math.max(0,Math.min(total,day))/total*count;
 return {units,current:Math.max(0,Math.min(count-1,Math.ceil(units)-1))};
}
