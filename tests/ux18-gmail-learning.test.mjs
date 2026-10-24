import test from 'node:test';
import assert from 'node:assert/strict';
import {diaryLessonCandidates,lamLessonCandidate,isLamDigestSubject} from '../lib/gmail/content.mjs';
import {createGmailImportStore} from '../lib/gmail/import-store.mjs';
import {extractMailSchedules,importMailSchedules} from '../lib/gmail/schedule-extract.mjs';
import {harness} from './notion-http-fixture.mjs';

// Anonymous fixture preserves observed diary section hierarchy, never personal source text.
const message=(html,id='diary00001',subject='[용주 아침 다이어리] 2026-10-20')=>({id,threadId:'thread0001',internalDate:String(Date.parse('2026-10-21T01:00:00Z')),payload:{mimeType:'text/html',headers:[{name:'Subject',value:subject},{name:'From',value:'Daily digest <digest@example.invalid>'}],body:{data:Buffer.from(html).toString('base64url')}}});
const fixture='<h1>용주 아침 다이어리 — 2026-10-20</h1><h2>개인 일정</h2><p>private general section</p><h1>오늘의 Lam FPE 스터디 — Day 26</h1><p><b>주제:</b> Fixture topic<br><b>상태:</b> 교안 생성</p><h2>0. 목표와 시간</h2><p>study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content study content </p><h2>8. 퀴즈 6문항</h2><ol><li>question</li></ol><h2>정답·해설</h2><p>answer</p><h2>출처</h2><p>https://example.invalid/source</p><h1>시장·프로젝트</h1><p>unrelated market data</p>';

