import test from 'node:test';import assert from 'node:assert/strict';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {metadataStatement} from '../lib/gmail/message-metadata.mjs';
test('built private Worker connects patent acknowledgements, stored mail metadata and official source setup through authenticated APIs',async()=>{
 const h=await oidcWorkerFixture();try{assert.equal((await h.login()).status,303);
 const call=async(path,body,method='POST')=>{const r=await h.fetch(path,{method:body===undefined?'GET':method,...(body===undefined?{}:{headers:{'content-type':'application/json'},body:JSON.stringify(body)})});return {status:r.status,...await r.json()};};
 const project=(await call('/api/life',{type:'project',title:'[합성 테스트] UX09 backend',status:'active'})).item;
 assert.equal((await call('/api/project-modules/'+project.id,{module:'patent',expectedVersion:null},'PUT')).status,201);
 let item=(await call('/api/patent-schedule?projectId='+project.id)).items.find(x=>x.certainty==='expected');assert.ok(item.sourceId);
 const review=await call('/api/patent-schedule/'+item.sourceId,{projectId:project.id,sourceRevision:item.sourceRevision,reviewed:true,expectedVersion:0},'PUT');assert.equal(review.status,200);assert.equal(review.item.reviewed,true);assert.equal(review.item.certainty,'expected');
 item=(await call('/api/patent-schedule?projectId='+project.id)).items.find(x=>x.sourceId===item.sourceId);assert.equal(item.reviewed,true);assert.equal((await call('/api/patent-schedule/'+item.sourceId,{projectId:project.id,sourceRevision:item.sourceRevision,reviewed:false,expectedVersion:item.version},'PUT')).item.reviewed,false);
 const library=(await call('/api/library',{kind:'other',title:'[합성] saved mail',receivedOn:'2026-10-21',sourceRef:'https://mail.google.com/mail/u/0/#all/synthetic-mail-001',body:'Original inert text <script>never executable</script>'})).item;
 const libraryDetail=await call('/api/library/'+library.id);assert.match(libraryDetail.original.url,/authuser=owner%40gmail.com/);assert.equal((await call('/api/library')).items.find(x=>x.id===library.id).sourceRef,'https://mail.google.com/mail/u/0/#all/synthetic-mail-001');
 const owner=(await h.db().prepare('SELECT user_id AS owner FROM life_projects WHERE id=?').bind(project.id).first()).owner,stamp=Date.now(),mid='synthetic-mail-001';
 await h.db().prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES(?,'Label_999','Synthetic',?,'patent',1,1,?,?)").bind(owner,project.id,stamp,stamp).run();
 await h.db().prepare("INSERT INTO gmail_project_messages(user_id,message_id,thread_id,label_id,project_id,library_id,category,received_at,subject,original_url,body_hash,mapping_state,has_attachment,imported_at) VALUES(?,?,?,'Label_999',?,?,'patent',?,'[합성] saved mail','https://mail.google.com/mail/u/0/#all/synthetic-mail-001','fixture-hash','mapped',0,?)").bind(owner,mid,'synthetic-thread-001',project.id,library.id,stamp,stamp).run();
 await metadataStatement(h.db(),owner,mid,{payload:{headers:[{name:'From',value:'Client <client@example.com>'},{name:'To',value:'owner@gmail.com'}]},snippet:'actual fixture summary'},'owner@gmail.com',stamp).run();
 const list=await call('/api/gmail/project-messages?projectId='+project.id);assert.equal(list.status,200);assert.equal(list.items[0].direction,'received');assert.equal(list.items[0].from.email,'client@example.com');assert.match(list.items[0].originalUrl,/authuser=owner%40gmail.com/);
 const detail=await call('/api/gmail/project-messages/'+mid);assert.equal(detail.status,200);assert.equal(detail.bodyIsInertText,true);assert.equal(detail.message.body,'Original inert text <script>never executable</script>');assert.equal(detail.attachments.length,0);
 assert.equal((await call('/api/gmail/project-messages/'+mid+'/metadata',{})).code,'gmail_not_connected');
 const sources=await call('/api/project-programs/register-references',{projectId:project.id});assert.equal(sources.status,200);assert.equal(sources.items.length,3);assert.equal((await call('/api/project-programs/discover',{projectId:project.id})).state,'not_configured');
 assert.equal((await h.dispatch(h.env.PUBLIC_ORIGIN+'/api/patent-schedule?projectId='+project.id)).status,401);
 assert.equal((await h.dispatch(h.env.PUBLIC_ORIGIN+'/api/gmail/project-messages/'+mid)).status,401);
 }finally{await h.close();}
});
