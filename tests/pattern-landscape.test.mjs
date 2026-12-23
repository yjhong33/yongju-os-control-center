import test from 'node:test';
import assert from 'node:assert/strict';
import {PATTERN_LANDSCAPE_PATH,patternPeriodLight} from '../lib/ui/pattern-landscape.mjs';
const base={startDate:'2026-11-12',endDate:'2026-12-11'};
test('light uses elapsed calendar days and an inclusive configured period, not completion',()=>{
 const p=patternPeriodLight({...base,today:'2026-12-05'});assert.equal(p.elapsed,23);assert.equal(p.totalDays,30);assert.ok(Math.abs(p.progress-23/30*100)<1e-9);assert.ok(Math.abs(p.x-320*23/30)<1e-9);
 const longer=patternPeriodLight({...base,endDate:'2026-12-12',today:'2026-12-05'});assert.equal(longer.totalDays,31);assert.ok(Math.abs(longer.progress-23/31*100)<1e-9);
});
test('start, final active day, future and completed projects are bounded',()=>{
 assert.equal(patternPeriodLight({...base,today:'2026-11-11'}).progress,0);assert.equal(patternPeriodLight({...base,today:base.startDate}).elapsed,0);
 assert.equal(patternPeriodLight({...base,today:base.endDate}).elapsed,29);assert.equal(patternPeriodLight({...base,today:'2026-12-12'}).progress,100);
 const one={startDate:'2026-12-05',endDate:'2026-12-05'};assert.equal(patternPeriodLight({...one,today:'2026-12-05'}).progress,0);assert.equal(patternPeriodLight({...one,today:'2026-12-06'}).progress,100);
});
test('leap and invalid periods stay truthful',()=>{
 assert.equal(patternPeriodLight({startDate:'2024-02-28',endDate:'2024-03-01',today:'2024-02-29'}).elapsed,1);
 for(const v of [{},{startDate:'2026-02-30',endDate:'2026-03-02',today:'2026-03-01'},{...base,endDate:'2026-11-01',today:'2026-12-05'}])assert.equal(patternPeriodLight(v),null);
});
test('artwork remains identical as time and independent data change; the light follows its contour',()=>{
 const shape=PATTERN_LANDSCAPE_PATH;assert.ok(shape.startsWith('M 0 '));assert.ok(shape.endsWith('320 114'));
 for(let n=0;n<=30;n++){const today=new Date(Date.parse(base.startDate+'T00:00:00Z')+n*864e5).toISOString().slice(0,10),p=patternPeriodLight({...base,today});assert.ok(p.x>=0&&p.x<=320&&p.y>=80&&p.y<=143);assert.equal(PATTERN_LANDSCAPE_PATH,shape);}
});
