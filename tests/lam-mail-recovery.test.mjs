import test from 'node:test';
import assert from 'node:assert/strict';
import {diaryLessonCandidates} from '../lib/gmail/content.mjs';
import {createGmailImportStore} from '../lib/gmail/import-store.mjs';
import {createGmailApi} from '../lib/gmail/api.mjs';
import {sealGmail} from '../lib/gmail/crypto.mjs';
import {GMAIL_READ_SCOPE} from '../lib/gmail/transport.mjs';
import {harness} from './notion-http-fixture.mjs';

const message=(heading='D · Lam FPE 스터디 — Day 29',id='daily00029',extra='')=>({id,threadId:id,internalDate:String(Date.parse('2026-10-24T00:00:00Z')),labelIds:['Label_1'],payload:{mimeType:'text/html',headers:[{name:'Subject',value:'[Daily 브리핑] 2026-10-24 | Synthetic'},{name:'From',value:'Owner <owner@example.invalid>'},{name:'To',value:'owner@example.invalid'}],body:{data:Buffer.from(`<h1>Daily 브리핑</h1><p>2026-10-24</p><h2>A · 오늘의 방향</h2><p>Schedule private</p><h2>${heading}</h2><h3>학습 개념</h3><p>${'Coordinate comparison exercise. '.repeat(20)}${extra}</p><h3>복습 질문 3개</h3><p>Question</p><h3>정답·해설</h3><p>Answer</p><h2>피드백 하나</h2><p>Unrelated daily feedback</p><h2>Lam HR 안내</h2><p>HR private</p>`).toString('base64url')}}});
test('observed Daily h2 variants normalize prefix, FPE, study, separators and spaces without importing unrelated sections',()=>{
 for(const title of ['D · Lam FPE 스터디 — Day 29','D · Lam FPE — Day 30','D · Lam FPE 스터디 — Day 31','Lam Day 29','오늘의 Lam FPE 스터디 – Day29','Ｄ：Ｌａｍ　ＦＰＥ　스터디｜Ｄａｙ 29','D. Lam FPE- Day 29','D · LamFPE스터디:Day29']){
  const items=diaryLessonCandidates(message(title));assert.equal(items.length,1,title);assert.ok([29,30,31].includes(items[0].dayNumber));assert.equal(items[0].lessonDate,'2026-10-24');assert.match(items[0].body,/Question/);assert.match(items[0].body,/Answer/);assert.doesNotMatch(items[0].body,/Schedule private|Unrelated daily feedback|HR private/);
 }
 for(const title of ['D · Lam HR 안내 — Day 29','C · 시장 Day 29','Laminar Day 29','Lam FPE 스터디 안내','Lam FPE HR Day 29'])assert.deepEqual(diaryLessonCandidates(message(title)),[],title);
});
test('plain text section boundaries stop at prefixed market, schedule and HR headings',()=>{
 for(const boundary of ['C · 시장 개장 전','B · 일정·챙길 메일','Lam HR 안내','E · 포장재와 창업지원']){
  const m=message();m.payload.mimeType='text/plain';m.payload.body.data=Buffer.from(`Daily 브리핑\n2026-10-24\nD · Lam FPE — Day 29\nLesson\n${boundary}\nPRIVATE`).toString('base64url');
  const [item]=diaryLessonCandidates(m);assert.ok(item);assert.equal(item.body,'Lesson');
 }
 const m=message();m.payload.headers[0].value='HR Daily newsletter';assert.deepEqual(diaryLessonCandidates(m),[]);
});
test('existing-message replay fills only missing sections, preserves edited originals and stores content revisions separately and idempotently',async()=>{
 const h=await harness();try{const db=h.db(),store=createGmailImportStore(db),m=message();
  await store.importDiarySections({userId:'u',message:m,projectId:'project'});const [first]=await store.list('u');
  await db.prepare("UPDATE library_items SET body='User annotation',read_at='kept',archived_at='kept' WHERE user_id='u' AND id=?").bind(first.libraryId).run();
  assert.equal((await store.importDiarySections({userId:'u',message:m})).duplicateSections,1);
  const changed=message(undefined,undefined,'Revised source');assert.equal((await store.importDiarySections({userId:'u',message:changed})).importedSections,1);assert.equal((await store.importDiarySections({userId:'u',message:changed})).duplicateSections,1);
  const rows=await store.list('u');assert.equal(rows.length,2);const revision=rows.find(r=>r.deliveryKind==='revision');assert.equal(revision.relatedLibraryId,first.libraryId);
  assert.deepEqual(await db.prepare("SELECT body,read_at,archived_at FROM library_items WHERE id=?").bind(first.libraryId).first(),{body:'User annotation',read_at:'kept',archived_at:'kept'});
  assert.equal((await db.prepare('SELECT count(*) AS n FROM gmail_imports').first()).n,0);
  const additional=message('Lam Day 30','daily00030');assert.equal((await store.importDiarySections({userId:'u',message:additional})).importedSections,1);assert.deepEqual(await store.list('other'),[]);
 }finally{await h.close();}
});
test('bounded recovery authenticates owner and exact selected label, rejects scope expansion, preserves cursor and retry identity',async()=>{
 const h=await harness();try{const db=h.db(),key=Buffer.alloc(32,41).toString('base64url'),email='owner@example.invalid',m=message(),calls=[];let currentUser={userId:'u',email};
  const config={clientId:'fixture',clientSecret:'fixture',tokenKey:key,redirectUri:'https://app.local/api/gmail/callback'};
  await db.prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation) VALUES('u',?,?,'connected',1)").bind(await sealGmail('refresh',key,'u'),GMAIL_READ_SCOPE).run();
  await db.prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES('u','Label_1','Daily','project','lam_study',1,1,1,1)").run();
  const transport={refresh:async()=>({access_token:'fixture',scope:GMAIL_READ_SCOPE}),profile:async()=>email,userLabels:async()=>[{id:'Label_1',name:'Daily'}],read:async(_t,id)=>{calls.push(id);return structuredClone(m);}};
  const api=createGmailApi({getUser:async()=>currentUser,getDb:()=>db,getTransport:()=>transport,getConfig:()=>config,now:()=>1793000000000});
  const call=async(body,origin='https://app.local')=>{const r=await api(new Request('https://app.local/api/gmail/reprocess-learning',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)}));return {status:r.status,...await r.json()};};
  const body={labelId:'Label_1',messageIds:['daily00029']};
  assert.equal((await call(body,'https://evil.invalid')).status,403);assert.equal((await call({...body,messageIds:['1','2','3','4']})).status,400);assert.equal((await call({...body,labelId:'INBOX'})).status,409);assert.equal(calls.length,0);
  const ok=await call(body);assert.equal(ok.status,200);assert.equal(ok.source,'mock');assert.equal(ok.results[0].importedSections,1);assert.equal(ok.scheduledRun,false);
  const again=await call(body);assert.equal(again.results[0].duplicateSections,1);assert.equal(again.lessons[0].libraryId,ok.lessons[0].libraryId);
  assert.equal((await db.prepare('SELECT count(*) AS n FROM gmail_project_cursors').first()).n,0);assert.equal((await db.prepare('SELECT count(*) AS n FROM project_steps').first()).n,0);
  m.labelIds=[];assert.equal((await call(body)).status,404);m.labelIds=['Label_1'];m.payload.headers[1].value='other@example.invalid';assert.equal((await call(body)).status,404);
  currentUser={userId:'other',email};assert.equal((await call(body)).status,409);currentUser=null;assert.equal((await call(body)).status,401);
 }finally{await h.close();}
});