test('observed diary h1/h2 hierarchy extracts only lesson, quiz, answers and sources',()=>{
 const [lesson]=diaryLessonCandidates(message(fixture));assert.equal(lesson.dayNumber,26);assert.equal(lesson.lessonDate,'2026-10-20');assert.equal(lesson.receivedOn,'2026-10-21');assert.equal(lesson.topic,'Fixture topic');assert.match(lesson.body,/퀴즈/);assert.match(lesson.body,/answer/);assert.doesNotMatch(lesson.body,/private general|unrelated market/);assert.equal(lamLessonCandidate(message(fixture)),null);
});
test('Daily briefing subject variants import only bounded LAM sections with stable identity; unrelated briefings stay out',()=>{
 const daily='<h1>Daily 브리핑 — 2026-10-20</h1><h2>뉴스</h2><p>Unrelated world news.</p><h1>Lam FPE 스터디 — Day 26</h1><p><b>주제:</b> Fixture topic</p><h2>1. 목표</h2><p>'+('learning fixture '.repeat(55))+'</p><h1>개인 일정</h1><p>Doctor appointment.</p>';
 const first=diaryLessonCandidates(message(daily,'daily00001','Daily 브리핑 (2026-10-20)'));
 const renamed=diaryLessonCandidates(message(daily,'daily00001','[ Daily   브리핑 ] 2026-10-20'));
 assert.equal(first.length,1);assert.equal(first[0].lessonDate,'2026-10-20');assert.equal(first[0].sectionKey,renamed[0].sectionKey);assert.doesNotMatch(first[0].body,/world news|Doctor appointment/);
 assert.equal(isLamDigestSubject('Daily 브리핑 (2026.10.23)'),true);
 assert.deepEqual(diaryLessonCandidates(message('<h1>Daily 브리핑</h1><h2>뉴스</h2><p>LAM 연구소 채용 동향 요약입니다. Day 27 인터뷰 안내.</p><h2>개인 일정</h2><p>Day 28 여행 일정.</p>','daily00002','Daily 브리핑 2026.10.23')),[]);
 assert.deepEqual(diaryLessonCandidates(message(daily,'daily00003','LAM 개인 연구 — Day 26')),[]);
});
test('multiple sections split; h2 retrospective boundary and invalid dates never become lesson content/dates',()=>{
 const input='<h1>용주 아침 다이어리 — 2026-02-30</h1><h2>Lam Day 10</h2><p>short lesson</p><h2>2026-10-18 일요일 7일 회고</h2><p>not a lesson</p><h2>Lam Day 11</h2><p>another lesson</p>';
 const items=diaryLessonCandidates(message(input));assert.equal(items.length,2);assert.equal(items[0].lessonDate,null);assert.doesNotMatch(items[0].body,/not a lesson/);assert.notEqual(items[0].sectionKey,items[1].sectionKey);
});
test('summary-only diary without bounded LAM lesson is not falsely imported as full teaching material',()=>{assert.deepEqual(diaryLessonCandidates(message('<p><b>Lam 주제</b>: Day 13 — Fixture<br>상세 교안은 첨부 PPTX</p>')),[]);});
test('section import is idempotent and keeps received date, explicit lesson date and source identity',async()=>{
 const h=await harness();try{
 await h.db().prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('lam','u','LAM','active','1','1')").run();
 const store=createGmailImportStore(h.db());assert.equal((await store.importDiarySections({userId:'u',message:message(fixture),projectId:'lam',now:1})).importedSections,1);
 const lessons=await store.list('u');assert.equal(lessons.length,1);assert.equal(lessons[0].messageId,'diary00001');assert.equal(lessons[0].dayNumber,26);assert.equal(lessons[0].lessonDate,'2026-10-20');assert.equal(lessons[0].receivedOn,'2026-10-21');
 await h.db().prepare("UPDATE library_items SET body='user saved edit' WHERE user_id='u'").run();assert.equal((await store.importMessage({userId:'u',message:message(fixture),now:2})).duplicate,true);assert.equal((await h.db().prepare("SELECT body FROM library_items WHERE user_id='u'").first()).body,'user saved edit');assert.deepEqual(await store.list('other'),[]);
 }finally{await h.close();}
});
test('schedule rules accept explicit date deadlines and retain times/changes/missing year as uncertain candidates',()=>{
 const items=extractMailSchedules('제출 마감: 2026-10-28\n회의 일정 2026-10-29 14:00\n내일 신청 마감\n제출 마감 변경: 2026-10-30\ninvalid 마감 2026-02-30');assert.equal(items.length,5);assert.equal(items[0].automatic,true);assert.equal(items[0].dueOn,'2026-10-28');assert.ok(items.slice(1).every(x=>!x.automatic));assert.equal(items[2].dueOn,null);assert.equal(items[4].dueOn,null);
});
test('same-thread schedule changes use the same action key as the original deadline',()=>{
 const [original]=extractMailSchedules('제출 마감: 2026-10-28'),[changed]=extractMailSchedules('제출 마감 변경: 2026-10-30'),[cancelled]=extractMailSchedules('제출 마감 취소: 2026-10-30');assert.equal(original.actionKey,changed.actionKey);assert.equal(original.actionKey,cancelled.actionKey);
});
test('auto deadline creates reversible local step and thread resend preserves user edit without duplicating',async()=>{
 const h=await harness();try{
 const db=h.db();await db.prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('p','u','Project','active','1','1')").run();
 await db.prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES('u','Label_1','Test','p','general_requests',1,1,1,1)").run();
 for(const id of ['message01','message02']){await db.prepare("INSERT INTO library_items(id,user_id,kind,title,source_service,dedupe_key,received_on,body,created_at,updated_at) VALUES(?,'u','other','Test','gmail',?,'2026-10-20','제출 마감: 2026-10-28','1','1')").bind(id,id).run();await db.prepare("INSERT INTO gmail_project_messages(user_id,message_id,thread_id,label_id,project_id,library_id,category,received_at,subject,original_url,body_hash,mapping_state,has_attachment,imported_at) VALUES('u',?,'thread0001','Label_1','p',?,'general_requests',1,'Test','https://mail.google.com/','hash','mapped',0,1)").bind(id,id).run();}
 const args={db,userId:'u',projectId:'p',threadId:'thread0001',body:'제출 마감: 2026-10-28',originalUrl:'https://mail.google.com/',now:1};assert.equal((await importMailSchedules({...args,messageId:'message01'})).added,1);
 await db.prepare("UPDATE project_steps SET title='user edited',due_on='2026-11-01' WHERE user_id='u'").run();assert.equal((await importMailSchedules({...args,messageId:'message02'})).added,0);const rows=await db.prepare("SELECT title,due_on AS dueOn FROM project_steps WHERE user_id='u'").all();assert.deepEqual(rows.results,[{title:'user edited',dueOn:'2026-11-01'}]);
 }finally{await h.close();}
});

