import test from 'node:test';
import assert from 'node:assert/strict';
import {HABIT_STAGES,habitStageAt} from '../lib/personal-os/habit-stages.mjs';
import {habitStrength,milestones,STRENGTH_HALF_LIFE} from '../lib/personal-os/item-insights.mjs';
test('five growth stages partition the whole index, from seed to roots',()=>{
 assert.deepEqual(HABIT_STAGES.map(s=>[s.key,s.min]),[['seed',0],['sprout',20],['flower',40],['fruit',60],['rooted',80]]);
 for(const [value,key] of [[0,'seed'],[19,'seed'],[20,'sprout'],[39,'sprout'],[40,'flower'],[59,'flower'],[60,'fruit'],[79,'fruit'],[80,'rooted'],[100,'rooted']])assert.equal(habitStageAt(value).key,key);
});
test('existing weighted scores reach the five stages without rewriting records or the score formula',()=>{
 for(const [n,key] of [[0,'seed'],[5,'sprout'],[10,'flower'],[20,'fruit'],[35,'rooted']]){
  const byDate=Object.fromEntries(Array.from({length:n},(_,i)=>[new Date(Date.UTC(2026,9,1+i)).toISOString().slice(0,10),'done']));
  const r=habitStrength({byDate,startDate:'2026-10-01',endDate:'2026-11-30',today:'2026-11-30'});
  assert.equal(r.stage,key);assert.equal(r.value,Math.round((1-Math.pow(.5,n/STRENGTH_HALF_LIFE))*100));
 }
});
test('next stage milestones use the same boundaries and need the actual first crossing count',()=>{
 const m=Math.pow(.5,1/STRENGTH_HALF_LIFE);
 for(const value of [0,19,20,39,40,59,60,79]){
  const goal=milestones({insights:{done:0,streak:{current:0}},strength:{value,rawValue:value}}).find(g=>g.kind==='stage');
  assert.equal(goal.goal,HABIT_STAGES.find(s=>s.min>value).min);
  const after=n=>Math.round((1-(1-value/100)*m**n)*100);
  assert.ok(after(goal.left)>=goal.goal);assert.ok(after(goal.left-1)<goal.goal);
 }
 assert.equal(milestones({insights:{done:0,streak:{current:0}},strength:{value:80}}).some(g=>g.kind==='stage'),false);
});
