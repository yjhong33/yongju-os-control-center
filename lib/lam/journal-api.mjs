import {learningCoverage} from '../gmail/learning-coverage.mjs';
import {randomUUID} from 'node:crypto';
import {fields,id,hash,StoreError,storageError} from '../notion/persistence-core.mjs';
import {first,rows,batch,statement,changedGuard,conditionGuard} from '../notion/d1-core.mjs';
import {readNotionHttpBody} from '../notion/http-api.mjs';
import {validateLamJournalInput} from './lam-journal-store.mjs';
import {buildLessonIndex} from './lesson-parse.mjs';
import {dateOnly} from '../life/project-execution-api.mjs';
const columns={studyDate:'study_date',dayNumber:'day_number',topic:'topic',answer:'answer',quizScore:'quiz_score',keyMistake:'key_mistake',understanding:'understanding',studyMinutes:'study_minutes',hardestPart:'hardest_part',reviewDate:'review_date',nextDepth:'next_depth'};
const entrySelect="SELECT j.*,COALESCE((SELECT classification FROM record_provenance r WHERE r.user_id=j.user_id AND r.record_type='lam' AND r.record_id=j.id),'unknown') AS provenance FROM lam_journal_entries j";
const readEntry=r=>({id:r.id,...Object.fromEntries(Object.entries(columns).map(([k,c])=>[k,r[c]])),createdAt:r.created_at,provenance:r.provenance??'unknown',version:hash(Object.fromEntries(Object.keys(columns).map(k=>[k,r[columns[k]]])))});
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store'}});
const projectSql="SELECT p.id FROM life_projects p JOIN project_module_links l ON l.user_id=p.user_id AND l.project_id=p.id AND l.module_id='lam' WHERE p.user_id=? AND p.id=? AND p.deleted_at IS NULL AND p.archived_at IS NULL";
/** Existing personal LAM ledger. A project is an explicit Lam module view, not a new parallel journal. */
export function createLamJournalApi({getUser,getDb,now=Date.now}){return async request=>{try{
 const user=await getUser();if(!user?.userId)return json({ok:false,code:'unauthenticated',error:'Sign in to continue.'},401);
 const binding=await getDb();if(!binding)throw new StoreError('storage_unavailable');const db=binding.withSession?.('first-primary')??binding,owner=id(user.userId),url=new URL(request.url),parts=url.pathname.slice('/api/lam-journal'.length).split('/').filter(Boolean).map(decodeURIComponent);if(parts.length>1)throw new StoreError('not_found');const pathId=parts.length?id(parts[0]):null;
 if(request.method!=='GET'&&(request.headers.get('origin')&&request.headers.get('origin')!==url.origin||request.headers.get('sec-fetch-site')==='cross-site'))return json({ok:false,code:'origin_rejected'},403);
 const a=request.method==='GET'?null:await readNotionHttpBody(request);let projectId=a?.projectId??url.searchParams.get('projectId');
 if(request.method==='GET'&&projectId===null)projectId=(await first(db,"SELECT p.id FROM life_projects p JOIN project_module_links l ON l.user_id=p.user_id AND l.project_id=p.id AND l.module_id='lam' WHERE p.user_id=? AND p.deleted_at IS NULL AND p.archived_at IS NULL",[owner]))?.id??null;
 if(projectId!==null&&projectId!==undefined){id(projectId);if(!await first(db,projectSql,[owner,projectId]))throw new StoreError('not_found');}
 if(request.method==='GET'&&pathId){
  if([...url.searchParams.keys()].some(k=>k!=='projectId'))throw new StoreError('invalid_contract');
  const entry=await first(db,entrySelect+' WHERE j.user_id=? AND j.id=?',[owner,pathId]);if(!entry)throw new StoreError('not_found');return json({ok:true,entry:readEntry(entry)});
 }
 if(request.method==='GET'){
  if([...url.searchParams.keys()].some(k=>!['projectId','date'].includes(k)))throw new StoreError('invalid_contract');
  const date=url.searchParams.get('date');if(date!==null)dateOnly(date);
  const all=(await rows(db,entrySelect+" WHERE j.user_id=? AND NOT EXISTS(SELECT 1 FROM record_provenance r WHERE r.user_id=j.user_id AND r.record_type='lam' AND r.record_id=j.id AND r.classification='synthetic_confirmed') ORDER BY study_date DESC,created_at DESC,id",[owner])).map(readEntry);
  const materials=await rows(db,`SELECT i.id,i.title,i.summary,i.received_on AS receivedOn,i.project_id AS projectId,i.topic,i.source_ref AS sourceRef,
   (SELECT g.lesson_date FROM gmail_imports g WHERE g.user_id=i.user_id AND g.library_id=i.id) AS lessonDate,
   (SELECT g.day_number FROM gmail_imports g WHERE g.user_id=i.user_id AND g.library_id=i.id) AS dayNumber,
   (SELECT g.received_at FROM gmail_imports g WHERE g.user_id=i.user_id AND g.library_id=i.id) AS gmailReceivedAt,
   (SELECT g.relation_kind FROM gmail_imports g WHERE g.user_id=i.user_id AND g.library_id=i.id) AS gmailRelation,
   (SELECT g.message_id FROM gmail_imports g WHERE g.user_id=i.user_id AND g.library_id=i.id) AS gmailMessageId,
   (SELECT g.related_message_id FROM gmail_imports g WHERE g.user_id=i.user_id AND g.library_id=i.id) AS relatedGmailMessageId,
   (SELECT EXISTS(SELECT 1 FROM gmail_imports p JOIN library_items original ON original.user_id=p.user_id AND original.id=p.library_id WHERE p.user_id=g.user_id AND p.message_id=g.related_message_id AND p.day_number=g.day_number AND original.body=i.body) FROM gmail_imports g WHERE g.user_id=i.user_id AND g.library_id=i.id) AS sameBody
   FROM library_items i WHERE i.user_id=? AND i.kind='learning_sheet' AND i.archived_at IS NULL
   AND (i.project_id IS NULL OR i.project_id=?) AND NOT EXISTS(SELECT 1 FROM record_provenance r WHERE r.user_id=i.user_id AND r.record_type='library' AND r.record_id=i.id AND r.classification='synthetic_confirmed') ORDER BY i.received_on DESC,i.id`,[owner,projectId??null]);
  const lessons=buildLessonIndex(materials,all),dated=lessons.filter(l=>l.lessonDate&&(!date||l.lessonDate===date));
  return json({ok:true,coverage:learningCoverage(lessons),projectId:projectId??null,date,entries:all.filter(e=>!date||e.studyDate===date),lessons:dated.map(l=>({...l,href:projectId?'/projects?'+new URLSearchParams({id:projectId,pt:'learning',lesson:l.id}):'/library/'+encodeURIComponent(l.id),materialsLinked:true,completed:l.records.length>0})),unlinked:lessons.filter(l=>!l.lessonDate).map(l=>({...l,mappingState:'date_unlinked',href:'/library/'+encodeURIComponent(l.id)})),mappingState:dated.length?'linked':'materials_unlinked',timeZone:'Asia/Seoul'});
 }
 fields(a,[...Object.keys(columns),'projectId','clientId','id','expectedVersion']);
 if(!['POST','PATCH'].includes(request.method))return json({ok:false,code:'method_not_allowed'},405);
 if(pathId&&request.method!=='PATCH')return json({ok:false,code:'method_not_allowed'},405);
 if(pathId){if(a.id!==undefined&&a.id!==pathId)throw new StoreError('invalid_contract');a.id=pathId;}
 let current=null;
 if(request.method==='PATCH'){
  id(a.id);if(a.clientId!==undefined||!Object.keys(columns).some(k=>Object.hasOwn(a,k)))throw new StoreError('invalid_contract');
  current=await first(db,entrySelect+' WHERE j.user_id=? AND j.id=?',[owner,a.id]);if(!current)throw new StoreError('not_found');if(a.expectedVersion!==readEntry(current).version)throw new StoreError('version_conflict');
 }
 const validation=validateLamJournalInput(current?{...readEntry(current),...a}:a);if(!validation.ok)return json({ok:false,code:'invalid_contract',error:'Check the highlighted fields.',fields:validation.errors},422);
 const values=validation.value;if(current)for(const [key,column] of Object.entries(columns))if(!Object.hasOwn(a,key))values[key]=current[column];const guard=projectId?[conditionGuard(db,`EXISTS(${projectSql})`,[owner,projectId])]:[];
 if(request.method==='POST'){
  if(a.id!==undefined||a.expectedVersion!==undefined)throw new StoreError('invalid_contract');if(a.clientId!==undefined)id(a.clientId);
  const entryId=a.clientId?'lam-'+hash({owner,clientId:a.clientId}):randomUUID();
  const replay=async()=>{const previous=await first(db,entrySelect+' WHERE j.user_id=? AND j.id=?',[owner,entryId]);if(!previous)return null;const entry=readEntry(previous);if(entry.version!==hash(values))throw new StoreError('idempotency_conflict');return json({ok:true,entry,replayed:true});};
  const old=await replay();if(old)return old;
  // Explicit project guard and insert/provenance execute atomically; no inferred lesson or completion date.
  const at=new Date(now()).toISOString(),keys=Object.keys(columns);
  try{await batch(db,[...guard,statement(db,`INSERT INTO lam_journal_entries(id,user_id,${Object.values(columns).join(',')},created_at) VALUES(${Array(keys.length+3).fill('?').join(',')})`,[entryId,owner,...keys.map(k=>values[k]),at]),statement(db,"INSERT INTO record_provenance(user_id,record_type,record_id,classification,evidence,created_at) VALUES(?,'lam',?,'user_authored','created_by_authenticated_user',?)",[owner,entryId,at])]);}catch(e){const raced=await replay();if(raced)return raced;throw e;}
  return json({ok:true,entry:readEntry(await first(db,entrySelect+' WHERE j.user_id=? AND j.id=?',[owner,entryId]))},201);
 }
 const keys=Object.keys(columns),cols=Object.values(columns);
 await batch(db,[...guard,statement(db,`UPDATE lam_journal_entries SET ${cols.map(c=>c+'=?').join(',')} WHERE user_id=? AND id=? AND ${cols.map(c=>c+' IS ?').join(' AND ')}`,[...keys.map(k=>values[k]),owner,a.id,...cols.map(c=>current[c])]),changedGuard(db)]);
 return json({ok:true,entry:readEntry(await first(db,entrySelect+' WHERE j.user_id=? AND j.id=?',[owner,a.id]))});
}catch(e){const code=(e instanceof StoreError?e:storageError(e)).message;return json({ok:false,code,error:code==='version_conflict'?'This record changed. Reload it before saving.':code==='not_found'?'The learning record or project was not found.':code==='idempotency_conflict'?'This request ID was used for different content.':'Could not process the learning record.'},code==='not_found'?404:['version_conflict','idempotency_conflict'].includes(code)?409:code==='storage_unavailable'?503:400);}};}