import {pptxLessonSlides,diaryAttachmentCandidates} from '../lib/gmail/diary-pptx.mjs';
function zip(files){const locals=[],central=[];let offset=0;for(const [name,xml] of files){const n=Buffer.from(name),data=Buffer.from(xml),local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50);local.writeUInt32LE(data.length,18);local.writeUInt32LE(data.length,22);local.writeUInt16LE(n.length,26);const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);locals.push(local,n,data);central.push(c,n);offset+=local.length+n.length+data.length;}const cs=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(files.length,10);end.writeUInt32LE(cs.length,12);end.writeUInt32LE(offset,16);return Buffer.concat([...locals,cs,end]);}
const slide=lines=>'<p:sld><a:txBody>'+lines.map(s=>'<a:p><a:r><a:t>'+s+'</a:t></a:r></a:p>').join('')+'</a:txBody></p:sld>';
test('PPTX rules extract only explicit LAM slide, exclude completion evidence and retain attachment provenance',async()=>{
 const bytes=zip([['ppt/slides/slide5.xml',slide(['Lam Day 13','Fixture chamber checks','Concept A','Source: example.invalid'])],['ppt/slides/slide6.xml',slide(['학습 완료 증거','교안 생성됨'])],['../evil.xml','not read']]);
 const slides=pptxLessonSlides(bytes);assert.equal(slides.length,1);assert.equal(slides[0].dayNumber,13);assert.doesNotMatch(slides[0].body,/완료/);
 const m=message('<p>Lam 주제: Day 13. 상세 교안은 첨부.</p>');m.payload={mimeType:'multipart/mixed',headers:m.payload.headers,parts:[m.payload,{mimeType:'application/vnd.openxmlformats-officedocument.presentationml.presentation',filename:'diary.pptx',body:{attachmentId:'attachment001',size:bytes.length}}]};
 const lessons=await diaryAttachmentCandidates({message:m,transport:{attachment:async()=>({size:bytes.length,data:bytes.toString('base64url')})},token:'mock'});assert.equal(lessons.length,1);assert.equal(lessons[0].sourceSlide,5);assert.equal(lessons[0].sourceAttachmentId,'attachment001');assert.equal(lessons[0].completeness,'attachment_excerpt');
 assert.throws(()=>pptxLessonSlides(Buffer.alloc(524289)));assert.throws(()=>pptxLessonSlides(Buffer.from('not an archive')));
});
test('same Day summary block before full diary lesson does not duplicate a lesson',()=>{
 const html='<h1>용주 아침 다이어리 — 2026-10-20</h1><p># Lam Day 26</p><p>Summary only</p>'+fixture;
 const lessons=diaryLessonCandidates(message(html));assert.equal(lessons.length,1);assert.equal(lessons[0].completeness,'inline_section');
});

import {handleGmailWorkspaceRequest} from '../lib/gmail/workspaces-api.mjs';
import {buildLessonIndex} from '../lib/lam/lesson-parse.mjs';
test('local binding disconnect works after auth expiry and preserves imported records with version conflict isolation',async()=>{
 const h=await harness();try{
 const db=h.db();await db.prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('p','u','Project','active','1','1')").run();await db.prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES('u','Label_1','Deleted remotely','p','general_requests',1,1,1,1)").run();
 const args={path:['bindings','Label_1'],owner:'u',user:{email:'owner@example.invalid'},db,connection:null,transport:{},config:{},now:()=>2};
 const result=await handleGmailWorkspaceRequest({...args,request:new Request('https://app.local/api/gmail/bindings/Label_1',{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({expectedVersion:1})})});assert.equal(result.status,200);assert.equal((await result.json()).recordsPreserved,true);assert.equal((await db.prepare("SELECT active FROM gmail_project_bindings WHERE user_id='u'").first()).active,0);
 await assert.rejects(handleGmailWorkspaceRequest({...args,request:new Request('https://app.local/api/gmail/bindings/Label_1',{method:'DELETE',body:JSON.stringify({expectedVersion:1})})}),/version_conflict/);
 }finally{await h.close();}
});
test('learning index carries diary section and attachment provenance without mistaking generated teaching material for user completion',()=>{
 const [lesson]=buildLessonIndex([{id:'x',title:'2026-10-20 | Day 26 | Topic',receivedOn:'2026-10-21',summary:JSON.stringify({version:1,sourceKind:'morning_diary_lam_section',sourceMessageId:'source0001',sourceThreadId:'thread0001',lessonDate:'2026-10-20',dayNumber:26,receivedAt:123,sectionKey:'slide-5',sourceHeading:'Lam Day 26',sourceAttachmentId:'att',sourceSlide:5,completeness:'attachment_excerpt'})}],[]);assert.equal(lesson.gmailMessageId,'source0001');assert.equal(lesson.sourceSlide,5);assert.equal(lesson.completeness,'attachment_excerpt');assert.equal(lesson.receivedAt,123);assert.equal(lesson.records.length,0);assert.equal(lesson.summary,undefined);
});

