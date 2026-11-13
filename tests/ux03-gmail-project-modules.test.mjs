import test from 'node:test';
import assert from 'node:assert/strict';
import { createProjectModuleApi } from '../lib/projects/project-module-api.mjs';
import { createGmailApi } from '../lib/gmail/api.mjs';
import { createLibraryStore } from '../lib/library/library-store.mjs';
import { htmlToSafeText, lamLessonCandidate } from '../lib/gmail/content.mjs';
import { GMAIL_READ_SCOPE, createGmailTransport } from '../lib/gmail/transport.mjs';
import { harness } from './notion-http-fixture.mjs';

const key=Buffer.alloc(32,29).toString('base64url');
const gmailConfig={clientId:'gmail-client',clientSecret:'server-only-test-secret',tokenKey:key,redirectUri:'https://app.local/api/gmail/callback'};
const b64=value=>Buffer.from(value).toString('base64url');
function lesson(id,subject,body,internalDate,thread='thread0001') { return {id,threadId:thread,internalDate:String(internalDate),payload:{mimeType:'text/html',headers:[{name:'Subject',value:subject}],body:{data:b64(body)}}}; }

async function gmailFixture(){
 const h=await harness();let currentUser={userId:'u',email:'owner@example.com'},calls=[],scope=GMAIL_READ_SCOPE;
 const messages=[
  lesson('message0001','[용주 Lam 데일리 스터디] 2026-10-01 | Day 6 | Vacuum', '<h1>수업</h1><p>본문&nbsp;내용</p><h2>퀴즈</h2><p>문제 1</p><h2>정답·해설</h2><p>정답 1</p><script>steal()</script><img src="https://track.invalid/pixel">',1791000000000),
  lesson('message0002','[용주 Lam 데일리 스터디 보강] 2026-10-01 | Day 6 | Vacuum 보강','<h1>보강</h1><p>보충 내용</p>',1791000100000),
  lesson('digest00001','[용주 아침 다이어리] 2026-10-02 | 오늘의 핵심','<p>digest</p>',1791000200000,'thread0002'),
 ];
 let listPage=0,failRead=false,paginate=false;
 const transport={kind:'google_gmail',exchange:async()=>({scope,access_token:'fixture-access-token',refresh_token:'fixture-refresh-token'}),refresh:async token=>{assert.equal(token,'fixture-refresh-token');return {scope,access_token:'fixture-access-token-2'};},profile:async()=>currentUser.email,labels:async()=>[{id:'label-study',name:'Study'},{id:'label-daily',name:'Daily'},{id:'label-all',name:'All Mail'}],list:async(token,labelId,options)=>{assert.equal(options.maxResults,5);calls.push(['list',labelId,options.pageToken??null]);if(!paginate)return {messages:messages.map(m=>({id:m.id}))};if(listPage++===0)return {messages:[{id:messages[0].id}],nextPageToken:'page-2'};return {messages:messages.slice(1).map(m=>({id:m.id}))};},read:async(token,id)=>{calls.push(['read',id]);if(failRead)throw new Error('fixture read interruption');return messages.find(m=>m.id===id);}};
 const api=createGmailApi({getUser:async()=>currentUser,getDb:()=>h.db(),getTransport:()=>transport,getConfig:()=>gmailConfig,now:()=>1791001000000});
 const call=async(method,path,body,headers={})=>{const r=await api(new Request('https://app.local/api/gmail/'+path,{method,headers:{...(body!==undefined?{'content-type':'application/json'}:{}),...headers},...(body!==undefined?{body:JSON.stringify(body)}:{})}));const data=method==='GET'&&path==='connect'?null:await r.json().catch(()=>null);return {status:r.status,headers:r.headers,data};};
 return {h,api,call,transport,calls,setUser:v=>currentUser=v,setScope:v=>scope=v,setListPage:v=>{paginate=true;listPage=v;},setFailRead:v=>failRead=v};
}

