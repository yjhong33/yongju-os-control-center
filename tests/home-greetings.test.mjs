import test from 'node:test';
import assert from 'node:assert/strict';
import {GREETINGS,greetingFor,slotOf} from '../lib/home/greetings.mjs';
test('all time slots have independently authored English and Korean pools',()=>{
 for(const slot of ['dawn','morning','lunch','afternoon','evening','night']){assert.ok(GREETINGS.en[slot].length>=6);assert.ok(GREETINGS.ko[slot].length>=6);}
 assert.notEqual(GREETINGS.en.any.length+GREETINGS.en.night.length,0);
 for(let day=1;day<=28;day++)for(const hour of [2,8,12,15,19,23]){
  const date=`2026-12-${String(day).padStart(2,'0')}`,pair=greetingFor(hour,date,'rain');assert.equal(pair.length,2);assert.doesNotMatch(pair[0],/[가-힣]/);assert.match(pair[1],/[가-힣]/);assert.deepEqual(pair,greetingFor(hour,date,'rain'));
  assert.doesNotMatch(pair.join(' '),/햇살 가득|Bright midday|sun is glad/);
 }
});
test('slot boundaries and overnight copy favor rest rather than task pressure',()=>{
 assert.deepEqual([4,5,10,11,13,14,16,17,20,21,23].map(slotOf),['dawn','morning','morning','lunch','lunch','afternoon','afternoon','evening','evening','night','night']);
 for(const hour of [1,23])for(let day=1;day<=14;day++){const pair=greetingFor(hour,`2026-12-${String(day).padStart(2,'0')}`);assert.doesNotMatch(pair[0],/Start with|next small step|Pick one thing/);}
 assert.ok(new Set(Array.from({length:28},(_,i)=>greetingFor(12,`2026-12-${String(i+1).padStart(2,'0')}`)[0])).size>=6);
});

test('weather is primary in every time slot and unknown conditions never invent a sky',()=>{
 const words={clear:/맑은/,cloud:/구름/,rain:/비 오는/,snow:/눈 오는/,fog:/안개/,storm:/천둥/};
 for(const [sky,word] of Object.entries(words))for(const hour of [2,8,12,15,19,23]){
  const [en,ko]=greetingFor(hour,'2026-12-03',sky);assert.match(ko,word);assert.ok(ko.length>=24);assert.ok(en.length>=50);
 }
 for(const hour of [2,8,12,15,19,23]){assert.deepEqual(greetingFor(hour,'2026-12-03','invalid'),greetingFor(hour,'2026-12-03'));assert.doesNotMatch(greetingFor(hour,'2026-12-03').join(' '),/맑은|비 오는|눈 오는|안개|천둥|구름/);}
});
