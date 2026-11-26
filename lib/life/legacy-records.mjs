import {hash,id,fields,StoreError} from '../notion/persistence-core.mjs';
import {first,rows,batch,statement,conditionGuard,changedGuard} from '../notion/d1-core.mjs';
const select="SELECT n.*,p.title AS project_title,COALESCE((SELECT classification FROM record_provenance r WHERE r.user_id=n.user_id AND r.record_type='journal' AND r.record_id=n.id),'unknown') AS provenance FROM life_journal_entries n LEFT JOIN life_projects p ON p.deleted_at IS NULL AND p.user_id=n.user_id AND p.id=n.project_id";
const version=n=>hash([n.id,n.occurred_at,n.title,n.body,n.project_id,n.goal_id,n.archived_at,n.created_at]);
const dto=n=>({id:n.id,title:n.title,body:n.body,occurredAt:n.occurred_at,createdAt:n.created_at,projectId:n.project_id,projectTitle:n.project_title,goalId:n.goal_id,archivedAt:n.archived_at,provenance:n.provenance,version:version(n)});
export async function preservedTaskRecords(db,owner,url){
 if([...url.searchParams.keys()].some(k=>!['view','cursor'].includes(k)))throw new StoreError('invalid_contract');
 let c=null;const raw=url.searchParams.get('cursor');if(raw){if(raw.length>2048)throw new StoreError('invalid_contract');try{c=JSON.parse(Buffer.from(raw,'base64url').toString('utf8'));}catch{throw new StoreError('invalid_contract');}if(raw.length>2048||!Array.isArray(c)||c.length!==3||c.some(x=>typeof x!=='string'||!x||x.length>200))throw new StoreError('invalid_contract');}
 const found=await rows(db,select+' WHERE n.user_id=?'+(c?' AND (n.occurred_at<? OR (n.occurred_at=? AND n.created_at<?) OR (n.occurred_at=? AND n.created_at=? AND n.id<?))':'')+' ORDER BY n.occurred_at DESC,n.created_at DESC,n.id DESC LIMIT 51',[owner,...(c?[c[0],c[0],c[1],c[0],c[1],c[2]]:[])]),page=found.slice(0,50),last=page.at(-1);
 return {ok:true,items:page.map(dto),nextCursor:found.length>50?Buffer.from(JSON.stringify([last.occurred_at,last.created_at,last.id])).toString('base64url'):null,readOnlyContent:true};
}
/** Explicit relation-only action; never creates a task or rewrites an old record's content. */
export async function linkPreservedTaskRecord(db,owner,a){
 fields(a,['sourceNoteId','projectId','expectedVersion']);id(a.sourceNoteId);id(a.projectId);if(typeof a.expectedVersion!=='string')throw new StoreError('invalid_contract');
 const note=await first(db,select+' WHERE n.user_id=? AND n.id=?',[owner,a.sourceNoteId]);if(!note)throw new StoreError('not_found');
 const project=await first(db,'SELECT id,goal_id FROM life_projects WHERE deleted_at IS NULL AND user_id=? AND id=? AND archived_at IS NULL',[owner,a.projectId]);if(!project)throw new StoreError('not_found');if(note.goal_id&&note.goal_id!==project.goal_id)throw new StoreError('invalid_relation');
 if(note.project_id===project.id)return {ok:true,item:dto(note),replayed:true};
 if(a.expectedVersion!==version(note))throw new StoreError('version_conflict');
 await batch(db,[conditionGuard(db,'EXISTS(SELECT 1 FROM life_projects WHERE deleted_at IS NULL AND user_id=? AND id=? AND archived_at IS NULL AND goal_id IS ?)',[owner,project.id,project.goal_id]),statement(db,'UPDATE life_journal_entries SET project_id=? WHERE user_id=? AND id=? AND title IS ? AND body IS ? AND occurred_at IS ? AND created_at IS ? AND goal_id IS ? AND project_id IS ? AND archived_at IS ?',[project.id,owner,note.id,note.title,note.body,note.occurred_at,note.created_at,note.goal_id,note.project_id,note.archived_at]),changedGuard(db)]);
 return {ok:true,item:dto(await first(db,select+' WHERE n.user_id=? AND n.id=?',[owner,note.id]))};
}