import {conditionGuard} from '../lib/notion/d1-core.mjs';
test('late section import rolls back on caller connection/binding/lease guard failure',async()=>{
 const h=await harness();try{const db=h.db(),store=createGmailImportStore(db);
 await assert.rejects(store.importDiarySections({userId:'u',message:message(fixture),writeGuards:()=>[conditionGuard(db,'1=0',[])]}));
 assert.equal((await db.prepare("SELECT count(*) AS n FROM library_items WHERE user_id='u'").first()).n,0);
 }finally{await h.close();}
});

import {createGmailTransport} from '../lib/gmail/transport.mjs';
test('Gmail transport classifies upstream HTTP/network/timeout/redirect/JSON errors without echoing provider payload',async()=>{
 const response=(status,body)=>({status,ok:status>=200&&status<300,json:async()=>body});
 for(const [status,body,code] of [[401,{error:'invalid_grant',error_description:'secret response text'},'gmail_auth_expired'],[403,{error:'access_denied'},'gmail_permission_error'],[429,{error:'rateLimitExceeded'},'gmail_rate_limited'],[503,{error:'private payload'},'gmail_http_503']]){
  const transport=createGmailTransport({clientId:'x',clientSecret:'x',redirectUri:'https://app.invalid',fetchImpl:async()=>response(status,body)});
  await assert.rejects(transport.profile('token'),error=>error.message===code&&!error.message.includes('private'));
 }
 const transportFor=fn=>createGmailTransport({clientId:'x',clientSecret:'x',redirectUri:'https://app.invalid',fetchImpl:fn});
 await assert.rejects(transportFor(async()=>{throw new TypeError('do not expose URL token');}).profile('secret'),/gmail_network_error/);
 await assert.rejects(transportFor(async()=>{const e=new Error('timed out');e.name='TimeoutError';throw e;}).profile('secret'),/gmail_timeout/);
 await assert.rejects(transportFor(async()=>response(302,{})).profile('secret'),/gmail_redirect_rejected/);
 await assert.rejects(transportFor(async()=>({status:200,ok:true,json:async()=>{throw new Error('body leaked');}})).profile('secret'),/gmail_invalid_response/);
});
test('diary section links exact independent lesson evidence without modifying the original',async()=>{
 const h=await harness();try{
 const db=h.db(),store=createGmailImportStore(db),diary=message(fixture),item=diaryLessonCandidates(diary)[0];
 const independent={id:'original001',threadId:'originalthread',internalDate:diary.internalDate,payload:{mimeType:'text/plain',headers:[{name:'Subject',value:'[용주 Lam 데일리 스터디] 2026-10-20 | Day 26 | Fixture topic'}],body:{data:Buffer.from(item.body).toString('base64url')}}};
 assert.equal((await store.importMessage({userId:'u',message:independent})).imported,true);await store.importDiarySections({userId:'u',message:diary});const lessons=await store.list('u'),section=lessons.find(x=>x.sectionKey);assert.equal(section.relatedMessageId,'original001');assert.equal(section.sameBody,true);assert.equal(lessons.length,2);assert.equal((await db.prepare("SELECT count(*) AS n FROM gmail_imports WHERE user_id='u'").first()).n,1);
 }finally{await h.close();}
});

test('negated, illustrative, tentative and confirmation-needed dates remain review candidates',()=>{
 const lines=['마감 없음: 2026-10-28','예시 제출 마감: 2026-10-28','2026-10-28 마감인지 확인 필요','마감 예정: 2026-10-28','마감 가안: 2026-10-28','기한 미정: 2026-10-28','example deadline 2026-10-28','tentative due 2026-10-28'];
 const items=extractMailSchedules(lines.join('\n'));assert.equal(items.length,lines.length);assert.ok(items.every(item=>item.automatic===false&&item.dueState==='uncertain'));assert.equal(extractMailSchedules('제출 마감: 2026-10-28')[0].automatic,true);
});
