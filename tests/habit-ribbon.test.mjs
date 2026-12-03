import test from 'node:test';
import assert from 'node:assert/strict';
import {habitTrail,RIBBON_VIEW as V} from '../lib/ui/habit-ribbon.mjs';
test('partial trail ends at actual completion, not at full width',()=>{const t=habitTrail(76,2);assert.equal(t.x,239.04);assert.ok(t.surface.includes('239.04'));assert.ok(!t.surface.includes('312'));assert.equal(t.contours.length,5);});
test('unknown and zero never paint earned progress',()=>{assert.equal(habitTrail(null).known,false);assert.equal(habitTrail(null).surface,'');assert.equal(habitTrail(0).surface,'');assert.equal(habitTrail(0).x,8);assert.equal(habitTrail(0).known,true);});
test('limits clamp honestly and all circular coordinates stay finite',()=>{assert.equal(habitTrail(140).x,312);assert.equal(habitTrail(-20).x,8);for(let i=0;i<3;i++)for(const rate of [0,1,25,50,76,95,100]){const t=habitTrail(rate,i),r=V.radius-i*24-12;assert.ok(Math.abs((t.x-160)**2+(t.y-300)**2-r*r)<1e-8);assert.ok(!t.surface.includes('NaN'));}});
test('adjacent bands share the same circular boundary',()=>{assert.match(habitTrail(100,0).surface,/A262 262/);assert.match(habitTrail(100,1).surface,/A262 262/);assert.ok(habitTrail(50).y<habitTrail(0).y,'round crest rises above both ends');});
