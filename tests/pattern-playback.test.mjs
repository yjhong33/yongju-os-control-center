import test from 'node:test';
import assert from 'node:assert/strict';
import {patternPlayback} from '../lib/ui/pattern-playback.mjs';
test('present and future wait until every real historical bar, including zero, has finished',()=>{
 const days=[20,0,60].map(rate=>({state:'past',rate})).concat([{state:'today',rate:null},{state:'future',rate:null}]);
 const p=patternPlayback(days);assert.ok(p.delays[0]<p.delays[1]&&p.delays[1]<p.delays[2]);
 assert.equal(p.historyEnd,p.delays[2]+p.duration);assert.equal(p.delays[3],p.historyEnd);assert.ok(p.delays[4]>p.delays[3]);
});
test('unknown dates and unclosed days do not invent an observed bar or extra wait',()=>{
 assert.equal(patternPlayback([{state:'past',rate:null},{state:'today',rate:null}]).historyEnd,0);
 assert.equal(patternPlayback([]).historyEnd,0);
 const p=patternPlayback(Array.from({length:30},(_,i)=>({state:i<23?'past':'future',rate:i<23?50:null})));
 assert.equal(p.delays[23],p.delays[22]+p.duration);
 const long=patternPlayback(Array.from({length:365},(_,i)=>({state:i===0?'past':'future',rate:i===0?50:null})));assert.ok(long.delays.at(-1)<=long.historyEnd+320,'long future periods never create a long placeholder cascade');
});

test('a moving-average line also finishes before the present and callout arrive',()=>{
 const p=patternPlayback([{state:'past',rate:50},{state:'today',rate:null}],true);
 assert.equal(p.historyEnd,p.lineDelay+p.lineDuration);assert.equal(p.delays[1],p.historyEnd);
 assert.equal(patternPlayback([{state:'today',rate:null}],true).historyEnd,0);
});
