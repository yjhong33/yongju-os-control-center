import test from 'node:test';
import assert from 'node:assert/strict';
import {periodLabel} from '../lib/projects/period-label.mjs';
import {mostMissedItems} from '../lib/personal-os/focused-insights.mjs';
test('period labels cover fixed and calendar periods without changing arbitrary lengths',()=>{
 for(const [days,label] of [[30,'30D'],[60,'2M'],[90,'3M'],[92,'3M'],[180,'6M'],[184,'6M'],[365,'1Y'],[366,'1Y'],[730,'2Y'],[37,'37D'],[72,'72D'],[45,'45D'],[7,'7D']]) assert.equal(periodLabel(days),label);
 for(const days of [0,-1,NaN,1.5]) assert.equal(periodLabel(days),null);
});
test('most missed uses missed count, not lowest rate, and preserves ties',()=>{
 const rows=[{itemId:'a',label:'A',done:0,eligible:1},{itemId:'b',label:'B',done:3,eligible:10},{itemId:'c',label:'C',done:1,eligible:8}];
 assert.deepEqual(mostMissedItems(rows).map(i=>[i.itemId,i.count]),[['b',7],['c',7]]);
 assert.equal(rows[0].count,undefined);
 assert.deepEqual(mostMissedItems([{itemId:'done',done:3,eligible:3},{itemId:'off',done:0,eligible:0}]),[]);
 assert.deepEqual(mostMissedItems([]),[]);
});

test('card grid is consistently 10 by 3 for 30, 37, 72 and long periods',async()=>{
 const {compactProgressShape,progressEndIndex}=await import('../lib/projects/progress-grid.mjs');
 for(const days of [30,37,72,90,180,365])assert.deepEqual(compactProgressShape(days),{count:30,cols:10});
 assert.deepEqual(compactProgressShape(7),{count:30,cols:10});
 assert.equal(progressEndIndex(20,30),19);assert.equal(progressEndIndex(0,30),0);assert.equal(progressEndIndex(30,30),29);
});

test('aggregated day progress marks its final filled cell, including a day crossing a bucket',async()=>{
 const {periodProgress}=await import('../lib/projects/progress-grid.mjs');
 const value=periodProgress(72,20,30);assert.equal(value.current,8);assert.ok(Math.abs(value.units-8.3333333333)<.0001);
 assert.equal(periodProgress(30,20,30).current,19);assert.equal(periodProgress(30,30,30).current,29);
});
