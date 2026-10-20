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
  const transport={exchange:async()=>({scope:GMAIL_READ_SCOPE,access_token:'a',refresh_token:'r'}),refresh:async()=>({scope:GMAIL_READ_SCOPE,access_token:'a2'}),profile:async()=>user.email,userLabels:async()=>[{id:'Label_123',name:'LAM RESEARCH',messagesTotal:2,type:'user'}],labels:async()=>[],list:async()=>({messages:[]}),listUserLabel:async(_t,id,opts)=>{calls.push(['list',id,opts]);return{messages:messages.map(x=>({id:x.id}))};},read:async(_t,id)=>{calls.push(['read',id]);return messages.find(x=>x.id===id);},attachment:async()=>({size:8,data:Buffer.from('PDF test').toString('base64url')})};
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
  const synced=await call('POST','sync-label',{labelId:'Label_123'});assert.equal(synced.status,200);assert.equal(synced.data.imported,2);assert.equal(synced.data.source,'mock');assert.equal(calls.filter(x=>x[0]==='list').length,1);
  const rows=await h.db().prepare("SELECT i.title,i.project_id AS projectId,i.body,g.original_url AS originalUrl FROM library_items i JOIN gmail_project_messages g ON g.user_id=i.user_id AND g.library_id=i.id WHERE i.user_id='u' ORDER BY i.title").all();assert.equal(rows.results.length,2);assert.ok(rows.results.every(x=>x.projectId==='patent'));assert.match(rows.results[0].body,/Bring safety shoes|Check patent/);assert.doesNotMatch(rows.results[0].body,/bad\(\)|track.invalid/);
  assert.equal((await call('POST','sync-label',{labelId:'Label_123'})).data.duplicates,2);
  assert.equal((await call('GET','project-messages?projectId=patent')).data.items.length,2);
  const pageOne=await call('GET','project-messages?projectId=patent&limit=1');assert.equal(pageOne.data.items.length,1);assert.ok(pageOne.data.nextBefore);
  const pageTwo=await call('GET','project-messages?projectId=patent&limit=1&before='+encodeURIComponent(pageOne.data.nextBefore));assert.equal(pageTwo.data.items.length,1);assert.notEqual(pageOne.data.items[0].messageId,pageTwo.data.items[0].messageId);
  assert.equal((await call('GET','project-messages?projectId=patent&before=invalid')).status,400);
  const detail=(await call('GET','project-messages/mail000001')).data;assert.equal(detail.message.projectId,'patent');assert.match(detail.message.body,/Bring safety shoes/);assert.equal(detail.attachments.length,1);assert.equal(detail.attachments[0].filename,'patent.pdf');
  const importedAttachment=await call('POST','project-messages/mail000001/attachments/att_12345/import',{});assert.equal(importedAttachment.status,200);assert.equal(importedAttachment.data.attachment.byteSize,8);const download=await api(new Request('https://app.local/api/gmail/attachments/'+importedAttachment.data.attachment.id));assert.equal(download.status,200);assert.equal(download.headers.get('content-type'),'application/octet-stream');assert.equal(Buffer.from(await download.arrayBuffer()).toString(),'PDF test');
  user={userId:'other',email:'other@example.com'};assert.equal((await call('GET','project-messages?projectId=patent')).status,404);assert.equal((await call('GET','bindings')).data.bindings.length,0);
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
  const opened=await call('PATCH','/'+item.id,{expectedVersion:4,state:'open',confirmed:true});assert.equal(opened.status,200,JSON.stringify(opened.data));assert.equal(opened.data.item.state,'open');const steps=await h.db().prepare("SELECT title,due_on,status FROM project_steps WHERE user_id='u' AND project_id='project'").all();assert.equal(steps.results.length,1);assert.equal(steps.results[0].title,'Submit the response (verified)');assert.equal(steps.results[0].due_on,'2026-10-28');
  const done=await call('PATCH','/'+item.id,{expectedVersion:5,state:'done'});assert.equal(done.data.item.state,'done');const duplicate=await call('PATCH','/'+item.id,{expectedVersion:5,state:'open',confirmed:true});assert.equal(duplicate.status,409);
  user='other';assert.equal((await call('GET','?projectId=project')).data.items.length,0);assert.equal((await call('PATCH','/'+item.id,{expectedVersion:5,state:'open',confirmed:true})).status,404);
 }finally{await h.close();}
});
