import test from 'node:test';
import assert from 'node:assert/strict';
import {recordWave} from '../lib/personal-os/record-wave.mjs';
const row=(itemId,byDate)=>({itemId,byDate}),base={today:'2026-12-02',startDate:'2026-11-01',endDate:'2026-12-11'};
test('wave uses closed scheduled observations, leaving unknown days as gaps',()=>{
 const points=recordWave({...base,items:[row('a',{'2026-11-30':'done','2026-12-01':'missed','2026-12-02':'done'}),row('b',{'2026-11-30':'missed','2026-12-01':'na'})]});
 assert.equal(points.length,14);assert.deepEqual(points.at(-2),{date:'2026-11-30',done:1,total:2,rate:50});assert.equal(points.at(-1).rate,0);assert.equal(points[0].rate,null);
});
test('wave respects the chosen habit, active identities, and closed period bounds',()=>{
 const items=[row('a',{'2026-11-30':'done'}),row('b',{'2026-11-30':'missed'})];
 assert.equal(recordWave({...base,endDate:'2026-11-30',items,itemId:'a'}).at(-1).rate,100);
 assert.equal(recordWave({...base,endDate:'2026-11-30',items,activeItemIds:['b']}).at(-1).rate,0);
 assert.deepEqual(recordWave({...base,startDate:'2026-12-02',items}),[]);
});

test('immersive visible range ends on real observations without filling interior gaps',async()=>{
 const {observedWaveWindow}=await import('../lib/personal-os/record-wave.mjs');
 const points=[null,20,null,60,null,null].map((rate,i)=>({date:`2026-12-0${i+1}`,rate})),original=structuredClone(points);
 assert.deepEqual(observedWaveWindow(points),points.slice(1,4));assert.equal(observedWaveWindow(points).at(-1).date,'2026-12-04');assert.equal(observedWaveWindow(points)[1].rate,null);assert.deepEqual(points,original,'display trimming never alters saved observations');
});
test('zero, isolated and empty wave observations remain honest',async()=>{
 const {observedWaveWindow}=await import('../lib/personal-os/record-wave.mjs');
 assert.deepEqual(observedWaveWindow([{date:'a',rate:null},{date:'b',rate:0},{date:'c',rate:null}]),[{date:'b',rate:0}]);
 assert.deepEqual(observedWaveWindow([{date:'a',rate:null}]),[]);assert.deepEqual(observedWaveWindow([]),[]);
});


test('progress light follows the requested horizontal percentage and contour, without filling gaps',async()=>{
 const {waveProgressPoint}=await import('../lib/personal-os/record-wave.mjs');
 const points=[20,80,40].map((rate,i)=>({date:`2026-12-0${i+1}`,rate}));
 assert.equal(waveProgressPoint(points,52).x,166.4);
 assert.ok(waveProgressPoint(points,52).y>=142-80*1.12&&waveProgressPoint(points,52).y<=142-40*1.12);
 assert.deepEqual(waveProgressPoint(points,0),{x:0,y:142-20*1.12});
 assert.deepEqual(waveProgressPoint(points,100),{x:320,y:142-40*1.12});
 assert.equal(waveProgressPoint([{date:'a',rate:20},{date:'b',rate:null},{date:'c',rate:80}],50),null);
 assert.equal(waveProgressPoint(points,null),null);assert.equal(waveProgressPoint([],52),null);
});
