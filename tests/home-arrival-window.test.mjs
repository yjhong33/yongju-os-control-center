import test from 'node:test';
import assert from 'node:assert/strict';
import {currentKstWeekWindow,isWithinWindow,timestampMillis} from '../lib/home/arrival-window.mjs';
import {buildLamLessonDateItems} from '../lib/integrations/calendar.mjs';

test('home arrival window uses KST Monday boundaries and actual arrival timestamps',()=>{
 const monday=currentKstWeekWindow(Date.parse('2026-10-19T00:00:00+09:00'));
 assert.equal(new Date(monday.start).toISOString(),'2026-10-18T15:00:00.000Z');
 assert.equal(new Date(monday.end).toISOString(),'2026-10-25T15:00:00.000Z');
 assert.equal(isWithinWindow(monday.start,monday),true);
 assert.equal(isWithinWindow(monday.end-1,monday),true);
 assert.equal(isWithinWindow(monday.end,monday),false);
 assert.equal(isWithinWindow(Date.parse('2026-10-18T14:59:59Z'),monday),false);
 assert.equal(timestampMillis('2026-10-19'),Date.parse('2026-10-19T00:00:00Z'));
});

test('calendar Lam items use lesson date and link to saved material, never received or study date',()=>{
 const items=buildLamLessonDateItems([{messageId:'m1',libraryId:'lib1',title:'Lam class',lessonDate:'2026-10-19',dayNumber:6,receivedOn:'2026-10-20'}]);
 assert.equal(items.length,1);assert.equal(items[0].date,'2026-10-19');assert.equal(items[0].kind,'lesson');assert.equal(items[0].done,false);assert.equal(items[0].href,'/library/lib1');
 assert.deepEqual(buildLamLessonDateItems([{messageId:'m2',libraryId:'lib2',title:'no date',lessonDate:null,dayNumber:7}]),[]);
});


test('Lam calendar links the same project lesson ID/topic and never substitutes arrival or learning dates',()=>{
 const item={messageId:'shared-mail',libraryId:'lesson-42',projectId:'lam-project',title:'raw mail subject',topic:'안전 교육',lessonDate:'2026-10-19',dayNumber:6,receivedOn:'2026-10-21',studiedOn:'2026-10-22'};
 const [date]=buildLamLessonDateItems([item]);assert.equal(date.date,'2026-10-19');assert.equal(date.title,'Day 6 · 안전 교육');assert.equal(date.href,'/projects?id=lam-project&pt=learning&lesson=lesson-42');
});
