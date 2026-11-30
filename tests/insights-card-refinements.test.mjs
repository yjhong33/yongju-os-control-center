import test from 'node:test';
import assert from 'node:assert/strict';
import {periodLabel} from '../lib/projects/period-label.mjs';
import {mostMissedItems} from '../lib/personal-os/focused-insights.mjs';
test('period labels cover fixed and calendar periods without changing arbitrary lengths',()=>{
 for(const [days,label] of [[30,'30d'],[60,'2M'],[90,'3M'],[92,'3M'],[180,'6M'],[184,'6M'],[365,'1Y'],[366,'1Y'],[730,'2Y'],[45,'45d'],[7,'7d']]) assert.equal(periodLabel(days),label);
 for(const days of [0,-1,NaN,1.5]) assert.equal(periodLabel(days),null);
});
test('most missed uses missed count, not lowest rate, and preserves ties',()=>{
 const rows=[{itemId:'a',label:'A',done:0,eligible:1},{itemId:'b',label:'B',done:3,eligible:10},{itemId:'c',label:'C',done:1,eligible:8}];
 assert.deepEqual(mostMissedItems(rows).map(i=>[i.itemId,i.count]),[['b',7],['c',7]]);
 assert.equal(rows[0].count,undefined);
 assert.deepEqual(mostMissedItems([{itemId:'done',done:3,eligible:3},{itemId:'off',done:0,eligible:0}]),[]);
 assert.deepEqual(mostMissedItems([]),[]);
});
