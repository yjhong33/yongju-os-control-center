import test from 'node:test';
import assert from 'node:assert/strict';
import {harness} from './notion-http-fixture.mjs';
import {sealGmail} from '../lib/gmail/crypto.mjs';
import {GMAIL_READ_SCOPE} from '../lib/gmail/transport.mjs';
import {runScheduledLearningSync} from '../lib/gmail/scheduled-learning.mjs';
import {decodeProjectCursor,encodeProjectCursor} from '../lib/gmail/project-cursor.mjs';
import {createGmailApi} from '../lib/gmail/api.mjs';

const key=Buffer.alloc(32,19).toString('base64url'),owner='google:fixture-owner',email='owner@example.invalid',started=Date.parse('2026-10-23T15:00:00Z');
const b64=value=>Buffer.from(value).toString('base64url');
const lessonBody='<h1>용주 아침 다이어리 — 2026-10-20</h1><h2>개인 일정</h2><p>unrelated fixture</p><h1>오늘의 Lam FPE 스터디 — Day 26</h1><p><b>주제:</b> fixture topic</p><h2>1. 목표와 시간</h2><p>'+('learning material fixture '.repeat(80))+'</p><h2>8. 퀴즈 6문항</h2><ol><li>fixture question</li></ol><h2>정답·해설</h2><p>fixture answer</p>';

test('cursor envelope preserves opaque historical Gmail pagination state',()=>{
 const encoded=encodeProjectCursor({historyToken:'history-page-2',scheduled:{watermarkSec:123}});assert.deepEqual(decodeProjectCursor(encoded),{v:1,historyToken:'history-page-2',scheduled:{watermarkSec:123}});assert.deepEqual(decodeProjectCursor('legacy-page-token'),{historyToken:'legacy-page-token',scheduled:null});assert.equal(encodeProjectCursor({historyToken:null,scheduled:null}),null);
});

test('manual Daily/Study learning check never reads other saved Gmail labels',async()=>{
 const h=await harness();try{
  const db=h.db();await db.prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('lam',?,'Lam Onboarding','active','1','1')").bind(owner).run();
  await db.prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation,last_read_at,failure) VALUES(?,?,?,'connected',1,NULL,NULL)").bind(owner,await sealGmail('refresh-token',key,owner),GMAIL_READ_SCOPE).run();
  const entries=[['Label_1','Daily'],['Label_2','Study'],['Label_3','Patents']];for(const [labelId,labelName] of entries)await db.prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES(?,?,?,'lam','lam_study',1,1,1,1)").bind(owner,labelId,labelName).run();
  const requested=[],transport={refresh:async()=>({access_token:'access',scope:GMAIL_READ_SCOPE}),profile:async()=>email,userLabels:async()=>entries.map(([id,name])=>({id,name,type:'user'})),listUserLabel:async(_token,labelId,options)=>{requested.push(labelId);assert.equal(options.maxResults,20);return{messages:[]};}};
  const api=createGmailApi({getUser:async()=>({userId:owner,email}),getDb:()=>db,getTransport:()=>transport,getConfig:()=>({clientId:'fixture',clientSecret:'fixture',tokenKey:key,redirectUri:'https://app.example.invalid/api/gmail/callback'}),getSource:()=>"google_remote",now:()=>started});
  const response=await api(new Request('https://app.example.invalid/api/gmail/sync-recent',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({learningOnly:true})})),body=await response.json();assert.equal(response.status,200,JSON.stringify(body));assert.deepEqual(body.checkedLabels,['Daily','Study']);assert.deepEqual(requested,['Label_1','Label_2']);
 }finally{await h.close();}
});

test('attachment permission failure remains visible while inline Daily LAM lessons and mail are saved',async()=>{
 const h=await harness();try{
  const db=h.db();await db.prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('lam',?,'Lam Onboarding','active','1','1')").bind(owner).run();await db.prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation,last_read_at,failure) VALUES(?,?,?,'connected',1,NULL,NULL)").bind(owner,await sealGmail('refresh-token',key,owner),GMAIL_READ_SCOPE).run();await db.prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES(?,'Label_1','Daily','lam','lam_study',1,1,1,1)").bind(owner).run();
  const message={id:'dailyfixture01',threadId:'dailythread01',internalDate:String(Date.parse('2026-10-21T01:00:00Z')),payload:{mimeType:'multipart/mixed',headers:[{name:'Subject',value:'Daily 브리핑 (2026-10-20)'},{name:'From',value:'Daily fixture <daily@example.invalid>'}],parts:[{mimeType:'text/html',body:{data:b64(lessonBody)}},{mimeType:'application/vnd.openxmlformats-officedocument.presentationml.presentation',filename:'lesson.pptx',body:{attachmentId:'attachment01',size:100}}]}};
  const transport={refresh:async()=>({access_token:'access',scope:GMAIL_READ_SCOPE}),profile:async()=>email,userLabels:async()=>[{id:'Label_1',name:'Daily',type:'user'}],listUserLabel:async()=>({messages:[{id:message.id}]}),read:async()=>message,attachment:async()=>{throw new Error('gmail_permission_error');}};
  const api=createGmailApi({getUser:async()=>({userId:owner,email}),getDb:()=>db,getTransport:()=>transport,getConfig:()=>({clientId:'fixture',clientSecret:'fixture',tokenKey:key,redirectUri:'https://app.example.invalid/api/gmail/callback'}),now:()=>started});const response=await api(new Request('https://app.example.invalid/api/gmail/sync-recent',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})),body=await response.json();assert.equal(response.status,200,JSON.stringify(body));assert.equal(body.imported,1);assert.equal(body.attachmentErrors,1);assert.deepEqual(body.attachmentWarningCodes,['gmail_permission_error']);
  const lesson=await db.prepare("SELECT count(*) AS n FROM library_items WHERE user_id=? AND kind='learning_sheet' AND dedupe_key LIKE 'gmail-section:%'").bind(owner).first();assert.equal(lesson.n,1);const stored=await db.prepare("SELECT count(*) AS n FROM gmail_project_messages WHERE user_id=? AND message_id=?").bind(owner,message.id).first();assert.equal(stored.n,1);
 }finally{await h.close();}
});

