import {id,fields,hash,StoreError,storageError} from '../notion/persistence-core.mjs';
import {preservedTaskRecords,linkPreservedTaskRecord} from './legacy-records.mjs';
import {rows,first} from '../notion/d1-core.mjs';
import {readNotionHttpBody} from '../notion/http-api.mjs';
import {createProjectExecutionApi} from './project-execution-api.mjs';
import {publicStep} from './project-steps-api.mjs';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
/** A view/adapter of project_steps, never a second task ledger. */
export function createTasksApi(deps){return async request=>{try{
 const user=await deps.getUser();if(!user?.userId)return json({ok:false,code:'unauthenticated'},401);
 const binding=await deps.getDb();if(!binding)throw new StoreError('storage_unavailable');const db=binding.withSession?.('first-primary')??binding,owner=id(user.userId),url=new URL(request.url);
 if(!['GET','HEAD'].includes(request.method)&&(request.headers.get('origin')&&request.headers.get('origin')!==url.origin||request.headers.get('sec-fetch-site')==='cross-site'))return json({ok:false,code:'origin_rejected'},403);
 if(request.method==='GET'&&url.searchParams.get('view')==='records')return json(await preservedTaskRecords(db,owner,url));
 if(request.method==='PATCH')return json(await linkPreservedTaskRecord(db,owner,await readNotionHttpBody(request)));
 if(request.method==='GET'){
  if([...url.searchParams.keys()].some(k=>!['projectId','status'].includes(k)))throw new StoreError('invalid_contract');
  const projectId=url.searchParams.get('projectId'),status=url.searchParams.get('status')??'all';if(!['all','open','done'].includes(status))throw new StoreError('invalid_contract');if(projectId!==null){id(projectId);if(!await first(db,'SELECT id FROM life_projects WHERE deleted_at IS NULL AND user_id=? AND id=?',[owner,projectId]))throw new StoreError('not_found');}
  const items=await rows(db,"SELECT s.*,p.title AS project_title,p.archived_at AS project_archived_at FROM project_steps s JOIN life_projects p ON p.deleted_at IS NULL AND p.user_id=s.user_id AND p.id=s.project_id WHERE s.user_id=? AND s.archived_at IS NULL AND p.archived_at IS NULL AND NOT EXISTS(SELECT 1 FROM record_provenance r WHERE r.user_id=p.user_id AND r.record_type='project' AND r.record_id=p.id AND r.classification='synthetic_confirmed')"+(projectId?' AND s.project_id=?':'')+(status==='all'?'':status==='done'?" AND s.status='done'":" AND s.status<>'done'")+" ORDER BY s.status='done',p.pinned DESC,p.updated_at DESC,s.position,s.id",[owner,...(projectId?[projectId]:[])]);
  return json({ok:true,items:items.map(s=>({...publicStep(s),projectTitle:s.project_title})),legacyNotesUrl:'/#tasks-records',archiveUrl:'/#tasks-records',exportUrl:'/api/account/export'});
 }
 if(request.method==='POST'){
  const a=await readNotionHttpBody(request);fields(a,['projectId','clientId','title','note','dueOn','makeNext','verification','sourceNoteId']);id(a.projectId);const {projectId,...body}=a;
  if(!await first(db,'SELECT id FROM life_projects WHERE deleted_at IS NULL AND user_id=? AND id=? AND archived_at IS NULL',[owner,projectId]))throw new StoreError('not_found');
  if(a.sourceNoteId!==undefined){id(a.sourceNoteId);const note=await first(db,'SELECT project_id FROM life_journal_entries WHERE user_id=? AND id=? AND archived_at IS NULL',[owner,a.sourceNoteId]);if(!note)throw new StoreError('not_found');if(note.project_id&&note.project_id!==projectId)throw new StoreError('invalid_relation');body.clientId='note-task-'+hash({owner,noteId:a.sourceNoteId});}
  id(body.clientId);
  const previous=await first(db,'SELECT * FROM project_steps WHERE user_id=? AND client_id=?',[owner,body.clientId]);
  if(previous&&(previous.project_id!==projectId||previous.title!==body.title||(previous.note??null)!==(body.note??null)||(previous.due_on??null)!==(body.dueOn??null)))throw new StoreError('idempotency_conflict');
  return createProjectExecutionApi(deps)(new Request(url.origin+'/api/projects/'+encodeURIComponent(projectId)+'/steps',{method:'POST',headers:request.headers,body:JSON.stringify(body)}));
 }
 return json({ok:false,code:'method_not_allowed'},405);
}catch(e){const code=(e instanceof StoreError?e:storageError(e)).message;return json({ok:false,code},code==='not_found'?404:code==='storage_unavailable'?503:code==='invalid_relation'?422:['idempotency_conflict','version_conflict'].includes(code)?409:400);}};}
