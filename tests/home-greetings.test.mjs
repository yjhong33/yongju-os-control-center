import test from 'node:test';
import assert from 'node:assert/strict';
import {GREETINGS,WARM_GREETINGS,WEATHER_GREETINGS,greetingFor,slotOf} from '../lib/home/greetings.mjs';
const hours=[2,8,12,15,19,23],date=n=>`2026-12-${String(n).padStart(2,'0')}`;
test('all slots offer complete bilingual one-topic lines, stable within the day',()=>{
 for(const slot of ['dawn','morning','lunch','afternoon','evening','night'])for(const locale of ['en','ko'])assert.ok(GREETINGS[locale][slot].length>=6);
 for(let day=1;day<=28;day++)for(const hour of hours){const pair=greetingFor(hour,date(day),'rain');assert.equal(pair.length,2);assert.doesNotMatch(pair[0],/[가-힣]/);assert.match(pair[1],/[가-힣]/);assert.deepEqual(pair,greetingFor(hour,date(day),'rain'));assert.ok(pair.every(line=>!line.includes('\n')&&!line.includes('. ')),'weather and encouragement never form a two-sentence headline');}
});
test('slot boundaries and warm overnight copy favor rest',()=>{
 assert.deepEqual([4,5,10,11,13,14,16,17,20,21,23].map(slotOf),['dawn','morning','morning','lunch','lunch','afternoon','afternoon','evening','evening','night','night']);
 for(const hour of [1,23])for(let day=1;day<=28;day++)assert.doesNotMatch(greetingFor(hour,date(day))[0],/Start with|next small step|Pick one thing/);
 assert.ok(new Set(Array.from({length:28},(_,i)=>greetingFor(12,date(i+1))[0])).size>=6);
});
test('rain, snow, storm and fog always show weather only; unknown always shows warmth',()=>{
 for(const sky of ['rain','snow','storm','fog'])for(const hour of hours)for(let day=1;day<=28;day++){
  const pair=greetingFor(hour,date(day),sky),slot=slotOf(hour);for(const [i,locale] of ['en','ko'].entries())assert.ok(WEATHER_GREETINGS[locale][sky][slot].includes(pair[i]));
 }
 for(const hour of hours)for(let day=1;day<=28;day++){
  assert.deepEqual(greetingFor(hour,date(day),'invalid'),greetingFor(hour,date(day)));
  for(const [i,locale] of ['en','ko'].entries())assert.ok(WARM_GREETINGS[locale][slotOf(hour)].includes(greetingFor(hour,date(day))[i]));
 }
});
test('ordinary days mix weather and warmth by date with matching categories across languages and slots',()=>{
 for(const sky of ['clear','cloud']){
  const categories=new Set();
  for(let day=1;day<=28;day++){
   let daily=null;
   for(const hour of hours){const slot=slotOf(hour),pair=greetingFor(hour,date(day),sky);let category=null;
    for(const [i,locale] of ['en','ko'].entries()){
     const current=WEATHER_GREETINGS[locale][sky][slot].includes(pair[i])?'weather':'warm';assert.ok(current==='weather'||WARM_GREETINGS[locale][slot].includes(pair[i]));if(category!==null)assert.equal(current,category);category=current;
    }
    if(daily!==null)assert.equal(category,daily);daily=category;categories.add(category);
   }
  }
  assert.deepEqual([...categories].sort(),['warm','weather']);
 }
});
