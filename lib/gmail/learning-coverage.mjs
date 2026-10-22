/** A view of saved source evidence, never an assertion that an absent lesson email does not exist. */
export function learningCoverage(lessons,throughDay=27){
 const byDay=new Map();for(const l of lessons??[]){const day=l.dayNumber??l.day;if(!Number.isSafeInteger(day)||day<1)continue;byDay.set(day,[...(byDay.get(day)??[]),l]);}
 return {throughDay,basis:'saved_materials',lastImportedDay:byDay.size?Math.max(...byDay.keys()):null,days:Array.from({length:throughDay},(_,i)=>({day:i+1,state:byDay.has(i+1)?'imported':'not_in_ledger',materialCount:byDay.get(i+1)?.length??0})),beyondRequestedRange:[...byDay.keys()].filter(d=>d>throughDay).sort((a,b)=>a-b),unclearCount:(lessons??[]).filter(l=>!Number.isSafeInteger(l.dayNumber??l.day)||(l.dayNumber??l.day)<1).length};
}
