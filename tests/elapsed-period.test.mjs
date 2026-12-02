import test from 'node:test';
import assert from 'node:assert/strict';
import {elapsedPeriod} from '../lib/projects/elapsed-period.mjs';
test('elapsed percentage means inclusive day position, including the owner’s 10/30 example',()=>{
 assert.deepEqual(elapsedPeriod({startDate:'2026-11-24',endDate:'2026-12-23',today:'2026-12-03'}),{day:10,totalDays:30,rate:33});
 assert.deepEqual(elapsedPeriod({startDate:'2026-11-12',endDate:'2026-12-11',today:'2026-12-03'}),{day:22,totalDays:30,rate:73});
});
test('future, completed and one-day periods are bounded',()=>{
 const period={startDate:'2026-12-03',endDate:'2026-12-03'};
 assert.deepEqual(elapsedPeriod({...period,today:'2026-12-02'}),{day:0,totalDays:1,rate:0});
 assert.deepEqual(elapsedPeriod({...period,today:'2026-12-03'}),{day:1,totalDays:1,rate:100});
 assert.deepEqual(elapsedPeriod({...period,today:'2027-01-01'}),{day:1,totalDays:1,rate:100});
});
test('leap dates count actual calendar days and invalid or absent periods stay unknown',()=>{
 assert.deepEqual(elapsedPeriod({startDate:'2024-02-28',endDate:'2024-03-01',today:'2024-02-29'}),{day:2,totalDays:3,rate:67});
 for(const dates of [{},{startDate:'2026-02-30',endDate:'2026-03-02'},{startDate:'2026-12-04',endDate:'2026-12-03'}])assert.equal(elapsedPeriod({...dates,today:'2026-12-03'}),null);
});