test('project module links are owner-scoped, versioned, explicit, and never overwrite a conflicting local candidate',async()=>{
 const h=await harness();try{
  const api=createProjectModuleApi({getUser:async()=>({userId:'u'}),getDb:()=>h.db(),now:()=>"2026-10-20T00:00:00.000Z"});
  const call=async(method,path,body,user='u')=>{const response=await createProjectModuleApi({getUser:async()=>({userId:user}),getDb:()=>h.db(),now:()=>"2026-10-20T00:00:00.000Z"})(new Request('https://app.local/api/project-modules'+path,{method,headers:body?{'content-type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})}));return {status:response.status,...await response.json()};};
  await h.db().prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('p1','u','Lam','active','1','1'),('p2','other','Other','active','1','1')").run();
  assert.deepEqual((await call('GET','')).links,[]);
  assert.equal((await call('PUT','/p2',{module:'lam',expectedVersion:null})).code,'project_not_found');
  assert.equal((await call('PUT','/p1',{module:'lam',expectedVersion:null,userId:'other'})).code,'invalid_contract');
  const first=await call('PUT','/p1',{module:'lam',expectedVersion:null});assert.equal(first.status,201);assert.equal(first.link.version,1);
  const conflict=await call('PUT','/p1',{module:'yongju-os',expectedVersion:null});assert.equal(conflict.status,409);assert.equal(conflict.current.module,'lam');
  const stale=await call('PUT','/p1',{module:'yongju-os',expectedVersion:0});assert.equal(stale.code,'invalid_contract');
  const second=await call('PUT','/p1',{module:'yongju-os',expectedVersion:1});assert.equal(second.link.version,2);
  await call('PUT','/p2',{module:'lam',expectedVersion:null},'other');
  assert.equal((await call('GET','')).links[0].module,'yongju-os');assert.equal((await call('GET','','','other')).links[0].projectId,'p2');
  assert.equal((await call('DELETE','/p1',{expectedVersion:1})).status,409);assert.equal((await call('DELETE','/p1',{expectedVersion:2})).removed,true);
  await h.db().prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('patent-project','u','Patent Commercialization','active','1','1')").run();
  const patent=await call('PUT','/patent-project',{module:'patent',expectedVersion:null});assert.equal(patent.status,201);assert.equal(patent.link.module,'patent');
  assert.deepEqual((await call('GET','')).links.map(x=>x.module),['patent']);
 }finally{await h.close();}
});

test('Gmail HTML is reduced to inert plain text and Lam lesson dates differ from received dates',()=>{
 const html='<h2>퀴즈</h2><p>A&nbsp;B</p><script>secret()</script><img src="https://track.invalid/x"><a href="https://remote.invalid">자료</a>';
 const text=htmlToSafeText(html);assert.match(text,/퀴즈/);assert.match(text,/A B/);assert.match(text,/자료/);assert.doesNotMatch(text,/secret\(\)|track\.invalid|remote\.invalid/);
 const candidate=lamLessonCandidate(lesson('message0001','[용주 Lam 데일리 스터디 보강] 2026-10-01 | Day 6 | Topic','<p>body</p>',1791000000000));
 assert.equal(candidate.lessonDate,'2026-10-01');assert.equal(candidate.receivedAt,1791000000000);assert.equal(candidate.dayNumber,6);assert.equal(candidate.relationKind,'supplement');
 assert.equal(lamLessonCandidate(lesson('message0003','[용주 아침 다이어리] 2026-10-01 | Day 6','<p>digest</p>',1791000000000)),null);
});

test('Gmail OAuth is owner/session bound, exact readonly scope, encrypted refresh token; sync uses only fixed labels and immutable message ids',async()=>{
 const f=await gmailFixture();try{
  assert.equal((await f.call('GET','status')).data.state,'not_connected');
  const connect=await f.call('GET','connect');assert.equal(connect.status,302);const auth=new URL(connect.headers.get('location'));assert.equal(auth.searchParams.get('scope'),GMAIL_READ_SCOPE);assert.equal(auth.searchParams.get('code_challenge_method'),'S256');const nonce=auth.searchParams.get('state');
  const callback=await f.api(new Request('https://app.local/api/gmail/callback?code=fixture&state='+nonce,{headers:{cookie:'yj_gmail_state='+nonce}}));assert.equal(callback.status,303);
  const stored=await f.h.db().prepare('SELECT token_enc,scopes,state FROM gmail_connection WHERE user_id=?').bind('u').first();assert.equal(stored.scopes,GMAIL_READ_SCOPE);assert.equal(stored.state,'configured');assert.doesNotMatch(stored.token_enc,/fixture-refresh-token/);
  // 2026-11-12: callback failures land back in the app with the reason instead of a JSON error page.
  const replay=await f.api(new Request('https://app.local/api/gmail/callback?code=x&state='+nonce,{headers:{cookie:'yj_gmail_state='+nonce}}));assert.equal(replay.status,303);assert.equal(new URL(replay.headers.get('location'),'https://app.local').searchParams.get('gmail_error'),'gmail_oauth_state_invalid');
  assert.equal((await f.call('POST','sync',{})).data.code,'project_link_required');assert.equal(f.calls.length,0);
  await f.h.db().prepare("INSERT INTO project_module_links(user_id,project_id,module_id,version,updated_at) VALUES('u','project','lam',1,'fixture')").run();
  const result=await f.call('POST','sync',{});assert.equal(result.status,200);assert.equal(result.data.imported,2);assert.equal(result.data.skipped,1);assert.equal(result.data.source,'mock');assert.deepEqual(result.data.labels,['Study','Daily']);
  assert.deepEqual(f.calls.filter(x=>x[0]==='list').map(x=>x[1]),['label-study','label-daily']);
  const items=await f.h.db().prepare("SELECT i.id,i.source_service,i.source_ref,i.body,i.project_id,g.message_id,g.thread_id,g.lesson_date,g.received_at,g.day_number,g.relation_kind,g.related_message_id FROM library_items i JOIN gmail_imports g ON g.user_id=i.user_id AND g.library_id=i.id WHERE i.user_id='u' ORDER BY g.received_at").all();
  assert.equal(items.results.length,2);assert.equal(items.results[0].source_service,'gmail');assert.equal(items.results[0].project_id,'project');assert.equal(items.results[0].lesson_date,'2026-10-01');assert.equal(items.results[0].day_number,6);assert.match(items.results[0].body,/정답 1/);assert.doesNotMatch(items.results[0].body,/secret\(\)|track\.invalid/);assert.equal(items.results[1].related_message_id,'message0001');assert.equal(items.results[0].related_message_id,null);
  const visible=await createLibraryStore(f.h.db()).list('u',{kind:'learning_sheet'}),supplement=visible.find(item=>item.gmailMessageId==='message0002');assert.equal(visible.length,2);assert.equal(supplement.relatedGmailMessageId,'message0001');assert.equal(supplement.lessonDate,'2026-10-01');
  const before=f.calls.length,again=await f.call('POST','sync',{});assert.equal(again.data.imported,0);assert.equal(again.data.duplicates,2);assert.equal((await f.h.db().prepare("SELECT count(*) n FROM library_items WHERE user_id='u'").first()).n,2);assert.ok(f.calls.length>before);
  f.setUser({userId:'other',email:'other@example.com'});assert.equal((await f.call('GET','lessons')).data.lessons.length,0);assert.equal((await f.call('POST','sync',{})).data.code,'gmail_not_connected');
  f.setUser({userId:'u',email:'owner@example.com'});assert.equal((await f.call('POST','send',{})).status,404);
 }finally{await f.h.close();}
});

test('Gmail consent rejects another mailbox and broader scopes without storing tokens',async()=>{
 const f=await gmailFixture();try{
  const errorOf=response=>new URL(response.headers.get('location'),'https://app.local').searchParams.get('gmail_error');
  const consent=async()=>{const auth=await f.call('GET','connect'),nonce=new URL(auth.headers.get('location')).searchParams.get('state');return f.api(new Request(`https://app.local/api/gmail/callback?code=fixture&state=${nonce}`,{headers:{cookie:`yj_gmail_state=${nonce}`}}));};
  f.setUser({userId:'u',email:'owner@example.com'});f.transport.profile=async()=>"different@example.com";
  let response=await consent();assert.equal(response.status,303);assert.equal(errorOf(response),'gmail_account_mismatch');assert.equal((await f.h.db().prepare('SELECT count(*) n FROM gmail_connection').first()).n,0);
  f.transport.profile=async()=>"owner@example.com";f.setScope(GMAIL_READ_SCOPE+' https://www.googleapis.com/auth/gmail.send');
  response=await consent();assert.equal(errorOf(response),'gmail_scope_insufficient');assert.equal((await f.h.db().prepare('SELECT count(*) n FROM gmail_connection').first()).n,0);
  // Google may list read-only and modify together once both were granted: that is the opt-in Delete grant, stored as modify.
  f.setScope(GMAIL_READ_SCOPE+' https://www.googleapis.com/auth/gmail.modify');
  response=await consent();assert.equal(response.status,303);assert.equal(errorOf(response),null);
  assert.equal((await f.h.db().prepare("SELECT scopes FROM gmail_connection WHERE user_id='u'").first()).scopes,'https://www.googleapis.com/auth/gmail.modify');
 }finally{await f.h.close();}
});

test('Gmail pagination is resumable and advances only after a page has been safely imported',async()=>{
 const f=await gmailFixture();try{
  let connect=await f.call('GET','connect'),nonce=new URL(connect.headers.get('location')).searchParams.get('state');
  await f.api(new Request(`https://app.local/api/gmail/callback?code=fixture&state=${nonce}`,{headers:{cookie:`yj_gmail_state=${nonce}`}}));
  await f.h.db().prepare("INSERT INTO project_module_links(user_id,project_id,module_id,version,updated_at) VALUES('u','project','lam',1,'fixture')").run();
  f.setListPage(0);f.setFailRead(true);
  assert.equal((await f.call('POST','sync',{})).status,503);
  assert.equal((await f.h.db().prepare("SELECT count(*) AS n FROM gmail_sync_cursors WHERE user_id='u'").first()).n,0);
  f.setListPage(0);f.setFailRead(false);
  let firstPage=await f.call('POST','sync',{});assert.equal(firstPage.status,200);assert.equal(firstPage.data.moreAvailable,true);
  assert.equal((await f.call('GET','status')).data.moreAvailable,true);
  const saved=await f.h.db().prepare("SELECT page_token FROM gmail_sync_cursors WHERE user_id='u' AND label_name='Study'").first();assert.equal(saved.page_token,'page-2');
  let secondPage=await f.call('POST','sync',{});assert.equal(secondPage.status,200);assert.equal(secondPage.data.moreAvailable,false);
  assert.equal((await f.call('GET','status')).data.moreAvailable,false);
  assert.equal((await f.h.db().prepare("SELECT count(*) AS n FROM gmail_imports WHERE user_id='u'").first()).n,2);
  assert.deepEqual(f.calls.filter(x=>x[0]==='list').slice(-3).map(x=>x[2]),[null,null,'page-2']);
 }finally{await f.h.close();}
});

test('Gmail HTTP transport only lists labels and reads messages inside a fixed label plus fixed subject query',async()=>{
 const requests=[];const transport=createGmailTransport({clientId:'id',clientSecret:'secret',redirectUri:'https://app.local/api/gmail/callback',fetchImpl:async(url,init={})=>{
  requests.push({url:new URL(url),method:init.method??'GET',authorization:init.headers?.Authorization});
  const u=new URL(url);
  if(u.pathname.endsWith('/labels'))return Response.json({labels:[{id:'l1',name:'Study'},{id:'private',name:'Other'}]});
  if(u.pathname.endsWith('/messages'))return Response.json({messages:[{id:'message0001'}]});
  return Response.json({id:'message0001',threadId:'thread0001',payload:{}});
 }});
 const labels=await transport.labels('access');assert.deepEqual(labels,[{id:'l1',name:'Study'}]);
 await transport.list('access','l1',{query:'subject:Lam'});await transport.read('access','message0001');
 assert.ok(requests.every(r=>r.method==='GET'&&r.authorization==='Bearer access'));
 const list=requests.find(r=>r.url.pathname.endsWith('/messages'));assert.equal(list.url.searchParams.get('labelIds'),'l1');assert.equal(list.url.searchParams.get('q'),'subject:Lam');
 assert.ok(requests.every(r=>/\/users\/me\/(labels|messages)/.test(r.url.pathname)));
 // 2026-11-12 (user request): the only writes are the opt-in move to Trash used by Attention's Delete and its Undo. Nothing deletes
 // permanently, sends, modifies labels or marks mail.
 assert.deepEqual(Object.keys(transport).filter(name=>/delete|send|modify|trash|mark/i.test(name)).sort(),['trash','untrash']);
 assert.ok(!Object.values(transport).some(value=>typeof value==='function'&&/delete|send|modify|mark/i.test(value.name)));
 requests.length=0;await transport.trash('access','message0001');
 assert.equal(requests.length,1);assert.equal(requests[0].method,'POST');assert.equal(requests[0].url.pathname,'/gmail/v1/users/me/messages/message0001/trash');
 await assert.rejects(()=>transport.trash('access','../labels'),/invalid_contract/);
});
