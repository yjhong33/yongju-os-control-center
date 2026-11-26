import {randomUUID} from 'node:crypto';
import {compareThreeWay} from './local-contract.mjs';
import {safe,fail,hash,canonical,StoreError} from './persistence-core.mjs';
import {statement,first,rows,batch,conditionGuard,changedGuard,targetGuard} from './d1-core.mjs';
import {source} from './d1-registry.mjs';
/** Manual full, paginated read. No patch/outbox dispatch capability is called. */
export async function pullD1({db,ownerId:o,target:t,transport,mappings,now=Date.now}){
 const mode=transport.kind==='local_mock'?'mock':'live',token=randomUUID(),kind='read',start=now(),ttl=60000;
 const old=await first(db,'SELECT * FROM notion_leases WHERE user_id=? AND target_id=? AND kind=?',[o,t.id,kind]);if(old&&old.expires_at>now())fail('busy');const fence=(old?.fence??0)+1;
 await batch(db,[targetGuard(db,o,t.id,t.version),statement(db,'INSERT INTO notion_leases VALUES(?,?,?,?,?,?,?) ON CONFLICT(user_id,target_id,kind) DO UPDATE SET token=excluded.token,fence=excluded.fence,expires_at=excluded.expires_at,version=excluded.version WHERE expires_at<=? AND fence=?',[o,t.id,kind,token,fence,now()+ttl,(old?.version??0)+1,now(),old?.fence??0]),changedGuard(db)]);
 const leaseGuard=()=>conditionGuard(db,'EXISTS(SELECT 1 FROM notion_leases WHERE user_id=? AND target_id=? AND kind=? AND token=? AND fence=? AND expires_at>?)',[o,t.id,kind,token,fence,now()]);
 const event=(kind,payload)=>statement(db,'INSERT INTO notion_api_events VALUES(?,?,?,NULL,?,?,?,?)',[o,randomUUID(),t.id,mode,kind,now(),JSON.stringify({...payload,source:source(transport),runId:token})]);
 const cursorState=await first(db,'SELECT * FROM notion_cursors WHERE user_id=? AND target_id=? AND kind=?',[o,t.id,kind]);const cursorVersion=cursorState?.version??0;
 let cursor=null,count=0,pages=0;const seen=new Set(),seenItems=new Set(),changes=[];
 try{
  await batch(db,[leaseGuard(),event('read_started',{})]);
  for(pages=0;pages<100;pages++){
   const result=t.object_type==='page'?{items:[await transport.readPage({ownerId:o,pageId:t.object_id,mappings,purpose:'manual_read',source:source(transport)})],cursor:null,done:true}:await transport.query({ownerId:o,dataSourceId:t.object_id,mappings,cursor,source:source(transport)});
   safe(result);if(!Array.isArray(result.items)||result.items.length>100||typeof result.done!=='boolean')fail('read_failed');if(!result.done&&(typeof result.cursor!=='string'||!result.cursor.length||seen.has(result.cursor)))fail('read_failed');if(result.cursor)seen.add(result.cursor);
   const writes=[leaseGuard(),targetGuard(db,o,t.id,t.version)];for(const page of result.items){if(!page.ok||page.inTrash!==false||page.dataSourceId!==t.object_id&&t.object_type==='data_source')fail('permission_error');const key=page.pageId+':'+page.editedAt;if(seenItems.has(key))continue;seenItems.add(key);count++;const link=await first(db,'SELECT * FROM notion_item_links WHERE user_id=? AND target_id=? AND page_id=?',[o,t.id,page.pageId]);writes.push(event('read_item',{pageId:page.pageId,title:page.title??'',values:page.values,editedAt:page.editedAt}));if(!link)continue;
    const base=await rows(db,'SELECT * FROM notion_sync_base WHERE user_id=? AND item_id=?',[o,link.id]),project=await first(db,'SELECT * FROM life_projects WHERE deleted_at IS NULL AND user_id=? AND id=?',[o,link.project_id]),pending=await rows(db,"SELECT payload FROM notion_outbox WHERE user_id=? AND item_id=? AND state NOT IN ('applied','cancelled') ORDER BY version DESC",[o,link.id]);const revision=Math.max(0,...base.map(x=>x.revision))+1;let projectImported=false;
    for(const b of base){if(!Object.hasOwn(page.values,b.app_field))continue;const B=JSON.parse(b.value_json),draft=pending.map(x=>JSON.parse(x.payload)).find(x=>x.entry.projectVersion===project?.updated_at&&Object.hasOwn(x.entry.input.changes,b.app_field)),A=draft?.entry.input.changes[b.app_field]??(b.app_field==='status'?project?.status:b.app_field==='next_action'?project?.next_action??'':project?.planned_on??null),N=page.values[b.app_field],verdict=compareThreeWay(B,A,N);if(!verdict.ok)fail('read_failed');changes.push({itemId:link.id,field:b.app_field,state:verdict.state,base:B,app:A,notion:N});
     // Site remains the editor. A read only reports a proposed import; never
     // overwrites core or B. Converged values may advance the shared baseline.
     if(verdict.state==='import_notion')changes[changes.length-1].requiresConfirmation=true;
     if(verdict.state==='converged'&&canonical(N)!==canonical(B))writes.push(statement(db,'UPDATE notion_sync_base SET value_json=?,revision=? WHERE user_id=? AND item_id=? AND app_field=? AND revision=?',[JSON.stringify(N),revision,o,link.id,b.app_field,b.revision]),changedGuard(db));
    }
    if(projectImported)writes.push(statement(db,'UPDATE life_projects SET updated_at=? WHERE user_id=? AND id=? AND updated_at=?',[new Date(Math.max(now(),(Date.parse(project.updated_at)||0)+1)).toISOString(),o,link.project_id,project.updated_at]),changedGuard(db));
   }
   writes.push(event('read_checkpoint',{cursor:result.cursor,count,done:result.done}));await batch(db,writes);cursor=result.cursor;
   if(result.done){await batch(db,[leaseGuard(),targetGuard(db,o,t.id,t.version),conditionGuard(db,'COALESCE((SELECT version FROM notion_cursors WHERE user_id=? AND target_id=? AND kind=?),0)=?',[o,t.id,kind,cursorVersion]),statement(db,'INSERT INTO notion_cursors VALUES(?,?,?,?,?) ON CONFLICT(user_id,target_id,kind) DO UPDATE SET watermark=excluded.watermark,version=excluded.version',[o,t.id,kind,start,cursorVersion+1]),event('read_completed',{count})]);return {ok:true,source:source(transport),count,pages:pages+1,changes,dispatched:0,cursorVersion:cursorVersion+1};}
  }
  fail('read_limit');
 }catch(e){try{await batch(db,[leaseGuard(),event('read_failed',{code:e instanceof StoreError?e.message:'read_failed',cursor,count})]);}catch{}throw e;
 }finally{await statement(db,'UPDATE notion_leases SET expires_at=?,version=version+1 WHERE user_id=? AND target_id=? AND kind=? AND token=? AND fence=? AND expires_at>?',[now(),o,t.id,kind,token,fence,now()]).run();}
}
