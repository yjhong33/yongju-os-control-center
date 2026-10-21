import test from 'node:test';
import assert from 'node:assert/strict';
import {buildLessonIndex,parseLessonTitle} from '../lib/lam/lesson-parse.mjs';
import {lamLessonCandidate} from '../lib/gmail/content.mjs';
test('class dates remain explicit across KST arrival midnight; unknown and invalid class dates stay unlinked',()=>{
 const subject='[용주 Lam 스터디] 2026-10-20 | Day 8 | Topic';
 const candidate=lamLessonCandidate({id:'message01',threadId:'thread01',internalDate:String(Date.parse('2026-10-20T15:01:00Z')),payload:{mimeType:'text/plain',headers:[{name:'Subject',value:subject}],body:{data:Buffer.from('Lesson\nQuiz\nAnswer').toString('base64url')}}});
 assert.equal(candidate.receivedOn,'2026-10-21');assert.equal(candidate.lessonDate,'2026-10-20');
 const rows=buildLessonIndex([{id:'original',title:subject,receivedOn:candidate.receivedOn},{id:'supplement',title:'[용주 Lam 스터디 보강] 2026-10-20 | Day 8 | Extra',receivedOn:'2026-10-22'},{id:'unknown',title:'Day 9, date not provided',receivedOn:'2026-10-21'}],[{dayNumber:8,studyDate:'2026-10-23'}]);
 assert.equal(rows[0].lessonDate,'2026-10-20');assert.equal(rows[0].records[0].studyDate,'2026-10-23');assert.equal(rows[0].siblings[0].id,'supplement');assert.equal(rows[2].lessonDate,null);assert.equal(rows.filter(x=>x.lessonDate).length,2);
 assert.equal(parseLessonTitle('[용주 Lam 스터디] 2026-02-30 | Day 8 | Invalid').lessonDate,null);
});