test('daily Worker resumes both labels past 20 messages and deduplicates cross-label learning imports',async()=>{
 const h=await harness(),previousFetch=globalThis.fetch;try{
  const db=h.db();await db.prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('lam',?,'Lam Onboarding','active','1','1')").bind(owner).run();
  const tokenEnc=await sealGmail('refresh-token',key,owner);await db.prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation,last_read_at,failure) VALUES(?,?,?,'connected',1,NULL,NULL)").bind(owner,tokenEnc,GMAIL_READ_SCOPE).run();
  for(const [labelId,labelName] of [['Label_1','Daily'],['Label_2','Study']])await db.prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES(?,?,?,?, 'lam_study',1,1,1,1)").bind(owner,labelId,labelName,'lam').run();
  const messages=Array.from({length:21},(_,i)=>{const id=`daily${String(i+1).padStart(6,'0')}`;return{id,threadId:`thread${String(i+1).padStart(5,'0')}`,internalDate:String(Date.parse('2026-10-20T06:00:00Z')+i*1000),payload:{mimeType:'text/html',headers:[{name:'Subject',value:'[용주 아침 다이어리] 2026-10-20'},{name:'From',value:'Daily fixture <daily@example.invalid>'}],body:{data:b64(lessonBody)}}};});
  const calls=[];globalThis.fetch=async input=>{const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);calls.push(url.href);if(url.hostname==='oauth2.googleapis.com')return Response.json({access_token:'access',scope:GMAIL_READ_SCOPE});if(url.pathname.endsWith('/profile'))return Response.json({emailAddress:email});if(url.pathname.endsWith('/labels'))return Response.json({labels:[{id:'Label_1',name:'Daily',type:'user'},{id:'Label_2',name:'Study',type:'user'}]});if(url.pathname.endsWith('/messages')){const label=url.searchParams.get('labelIds'),page=url.searchParams.get('pageToken'),query=url.searchParams.get('q'),after=Number(/after:(\d+)/.exec(query??'')?.[1]??0),before=Number(/before:(\d+)/.exec(query??'')?.[1]??Number.MAX_SAFE_INTEGER),window=messages.filter(m=>Number(m.internalDate)/1000>after&&Number(m.internalDate)/1000<before),slice=page?window.slice(20):window.slice(0,20);return Response.json({messages:slice.map(m=>({id:m.id})),...(!page&&slice.length===20&&window.length>20?{nextPageToken:`next_${label}`}:{})});}const id=decodeURIComponent(url.pathname.split('/').at(-1));const message=messages.find(m=>m.id===id);assert.ok(message,`unexpected message request ${url.pathname}`);return Response.json(message);};
  const env={GMAIL_TOKEN_KEY:key,GMAIL_CLIENT_ID:'fixture-client',GMAIL_CLIENT_SECRET:'fixture-secret',GMAIL_REDIRECT_URI:'https://app.example.invalid/api/gmail/callback',OIDC_OWNER_EMAIL:email,OIDC_OWNER_SUB:'fixture-owner'};
  const first=await runScheduledLearningSync({db,env,now:()=>started});assert.equal(first.state,'pending',JSON.stringify(first));assert.deepEqual(first.pendingLabels,['Daily','Study']);assert.equal(first.imported,20);assert.equal(first.duplicates,20);assert.equal(first.skipped,0);assert.ok(first.requestCount<=48);
  const saved=await db.prepare("SELECT page_token AS pageToken FROM gmail_project_cursors WHERE user_id=? AND label_id='Label_1'").bind(owner).first(),state=decodeProjectCursor(saved.pageToken);assert.equal(state.historyToken,null);assert.equal(state.scheduled.pageToken,'next_Label_1');assert.equal(state.scheduled.pending,true);
  const second=await runScheduledLearningSync({db,env,now:()=>started+86400000});assert.equal(second.state,'completed');assert.equal(second.imported,1);assert.equal(second.duplicates,1);assert.deepEqual(second.checkedLabels,['Daily','Study']);
  const library=await db.prepare("SELECT count(*) AS n FROM library_items WHERE user_id=? AND kind='learning_sheet' AND dedupe_key LIKE 'gmail-section:%'").bind(owner).first();assert.equal(library.n,21,'each source message contributes one section, shared labels do not duplicate it');
  const imports=await db.prepare("SELECT count(*) AS n FROM gmail_project_messages WHERE user_id=?").bind(owner).first();assert.equal(imports.n,21);
  const labels=await db.prepare("SELECT count(*) AS n FROM gmail_project_message_labels WHERE user_id=?").bind(owner).first();assert.equal(labels.n,42,'message IDs retain both selected source labels');
  const third=await runScheduledLearningSync({db,env,now:()=>started+2*86400000});assert.equal(third.state,'completed');assert.equal(third.imported,0);const after=await db.prepare("SELECT count(*) AS n FROM library_items WHERE user_id=? AND kind='learning_sheet' AND dedupe_key LIKE 'gmail-section:%'").bind(owner).first();assert.equal(after.n,21,'re-running does not duplicate lessons');
  assert.ok(calls.every(url=>new URL(url).hostname==='oauth2.googleapis.com'||new URL(url).hostname==='gmail.googleapis.com'));
 }finally{globalThis.fetch=previousFetch;await h.close();}
});
