import test from 'node:test';
import assert from 'node:assert/strict';
import {createGmailApi} from '../lib/gmail/api.mjs';
import {createProjectMailActionsApi} from '../lib/projects/project-mail-actions-api.mjs';
import {GMAIL_READ_SCOPE} from '../lib/gmail/transport.mjs';
import {harness} from './notion-http-fixture.mjs';

const key=Buffer.alloc(32,31).toString('base64url'),config={clientId:'id',clientSecret:'server-only',tokenKey:key,redirectUri:'https://app.local/api/gmail/callback'},b64=v=>Buffer.from(v).toString('base64url');
function msg(id,subject,body,date,thread='thread00001'){return{id,threadId:thread,internalDate:String(date),payload:{mimeType:'text/html',headers:[{name:'Subject',value:subject}],body:{data:b64(body)}}};}

test('selected Gmail user labels bind to owned projects and import one idempotent inert-text page',async()=>{
 const h=await harness();try{
  let user={userId:'u',email:'owner@example.com'};const calls=[];const first=msg('mail000001','Lam onboarding request','<p>Bring safety shoes</p><script>bad()</script><img src="https://track.invalid/pixel">',1792470000000);first.payload={mimeType:'multipart/mixed',headers:first.payload.headers,parts:[{mimeType:'text/html',body:{data:b64('<p>Bring safety shoes</p><script>bad()</script><img src="https://track.invalid/pixel">')}},{mimeType:'application/pdf',filename:'patent.pdf',body:{attachmentId:'att_12345',size:8}}]};const messages=[first,msg('mail000002','Patent document','<p>Check patent application form by 2026-10-28</p>',1792470000000)];
  let pageNumber=0;const transport={exchange:async()=>({scope:GMAIL_READ_SCOPE,access_token:'a',refresh_token:'r'}),refresh:async()=>({scope:GMAIL_READ_SCOPE,access_token:'a2'}),profile:async()=>user.email,userLabels:async()=>[{id:'Label_123',name:'LAM RESEARCH',messagesTotal:2,type:'user'}],labels:async()=>[],list:async()=>({messages:[]}),listUserLabel:async(_t,id,opts)=>{calls.push(['list',id,opts]);assert.equal(opts.maxResults,20);if(pageNumber++===0)return{messages:[{id:messages[0].id}],nextPageToken:'opaque-page-2'};return{messages:[{id:messages[1].id}]};},read:async(_t,id)=>{calls.push(['read',id]);return messages.find(x=>x.id===id);},attachment:async()=>({size:8,data:Buffer.from('PDF test').toString('base64url')})};
  const api=createGmailApi({getUser:async()=>user,getDb:()=>h.db(),getTransport:()=>transport,getConfig:()=>config,now:()=>1792500000000});
  const call=async(method,path,body)=>{const r=await api(new Request('https://app.local/api/gmail/'+path,{method,headers:body?{'content-type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})}));return{status:r.status,data:await r.json()};};
  const started=await api(new Request('https://app.local/api/gmail/connect'));const state=new URL(started.headers.get('location')).searchParams.get('state');
  // Exercise callback directly; the fixture user session is the authenticated app owner.
  const auth=await api(new Request('https://app.local/api/gmail/callback?code=ok&state='+state,{headers:{cookie:'yj_gmail_state='+state}}));assert.equal(auth.status,303);
  const labelsRead=await call('GET','labels');assert.deepEqual(labelsRead.data.labels.map(x=>x.name),['LAM RESEARCH']);assert.equal(labelsRead.data.source,'mock');
  const liveMarkerApi=createGmailApi({getUser:async()=>user,getDb:()=>h.db(),getTransport:()=>transport,getConfig:()=>config,getSource:()=>"google_remote",now:()=>1792500000000});const liveMarker=await liveMarkerApi(new Request('https://app.local/api/gmail/labels'));assert.equal((await liveMarker.json()).source,'google_remote');
  await h.db().prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('patent','u','Patent Commercialization','active','1','1')").run();
  const saved=await call('PUT','bindings/Label_123',{projectId:'patent',category:'patent',expectedVersion:null});assert.equal(saved.status,201);assert.equal(saved.data.binding.projectId,'patent');
  assert.equal((await call('PUT','bindings/Label_999',{projectId:'patent',category:'patent',expectedVersion:null})).status,404);
  const firstPage=await call('POST','sync-label',{labelId:'Label_123'});assert.equal(firstPage.status,200);assert.equal(firstPage.data.imported,1);assert.equal(firstPage.data.moreAvailable,true);assert.equal(firstPage.data.source,'mock');assert.equal(calls.filter(x=>x[0]==='list').length,1);
  const savedCursor=await h.db().prepare("SELECT page_token AS pageToken FROM gmail_project_cursors WHERE user_id='u' AND label_id='Label_123'").first();assert.equal(savedCursor.pageToken,'opaque-page-2');
  const synced=await call('POST','sync-label',{labelId:'Label_123'});assert.equal(synced.status,200);assert.equal(synced.data.imported,1);assert.equal(synced.data.moreAvailable,false);assert.equal(calls.filter(x=>x[0]==='list')[1][2].pageToken,'opaque-page-2');
  const rows=await h.db().prepare("SELECT i.title,i.project_id AS projectId,i.body,g.original_url AS originalUrl FROM library_items i JOIN gmail_project_messages g ON g.user_id=i.user_id AND g.library_id=i.id WHERE i.user_id='u' ORDER BY i.title").all();assert.equal(rows.results.length,2);assert.ok(rows.results.every(x=>x.projectId==='patent'));assert.match(rows.results[0].body,/Bring safety shoes|Check patent/);assert.doesNotMatch(rows.results[0].body,/bad\(\)|track.invalid/);
  const complete=await call('POST','sync-label',{labelId:'Label_123'});assert.equal(complete.data.state,'history_complete');assert.equal(complete.data.duplicates,0);assert.equal(calls.filter(x=>x[0]==='list').length,2,'completed historical cursors do not restart from page one');
  assert.equal((await call('GET','project-messages?projectId=patent')).data.items.length,2);
  const pageOne=await call('GET','project-messages?projectId=patent&limit=1');assert.equal(pageOne.data.items.length,1);assert.ok(pageOne.data.nextBefore);
  const pageTwo=await call('GET','project-messages?projectId=patent&limit=1&before='+encodeURIComponent(pageOne.data.nextBefore));assert.equal(pageTwo.data.items.length,1);assert.notEqual(pageOne.data.items[0].messageId,pageTwo.data.items[0].messageId);
  assert.equal((await call('GET','project-messages?projectId=patent&before=invalid')).status,400);
  messages[0].payload.headers.push({name:'From',value:'Client <client@example.com>'},{name:'To',value:'owner@example.com'});
  const enriched=await call('POST','project-messages/mail000001/metadata',{});assert.equal(enriched.status,200);assert.equal(enriched.data.message.direction,'received');assert.equal(enriched.data.message.from.email,'client@example.com');assert.equal((await call('POST','project-messages/notstored/metadata',{})).status,404);
  const detail=(await call('GET','project-messages/mail000001')).data;assert.equal(detail.message.projectId,'patent');assert.match(detail.message.body,/Bring safety shoes/);assert.equal(detail.attachments.length,1);assert.equal(detail.attachments[0].filename,'patent.pdf');
  const importedAttachment=await call('POST','project-messages/mail000001/attachments/att_12345/import',{});assert.equal(importedAttachment.status,200);assert.equal(importedAttachment.data.attachment.byteSize,8);const download=await api(new Request('https://app.local/api/gmail/attachments/'+importedAttachment.data.attachment.id));assert.equal(download.status,200);assert.equal(download.headers.get('content-type'),'application/octet-stream');assert.equal(Buffer.from(await download.arrayBuffer()).toString(),'PDF test');
  user={userId:'other',email:'other@example.com'};assert.equal((await call('POST','project-messages/mail000001/metadata',{})).status,404);assert.equal((await call('GET','project-messages?projectId=patent')).status,404);assert.equal((await call('GET','bindings')).data.bindings.length,0);
 }finally{await h.close();}
});

test('mail actions require exact source evidence and create one reversible user-scoped project step',async()=>{
 const h=await harness();try{
  await h.db().prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES('u','Label_1','Patents','project','patent',1,1,1,1)").run();
  await h.db().prepare("INSERT INTO library_items(id,user_id,kind,title,source_service,source_ref,dedupe_key,received_on,body,project_id,created_at,updated_at) VALUES('library001','u','other','Mail','gmail','https://mail.google.com/mail/u/0/#all/mail000001','gmail:mail000001','2026-10-20','Submit the response by 2026-10-28.','project','2026-10-20','2026-10-20')").run();
  await h.db().prepare("INSERT INTO gmail_project_messages(user_id,message_id,thread_id,label_id,project_id,library_id,category,received_at,subject,original_url,body_hash,imported_at) VALUES('u','mail000001','thread00001','Label_1','project','library001','patent',1,'Patent notice','https://mail.google.com/mail/u/0/#all/mail000001','hash',1)").run();
  let user='u';const api=createProjectMailActionsApi({getUser:async()=>({userId:user}),getDb:()=>h.db(),now:()=>1792500000000});
  const call=async(method,path,body)=>{const r=await api(new Request('https://app.local/api/project-mail-actions'+path,{method,headers:body?{'content-type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})}));return{status:r.status,data:await r.json()};};
  const bad=await call('POST','',{projectId:'project',messageId:'mail000001',actions:[{actionKey:'a1',title:'Submit response',evidenceExcerpt:'Send invoice by 2026-10-28',dueOn:'2026-10-28',dueState:'confirmed',dueEvidence:'by 2026-10-28'}]});assert.equal(bad.status,422);
  const impossibleDate=await call('POST','',{projectId:'project',messageId:'mail000001',actions:[{actionKey:'bad-date',title:'Submit response',evidenceExcerpt:'Submit the response by 2026-10-28.',dueOn:'2026-02-31',dueState:'confirmed',dueEvidence:'by 2026-10-28'}]});assert.equal(impossibleDate.status,422);
  const created=await call('POST','',{projectId:'project',messageId:'mail000001',actions:[{actionKey:'a1',title:'Submit response',evidenceExcerpt:'Submit the response by 2026-10-28.',dueOn:'2026-10-28',dueState:'confirmed',dueEvidence:'by 2026-10-28'}]});assert.equal(created.status,201);const item=created.data.items[0];assert.equal(item.state,'candidate');
  const retried=await call('POST','',{projectId:'project',messageId:'mail000001',actions:[{actionKey:'a1',title:'changed title must not overwrite',evidenceExcerpt:'Submit the response by 2026-10-28.',dueOn:'2026-10-28',dueState:'confirmed',dueEvidence:'by 2026-10-28'}]});assert.equal(retried.data.items[0].id,item.id);assert.equal(retried.data.items[0].title,'Submit response');
  const badEdit=await call('PATCH','/'+item.id,{expectedVersion:1,state:'candidate',evidenceExcerpt:'Not in the original mail'});assert.equal(badEdit.status,422);
  const edited=await call('PATCH','/'+item.id,{expectedVersion:1,state:'candidate',title:'Submit the response (verified)',evidenceExcerpt:'Submit the response by 2026-10-28.',dueOn:'2026-10-28',dueState:'confirmed',dueEvidence:'by 2026-10-28'});assert.equal(edited.status,200);assert.equal(edited.data.item.version,2);assert.equal(edited.data.item.state,'candidate');
  const retryAfterEdit=await call('POST','',{projectId:'project',messageId:'mail000001',actions:[{actionKey:'a1',title:'retry must not overwrite edit',evidenceExcerpt:'Submit the response by 2026-10-28.',dueOn:'2026-10-28',dueState:'confirmed',dueEvidence:'by 2026-10-28'}]});assert.equal(retryAfterEdit.data.items[0].title,'Submit the response (verified)');
  const dismissed=await call('PATCH','/'+item.id,{expectedVersion:2,state:'cancelled'});assert.equal(dismissed.status,200);assert.equal(dismissed.data.item.state,'cancelled');assert.equal(dismissed.data.item.projectStepId,null);
  assert.equal((await h.db().prepare("SELECT count(*) AS n FROM project_steps WHERE user_id='u' AND project_id='project'").first()).n,0);
  const restored=await call('PATCH','/'+item.id,{expectedVersion:3,state:'candidate'});assert.equal(restored.status,200);assert.equal(restored.data.item.state,'candidate');
  const opened=await call('PATCH','/'+item.id,{expectedVersion:4,state:'open',confirmed:true});assert.equal(opened.status,200,JSON.stringify(opened.data));assert.equal(opened.data.item.state,'open');const steps=await h.db().prepare("SELECT title,due_on,status,evidence_ref AS evidenceRef FROM project_steps WHERE user_id='u' AND project_id='project'").all();assert.equal(steps.results.length,1);assert.equal(steps.results[0].title,'Submit the response (verified)');assert.equal(steps.results[0].due_on,'2026-10-28');assert.equal(steps.results[0].evidenceRef,'https://mail.google.com/mail/u/0/#all/mail000001','accepted to-do keeps its original Gmail link');
  const done=await call('PATCH','/'+item.id,{expectedVersion:5,state:'done'});assert.equal(done.data.item.state,'done');const duplicate=await call('PATCH','/'+item.id,{expectedVersion:5,state:'open',confirmed:true});assert.equal(duplicate.status,409);
  user='other';assert.equal((await call('GET','?projectId=project')).data.items.length,0);assert.equal((await call('PATCH','/'+item.id,{expectedVersion:5,state:'open',confirmed:true})).status,404);
 }finally{await h.close();}
});

test('recent Gmail refresh is owner-wide throttled, resumes history separately and retains multi-label provenance',async()=>{
 const h=await harness();try{
  let now=1792500000000,refreshCalls=0,readCalls=0,listCalls=[],trace=[];
  const lesson=msg('daily-mail-0001','[용주 Lam 스터디] 2026-10-21 | Day 6 | 안전 교육','<p>수업 본문</p><p>퀴즈: 안전 규칙은?</p><p>정답: 위험 분석</p>',now-60_000,'daily-thread-01');
  const transport={exchange:async()=>({scope:GMAIL_READ_SCOPE,access_token:'access',refresh_token:'refresh'}),refresh:async()=>{refreshCalls++;trace.push('refresh');return{scope:GMAIL_READ_SCOPE,access_token:'access2'};},profile:async()=>{trace.push('profile');return 'owner@example.com';},userLabels:async()=>{trace.push('labels');return[{id:'Label_1',name:'Daily',type:'user'},{id:'Label_2',name:'Study',type:'user'}];},labels:async()=>[],list:async()=>({messages:[]}),listUserLabel:async(_token,labelId,options)=>{trace.push('list:'+labelId);listCalls.push({labelId,...options});return labelId==='Label_1'?{messages:[{id:lesson.id}],nextPageToken:'daily-history-2'}:{messages:[{id:lesson.id}],nextPageToken:'study-history-2'};},read:async(_token,id)=>{trace.push('read');readCalls++;assert.equal(id,lesson.id);return lesson;}};
  const api=createGmailApi({getUser:async()=>({userId:'u',email:'owner@example.com'}),getDb:()=>h.db(),getTransport:()=>transport,getConfig:()=>config,now:()=>now});
  const call=async(method,path,body)=>{const response=await api(new Request('https://app.local/api/gmail/'+path,{method,headers:body?{'content-type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})}));return{status:response.status,data:await response.json()};};
  const started=await api(new Request('https://app.local/api/gmail/connect'));const state=new URL(started.headers.get('location')).searchParams.get('state');assert.equal((await api(new Request('https://app.local/api/gmail/callback?code=ok&state='+state,{headers:{cookie:'yj_gmail_state='+state}}))).status,303);
  await h.db().prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('lam','u','Lam 온보딩','active','1','1')").run();
  for(const [labelId,labelName] of [['Label_1','Daily'],['Label_2','Study']]) assert.equal((await call('PUT',`bindings/${labelId}`,{projectId:'lam',category:'lam_study',expectedVersion:null})).status,201);
  refreshCalls=0;
  const first=await call('POST','sync-recent',{});assert.equal(first.status,200,JSON.stringify({data:first.data,trace}));assert.equal(first.data.imported,1);assert.equal(first.data.duplicates,1);assert.deepEqual(first.data.checkedLabels,['Daily','Study']);assert.equal(readCalls,1);assert.equal(refreshCalls,1);assert.ok(listCalls.every(item=>item.pageToken===undefined&&item.maxResults===20));
  const labels=await h.db().prepare("SELECT count(*) AS total FROM gmail_project_message_labels WHERE user_id='u' AND message_id=?").bind(lesson.id).first();assert.equal(labels.total,2);
  const cursors=await h.db().prepare("SELECT label_id AS labelId,page_token AS pageToken,complete FROM gmail_project_cursors WHERE user_id='u' ORDER BY label_id").all();assert.deepEqual(cursors.results.map(x=>[x.labelId,x.pageToken,x.complete]),[['Label_1','daily-history-2',0],['Label_2','study-history-2',0]]);
  const refreshed=await call('POST','sync-recent',{});assert.equal(refreshed.status,200);assert.equal(refreshed.data.state,'throttled');assert.equal(refreshCalls,1);
  const older=await call('POST','sync-label',{labelId:'Label_1'});assert.equal(older.status,200);assert.equal(listCalls.at(-1).pageToken,'daily-history-2');assert.equal((await call('POST','sync-recent',{})).data.state,'throttled','historical page reads do not change the independent recent-refresh cooldown');
  await h.db().prepare("UPDATE gmail_connection SET generation=2,state='configured',last_read_at=NULL,failure=NULL WHERE user_id='u'").run();
  const reconnected=await call('GET','status');assert.equal(reconnected.data.state,'authorized_read_pending');assert.equal(reconnected.data.lastSuccessAt,null);assert.equal(reconnected.data.lastAttemptAt,null);assert.equal(reconnected.data.nextAllowedAt,null,'old connection generation does not leak a stale success/cooldown into a new OAuth connection');
  const lessons=await call('GET','lessons');assert.equal(lessons.status,200);assert.equal(lessons.data.lessons[0].lessonDate,'2026-10-21');assert.equal(lessons.data.lessons[0].dayNumber,6);
 }finally{await h.close();}
});

test('sync preserves a safe Gmail transport failure reason and respects persisted exponential backoff',async()=>{
 const h=await harness();try{
  let refreshCalls=0;const now=1792500000000,transport={exchange:async()=>({scope:GMAIL_READ_SCOPE,access_token:'access',refresh_token:'refresh'}),refresh:async()=>{refreshCalls++;throw Error('gmail_network_error');},profile:async()=>"owner@example.com",userLabels:async()=>[],labels:async()=>[],list:async()=>({messages:[]}),listUserLabel:async()=>({messages:[]}),read:async()=>{throw Error('must not read');}};
  const api=createGmailApi({getUser:async()=>({userId:'u',email:'owner@example.com'}),getDb:()=>h.db(),getTransport:()=>transport,getConfig:()=>config,now:()=>now});
  const call=async(path,body)=>{const r=await api(new Request('https://app.local/api/gmail/'+path,{method:body?'POST':'GET',headers:body?{'content-type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})}));return{status:r.status,data:await r.json()};};
  const started=await api(new Request('https://app.local/api/gmail/connect')),state=new URL(started.headers.get('location')).searchParams.get('state');assert.equal((await api(new Request('https://app.local/api/gmail/callback?code=ok&state='+state,{headers:{cookie:'yj_gmail_state='+state}}))).status,303);
  await h.db().prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('p','u','Project','active','1','1')").run();
  await h.db().prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES('u','Label_123','Daily','p','lam_study',1,1,1,1)").run();
  const failed=await call('sync-recent',{});assert.equal(failed.status,503);assert.equal(failed.data.code,'gmail_network_error');assert.equal(refreshCalls,1);
  const status=await call('status');assert.equal(status.data.syncFailure,'gmail_network_error');assert.ok(status.data.nextAllowedAt>now);
  const throttled=await call('sync-recent',{});assert.equal(throttled.status,200);assert.equal(throttled.data.state,'throttled');assert.equal(throttled.data.failureCode,'gmail_network_error');assert.equal(refreshCalls,1,'persisted backoff prevents retrying the same provider failure');
 }finally{await h.close();}
});

test('sync records a safe internal phase for malformed Gmail label-list responses without exposing exception text',async()=>{
 const h=await harness();try{
  const now=1792500000000,transport={exchange:async()=>({scope:GMAIL_READ_SCOPE,access_token:'access',refresh_token:'refresh'}),refresh:async()=>({scope:GMAIL_READ_SCOPE,access_token:'access'}),profile:async()=>"owner@example.com",userLabels:async()=>{throw Error('gmail_unavailable: private provider body');},labels:async()=>[],list:async()=>({messages:[]}),listUserLabel:async()=>({messages:[]}),read:async()=>{throw Error('must not read');}};
  const api=createGmailApi({getUser:async()=>({userId:'u',email:'owner@example.com'}),getDb:()=>h.db(),getTransport:()=>transport,getConfig:()=>config,now:()=>now});
  const call=async(method,path,body)=>{const r=await api(new Request('https://app.local/api/gmail/'+path,{method,headers:body?{'content-type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})}));return{status:r.status,data:await r.json()};};
  const started=await api(new Request('https://app.local/api/gmail/connect')),state=new URL(started.headers.get('location')).searchParams.get('state');assert.equal((await api(new Request('https://app.local/api/gmail/callback?code=ok&state='+state,{headers:{cookie:'yj_gmail_state='+state}}))).status,303);
  await h.db().prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('p','u','Project','active','1','1')").run();
  await h.db().prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES('u','Label_123','Daily','p','lam_study',1,1,1,1)").run();
  const failed=await call('POST','sync-recent',{});assert.equal(failed.status,503);assert.equal(failed.data.code,'gmail_sync_label_list');assert.doesNotMatch(JSON.stringify(failed.data),/private provider body/);
  const saved=await h.db().prepare("SELECT failure_code AS code FROM gmail_sync_controls WHERE user_id='u'").first();assert.equal(saved.code,'gmail_sync_label_list');
 }finally{await h.close();}
});

test('sync identifies a message-read failure and redacts its provider exception',async()=>{
 const h=await harness();try{
  const now=1792500000000,transport={exchange:async()=>({scope:GMAIL_READ_SCOPE,access_token:'access',refresh_token:'refresh'}),refresh:async()=>({scope:GMAIL_READ_SCOPE,access_token:'access'}),profile:async()=>"owner@example.com",userLabels:async()=>[{id:'Label_123',name:'Daily'}],labels:async()=>[],list:async()=>({messages:[]}),listUserLabel:async()=>({messages:[{id:'mail000001'}]}),read:async()=>{throw Error('private transport internals');}};
  const api=createGmailApi({getUser:async()=>({userId:'u',email:'owner@example.com'}),getDb:()=>h.db(),getTransport:()=>transport,getConfig:()=>config,now:()=>now});
  const call=async(method,path,body)=>{const r=await api(new Request('https://app.local/api/gmail/'+path,{method,headers:body?{'content-type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})}));return{status:r.status,data:await r.json()};};
  const started=await api(new Request('https://app.local/api/gmail/connect')),state=new URL(started.headers.get('location')).searchParams.get('state');assert.equal((await api(new Request('https://app.local/api/gmail/callback?code=ok&state='+state,{headers:{cookie:'yj_gmail_state='+state}}))).status,303);
  await h.db().prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('p','u','Project','active','1','1')").run();
  await h.db().prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES('u','Label_123','Daily','p','lam_study',1,1,1,1)").run();
  const failed=await call('POST','sync-recent',{});assert.equal(failed.status,503);assert.equal(failed.data.code,'gmail_sync_message_read');assert.doesNotMatch(JSON.stringify(failed.data),/private transport internals/);
 }finally{await h.close();}
});
