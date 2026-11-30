import test from 'node:test';
import assert from 'node:assert/strict';
import {finishLine,habitStrength,strengthForecast,milestones,computeItemInsights,tomorrowOutlook,targetCompletionRate} from '../lib/personal-os/item-insights.mjs';
const dates=(n,offset=0)=>Array.from({length:n},(_,i)=>new Date(Date.UTC(2026,10,1+i+offset)).toISOString().slice(0,10));
const base={startDate:'2026-11-01',endDate:'2026-11-30',today:'2026-11-20'};
function record(done){return Object.fromEntries(dates(30).map((date,i)=>[date,i<19?(i<done?'done':'missed'):'pending']));}
test('13 of 19 closed days plus 11 remaining occasions gives a conditional 24/30 maximum',()=>{
 const f=finishLine({...base,byDate:record(13)});
 assert.deepEqual([f.done,f.remaining,f.total,f.needed,f.maxDone,f.maxRate,f.reachable],[13,11,30,11,24,80,true]);
 assert.equal(f.includesToday,true);assert.equal(f.remainingDates.at(-1),base.endDate);
});
test('today already kept counts exactly once; off and unknown dates are not invented opportunities',()=>{
 const byDate=record(13);byDate[base.today]='done';byDate['2026-11-21']='na';delete byDate['2026-11-22'];
 const f=finishLine({...base,byDate});
 assert.deepEqual([f.done,f.remaining,f.total,f.maxDone],[14,8,28,22]);assert.equal(f.includesToday,false);
});
test('unreachable targets report a real ceiling and every milestone fits this period',()=>{
 const input={...base,byDate:record(3)},f=finishLine(input),strength=habitStrength(input),insights=computeItemInsights(input);
 assert.equal(f.reachable,false);assert.equal(f.needed,21);assert.equal(f.maxDone,14);assert.equal(f.maxRate,47);
 const goals=milestones({insights,strength,finish:f});assert.ok(goals.every(g=>g.left<=f.remaining));
});
test('strength forecast never runs beyond the available scheduled dates or promises 80',()=>{
 const remainingDates=dates(10,20),f=strengthForecast({strength:{value:45,rawValue:44.8},remainingDates});
 assert.equal(f.series.length,10);assert.equal(f.series.at(-1).date,remainingDates.at(-1));
 assert.ok(f.maxValue<80);assert.ok(f.maxValue>45);
 const m=Math.pow(.5,1/13);assert.equal(f.maxValue,Math.round((1-(1-.448)*m**10)*100));
});
test('period ending, empty data, and a future challenge do not create false forecasts',()=>{
 const ended=finishLine({...base,today:'2026-12-01',byDate:record(13)});assert.equal(ended.remaining,0);
 const empty=finishLine({...base,byDate:{}});assert.equal(empty.total,0);assert.equal(empty.secured,false);assert.equal(empty.projectedRate,null);assert.equal(empty.maxRate,null);
 const fresh=finishLine({...base,today:'2026-10-31',byDate:Object.fromEntries(dates(30).map(d=>[d,'pending']))});assert.equal(fresh.remaining,30);assert.equal(fresh.projectedRate,null);
});
test('today completion is included in total milestones and impossible milestones move out of the list',()=>{
 const input={...base,byDate:record(13)};input.byDate[base.today]='done';
 const f=finishLine(input),strength=habitStrength(input),insights=computeItemInsights(input);
 const total=milestones({insights,strength,finish:f}).find(g=>g.kind==='total');assert.equal(total.left,6);
 const fallback=milestones({insights:{done:1,streak:{current:0}},strength:{value:0},finish:{done:1,remaining:1,maxDone:2}});
 assert.deepEqual(fallback,[{kind:'finish',goal:2,left:1}]);
});

test('tomorrow outlook is absent after the period or on a non-scheduled day',()=>{
 const input={...base,byDate:record(13)},insights=computeItemInsights(input);
 assert.equal(tomorrowOutlook({insights,today:base.endDate,endDate:base.endDate,byDate:input.byDate}),null);
 input.byDate['2026-11-21']='na';assert.equal(tomorrowOutlook({insights,today:base.today,endDate:base.endDate,byDate:input.byDate}),null);
});

test('rounding cannot claim 80% when the required count is still missing',()=>{
 assert.equal(targetCompletionRate(66,83),79.5);assert.equal(targetCompletionRate(67,83),81);
 const byDate=Object.fromEntries(Array.from({length:83},(_,i)=>[new Date(Date.UTC(2026,8,1+i)).toISOString().slice(0,10),i<66?'done':'missed']));
 const f=finishLine({byDate,startDate:'2026-09-01',endDate:'2026-11-22',today:'2026-11-23'});
 assert.equal(f.total,83);assert.equal(f.secured,false);assert.equal(f.maxRate,79.5);assert.equal(f.projectedRate,79.5);
});
