import {diaryAttachmentCandidates} from './diary-pptx.mjs';
import {createGmailImportStore} from './import-store.mjs';
import {importMailSchedules} from './schedule-extract.mjs';
import {metadataStatement,withMetadata} from './message-metadata.mjs';
import { createHash, randomUUID } from "node:crypto";
import { fail } from "../notion/persistence-core.mjs";
import { changedGuard, conditionGuard } from "../notion/d1-core.mjs";
import { sealGmail, unsealGmail } from "./crypto.mjs";
import { GMAIL_READ_SCOPE } from "./transport.mjs";
import { header, safeMessageText, lamLessonCandidate, isLamDigestSubject } from "./content.mjs";
import { parseLessonTitle } from "../lam/lesson-parse.mjs";
import { provenanceStatement } from "../records/provenance.mjs";

const json=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const CATEGORIES=new Set(["lam_onboarding","lam_study","patent","general_requests"]);
const SAFE_ID=/^[A-Za-z0-9_-]{1,100}$/;
const labelIdOk=id=>/^Label_[0-9]+$/.test(id);
const sha=value=>createHash("sha256").update(value).digest("hex");
const dateKst=millis=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul"}).format(new Date(millis));
const originalUrl=id=>`https://mail.google.com/mail/u/0/#all/${encodeURIComponent(id)}`;
// A manual first collection is deliberately small. The opaque next-page cursor
// is retained in D1 so the owner can continue later without expanding this page.
const USER_LABEL_PAGE_LIMIT=20;
const ATTACHMENT_LIMIT=524288,ATTACHMENT_TYPES=new Set(['application/pdf','text/plain','text/csv','image/png','image/jpeg','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
const REFRESH_INTERVAL_MS=5*60_000, REFRESH_LEASE_MS=120_000, MAX_REFRESH_LABELS=5;
function attachmentParts(payload,out=[]){if(!payload||typeof payload!=='object')return out;if(payload.body?.attachmentId&&payload.filename)out.push({attachmentId:String(payload.body.attachmentId),filename:String(payload.filename),mimeType:String(payload.mimeType??'').toLowerCase().split(';')[0],byteSize:Number(payload.body.size??0)});for(const part of Array.isArray(payload.parts)?payload.parts:[])attachmentParts(part,out);return out;}
function safeFilename(value){const name=String(value).replace(/[\\/\0-\x1f\x7f]/g,'_').replace(/^\.+/,'').trim().slice(0,128);return name||'attachment';}
function metadata(message){
  const receivedAt=Number(message.internalDate);
  if(!Number.isSafeInteger(receivedAt)||receivedAt<1)fail("gmail_unavailable");
  const subject=header(message,"subject").slice(0,200)||"(No subject)";
  return {receivedAt,receivedOn:dateKst(receivedAt),subject,threadId:String(message.threadId??"")};
}
async function bodyJson(request){let value;try{value=await request.json();}catch{fail("invalid_contract");}if(!value||typeof value!=="object"||Array.isArray(value))fail("invalid_contract");return value;}

const SYNC_PHASES=new Set(['token','label_list','message_list','message_lookup','message_read','message_parse','metadata_store','message_store','lesson_parse','lesson_lookup','lesson_store','lesson_attachment','schedule_store','cursor_save','finalize']);
const SAFE_SYNC_PROVIDER_CODES=new Set(['gmail_auth_expired','gmail_permission_error','gmail_rate_limited','gmail_scope_insufficient','gmail_account_mismatch','gmail_label_missing','gmail_source_missing','gmail_not_configured','gmail_token_unreadable','gmail_request_rejected','gmail_timeout','gmail_network_error','gmail_redirect_rejected','gmail_invalid_response',...Array.from({length:100},(_,i)=>`gmail_http_${500+i}`)]);
function safeCode(error,phase){const code=String(error?.message??'');if(SAFE_SYNC_PROVIDER_CODES.has(code))return code;if(SYNC_PHASES.has(phase))return `gmail_sync_${phase}`;return 'gmail_unavailable';}
function retryAt(code,failedAt,priorCount){if(['gmail_auth_expired','gmail_scope_insufficient','gmail_account_mismatch','gmail_permission_error','gmail_token_unreadable'].includes(code))return failedAt+24*60*60_000;if(code==='gmail_rate_limited')return failedAt+Math.min(60,15*2**Math.min(priorCount,2))*60_000;return failedAt+Math.min(30,2**Math.min(priorCount,4))*60_000;}

async function storeMessagePage({db,owner,binding,page,transport,token,now,lease,account,generation,onPhase=()=>{}}){
 // Gmail omits `messages` for an empty label; treat that documented empty
 // result as a completed page while rejecting malformed non-array payloads.
 const messages=page.messages===undefined?[]:page.messages;
 if(!Array.isArray(messages)||messages.length>USER_LABEL_PAGE_LIMIT||messages.some(m=>!SAFE_ID.test(String(m.id??''))))fail('gmail_unavailable');
 const imported=[],duplicates=[],skipped=[];
 const writeGuards=()=>[
  conditionGuard(db,"EXISTS(SELECT 1 FROM gmail_connection WHERE user_id=? AND generation=? AND state IN ('configured','connected'))",[owner,generation]),
  conditionGuard(db,"EXISTS(SELECT 1 FROM gmail_project_bindings b JOIN life_projects p ON p.user_id=b.user_id AND p.id=b.project_id WHERE b.user_id=? AND b.label_id=? AND b.project_id=? AND b.active=1 AND b.version=? AND p.archived_at IS NULL)",[owner,binding.label_id,binding.project_id,binding.version]),
  ...(lease?[conditionGuard(db,"EXISTS(SELECT 1 FROM gmail_sync_controls WHERE user_id=? AND generation=? AND lease_token=? AND lease_expires_at>?)",[owner,lease.generation,lease.token,now()])]:[]),
 ];
 for(const stub of messages){
  onPhase('message_lookup');
  const existing=await db.prepare("SELECT g.subject,g.thread_id AS threadId,i.body,g.library_id AS libraryId,g.project_id AS projectId,g.label_id AS labelId,m.message_id AS metadataId FROM gmail_project_messages g JOIN library_items i ON i.user_id=g.user_id AND i.id=g.library_id LEFT JOIN gmail_message_metadata m ON m.user_id=g.user_id AND m.message_id=g.message_id WHERE g.user_id=? AND g.message_id=?").bind(owner,stub.id).first();
  if(existing){if(existing.projectId===binding.project_id){onPhase('schedule_store');await importMailSchedules({db,userId:owner,projectId:binding.project_id,messageId:stub.id,threadId:existing.threadId,body:existing.body,originalUrl:originalUrl(stub.id),now:now(),writeGuards});}if(existing.projectId===binding.project_id&&isLamDigestSubject(existing.subject)){onPhase('message_read');const remote=await transport.read(token,stub.id);if(remote.id!==stub.id)fail('gmail_source_missing');onPhase('lesson_attachment');const candidatesOverride=await diaryAttachmentCandidates({message:remote,transport,token}).then(items=>items.length?items:undefined);onPhase('lesson_parse');await createGmailImportStore(db).importDiarySections({userId:owner,message:remote,now:now(),projectId:['lam_onboarding','lam_study'].includes(binding.category)?binding.project_id:undefined,writeGuards,candidatesOverride,onPhase:next=>{onPhase(next);}});}if(!existing.metadataId){onPhase('message_read');const remote=await (transport.metadata??transport.read)(token,stub.id);if(remote.id!==stub.id)fail('gmail_source_missing');onPhase('metadata_store');await db.batch([metadataStatement(db,owner,stub.id,remote,account,now()),...writeGuards()]);}const mappingState=existing.projectId===binding.project_id?'mapped':'project_conflict',statement=db.prepare("INSERT OR IGNORE INTO gmail_project_message_labels(user_id,message_id,label_id,mapping_state,linked_at) VALUES(?,?,?,?,?)").bind(owner,stub.id,binding.label_id,mappingState,now());onPhase('metadata_store');await db.batch([statement,...writeGuards()]);if(mappingState==='mapped')duplicates.push(stub.id);else skipped.push({messageId:stub.id,reason:'already_linked_elsewhere'});continue;}
  onPhase('message_read');const message=await transport.read(token,stub.id);onPhase('message_parse');const meta=metadata(message),safeBody=safeMessageText(message.payload);if(!safeBody){skipped.push({messageId:stub.id,reason:'no_safe_text_body'});continue;}
  onPhase('message_parse');
  const attachments=attachmentParts(message.payload).filter(a=>a.attachmentId.length<=200&&Number.isSafeInteger(a.byteSize)&&a.byteSize>=0);
  onPhase('message_lookup');const priorImport=await db.prepare("SELECT g.library_id AS libraryId,i.project_id AS projectId FROM gmail_imports g JOIN library_items i ON i.user_id=g.user_id AND i.id=g.library_id WHERE g.user_id=? AND g.message_id=?").bind(owner,stub.id).first();
  if(priorImport){if(priorImport.projectId!==binding.project_id){skipped.push({messageId:stub.id,reason:'existing_import_requires_review'});continue;}
   const existingRecord=await db.prepare("SELECT id FROM gmail_project_messages WHERE user_id=? AND message_id=?").bind(owner,stub.id).first();if(existingRecord){duplicates.push(stub.id);continue;}
   const values=[owner,stub.id,meta.threadId,binding.label_id,binding.project_id,priorImport.libraryId,binding.category,meta.receivedAt,meta.subject,originalUrl(stub.id),sha(safeBody),attachments.length?1:0,now()];
   const statements=[db.prepare("INSERT INTO gmail_project_messages(user_id,message_id,thread_id,label_id,project_id,library_id,category,received_at,subject,original_url,body_hash,mapping_state,has_attachment,imported_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,'mapped',?,?)").bind(...values),db.prepare("INSERT OR IGNORE INTO gmail_project_message_labels(user_id,message_id,label_id,mapping_state,linked_at) VALUES(?,?,?,'mapped',?)").bind(owner,stub.id,binding.label_id,now())];
   for(const attachment of attachments)statements.push(db.prepare("INSERT OR IGNORE INTO gmail_project_attachments(user_id,id,message_id,attachment_id,filename,mime_type,byte_size,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(owner,randomUUID(),stub.id,attachment.attachmentId,safeFilename(attachment.filename),attachment.mimeType||'application/octet-stream',attachment.byteSize,now()));
   statements.push(metadataStatement(db,owner,stub.id,message,account,now()),...writeGuards());onPhase('metadata_store');await db.batch(statements);duplicates.push(stub.id);continue;
  }
  const dedupe=await db.prepare("SELECT id FROM library_items WHERE user_id=? AND dedupe_key=?").bind(owner,`gmail:${stub.id}`).first();if(dedupe){skipped.push({messageId:stub.id,reason:'existing_import_requires_review'});continue;}
  const lesson=binding.category==='lam_study'?lamLessonCandidate(message):null,kind=lesson?'learning_sheet':'other',itemId=randomUUID(),createdAt=new Date(now()).toISOString(),sourceRef=originalUrl(stub.id),lessonData=lesson??null;
  const statements=[db.prepare(`INSERT INTO library_items(id,user_id,kind,title,source_service,source_ref,dedupe_key,received_on,topic,summary,body,goal_id,project_id,read_at,archived_at,created_at,updated_at)
   VALUES(?,?,?,?,'gmail',?,?,?, ?,NULL,?,NULL,?,NULL,NULL,?,?)`).bind(itemId,owner,kind,meta.subject,sourceRef,`gmail:${stub.id}`,lessonData?.receivedOn??meta.receivedOn,lessonData?parseLessonTitle(meta.subject).topic:null,safeBody,binding.project_id,createdAt,createdAt),provenanceStatement(db,{userId:owner,recordType:'library',recordId:itemId,createdAt,evidence:'gmail_readonly_user_authorized_import'}),
   db.prepare("INSERT INTO gmail_project_messages(user_id,message_id,thread_id,label_id,project_id,library_id,category,received_at,subject,original_url,body_hash,mapping_state,has_attachment,imported_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,'mapped',?,?)").bind(owner,stub.id,meta.threadId,binding.label_id,binding.project_id,itemId,binding.category,meta.receivedAt,meta.subject,sourceRef,sha(safeBody),attachments.length?1:0,now()),
   db.prepare("INSERT OR IGNORE INTO gmail_project_message_labels(user_id,message_id,label_id,mapping_state,linked_at) VALUES(?,?,?,'mapped',?)").bind(owner,stub.id,binding.label_id,now())];
  if(lessonData){onPhase('lesson_lookup');const prior=await db.prepare("SELECT message_id AS messageId FROM gmail_imports WHERE user_id=? AND thread_id=? AND day_number=? ORDER BY received_at DESC LIMIT 1").bind(owner,lessonData.threadId,lessonData.dayNumber).first();statements.push(db.prepare("INSERT INTO gmail_imports(user_id,message_id,thread_id,library_id,received_at,lesson_date,day_number,relation_kind,related_message_id) VALUES(?,?,?,?,?,?,?,?,?)").bind(owner,stub.id,meta.threadId,itemId,lessonData.receivedAt,lessonData.lessonDate,lessonData.dayNumber,lessonData.relationKind,prior?.messageId??null));}
  for(const attachment of attachments)statements.push(db.prepare("INSERT OR IGNORE INTO gmail_project_attachments(user_id,id,message_id,attachment_id,filename,mime_type,byte_size,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(owner,randomUUID(),stub.id,attachment.attachmentId,attachment.filename,attachment.mimeType||'application/octet-stream',attachment.byteSize,now()));
  statements.push(metadataStatement(db,owner,stub.id,message,account,now()),...writeGuards());
  onPhase('message_store');try{await db.batch(statements);}catch(error){const winner=await db.prepare("SELECT project_id AS projectId FROM gmail_project_messages WHERE user_id=? AND message_id=?").bind(owner,stub.id).first();if(winner?.projectId!==binding.project_id)throw error;}onPhase('lesson_attachment');const candidatesOverride=await diaryAttachmentCandidates({message,transport,token}).then(items=>items.length?items:undefined);onPhase('lesson_parse');await createGmailImportStore(db).importDiarySections({userId:owner,message,now:now(),projectId:['lam_onboarding','lam_study'].includes(binding.category)?binding.project_id:undefined,writeGuards,candidatesOverride,onPhase:next=>{onPhase(next);}});onPhase('schedule_store');await importMailSchedules({db,userId:owner,projectId:binding.project_id,messageId:stub.id,threadId:meta.threadId,body:safeBody,originalUrl:sourceRef,now:now(),writeGuards});imported.push(stub.id);
 }
 return {imported,duplicates,skipped};
}

/** User-selected Gmail label reads. Existing Study/Daily compatibility routes remain separate. */
export async function handleGmailWorkspaceRequest({request,path,owner,user,db,connection,config,transport,source="mock",now=Date.now}){
  const key=path.join("/");
  const handled=key==="labels"||key==="bindings"||key.startsWith("bindings/")||key==="sync-label"||key==="sync-recent"||key==="project-messages"||key.startsWith("project-messages/")||key.startsWith("attachments/");
  if(!handled)return null;
  const method=request.method;
  const connected=!!connection&&connection.state!=="disconnected";
  const requireConnected=()=>{if(!connected)fail("gmail_not_connected");if(connection.scopes!==GMAIL_READ_SCOPE)fail("gmail_scope_insufficient");if(!config?.tokenKey)fail("gmail_not_configured");};
  const access=async()=>{requireConnected();const refreshToken=await unsealGmail(connection.token_enc,config.tokenKey,owner),token=await transport.refresh(refreshToken);if(token.scope&&token.scope!==GMAIL_READ_SCOPE)fail("gmail_scope_insufficient");if(!token.access_token)fail("gmail_auth_expired");const mailbox=await transport.profile(token.access_token);if(String(mailbox).toLowerCase()!==String(user.email??"").toLowerCase())fail("gmail_account_mismatch");return token.access_token;};
  if(key==="labels"&&method==="GET"){
    if(!connected)return json({ok:true,state:"not_connected",labels:[],source:"unverified"});
    const token=await access();return json({ok:true,state:"connected",labels:await transport.userLabels(token),source});
  }
  if(key==="bindings"&&method==="GET"){
    const r=await db.prepare("SELECT b.label_id AS labelId,b.label_name AS labelName,b.project_id AS projectId,b.category,b.active,b.version,b.updated_at AS updatedAt,c.updated_at AS lastSyncAt,(SELECT count(*) FROM gmail_project_messages gm WHERE gm.user_id=b.user_id AND gm.label_id=b.label_id AND gm.project_id=b.project_id) AS importedCount,CASE WHEN c.label_id IS NULL THEN 'unstarted' WHEN c.complete=1 THEN 'complete' ELSE 'more_available' END AS historyState FROM gmail_project_bindings b LEFT JOIN gmail_project_cursors c ON c.user_id=b.user_id AND c.label_id=b.label_id WHERE b.user_id=? ORDER BY b.label_name").bind(owner).all();
    return json({ok:true,bindings:r.results??[],state:(r.results??[]).length?"selected":"no_selected_labels"});
  }
  if(key.startsWith("bindings/")&&(method==="PUT"||method==="DELETE")){
    const labelId=decodeURIComponent(path[1]??"");if(!labelIdOk(labelId))fail("invalid_contract");
    const body=await bodyJson(request);if(Object.keys(body).some(k=>!(["projectId","category","expectedVersion"].includes(k))))fail("invalid_contract");
    if(!(body.expectedVersion===null||Number.isSafeInteger(body.expectedVersion)&&body.expectedVersion>0))fail("invalid_contract");
    if(method==="PUT"&&(!CATEGORIES.has(body.category)||typeof body.projectId!=="string"||!SAFE_ID.test(body.projectId))||method==="DELETE"&&(body.projectId!==undefined||body.category!==undefined))fail("invalid_contract");
    if(method==='DELETE'){
      const current=await db.prepare("SELECT version FROM gmail_project_bindings WHERE user_id=? AND label_id=?").bind(owner,labelId).first();
      if(!current&&body.expectedVersion===null)return json({ok:true,removed:false,recordsPreserved:true});
      if(!current||current.version!==body.expectedVersion)fail('version_conflict');
      await db.batch([db.prepare("UPDATE gmail_project_bindings SET active=0,version=version+1,updated_at=? WHERE user_id=? AND label_id=? AND version=?").bind(now(),owner,labelId,body.expectedVersion),changedGuard(db),db.prepare("DELETE FROM gmail_project_cursors WHERE user_id=? AND label_id=?").bind(owner,labelId)]);
      return json({ok:true,removed:true,recordsPreserved:true});
    }
    const token=await access(),labels=await transport.userLabels(token),label=labels.find(x=>x.id===labelId);if(!label)fail("gmail_label_missing");
    if(method==="PUT"&&!await db.prepare("SELECT id FROM life_projects WHERE user_id=? AND id=? AND archived_at IS NULL").bind(owner,body.projectId).first())fail("project_not_found");
    const current=await db.prepare("SELECT version,project_id AS projectId,category,active FROM gmail_project_bindings WHERE user_id=? AND label_id=?").bind(owner,labelId).first();
    if(body.expectedVersion===null){if(current){if(method==="PUT"&&current.active&&current.projectId===body.projectId&&current.category===body.category)return json({ok:true,binding:{labelId,labelName:label.name,...current},unchanged:true});fail("version_conflict");}if(method==="DELETE")return json({ok:true,removed:false});
      if((await db.prepare("SELECT count(*) AS total FROM gmail_project_bindings WHERE user_id=? AND active=1").bind(owner).first())?.total>=MAX_REFRESH_LABELS)fail("gmail_refresh_label_limit");
      await db.prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES(?,?,?,?,?,1,1,?,?)").bind(owner,labelId,label.name,body.projectId,body.category,now(),now()).run();
    }else{if(!current||current.version!==body.expectedVersion)fail("version_conflict");if(method==="DELETE"){await db.prepare("UPDATE gmail_project_bindings SET active=0,version=version+1,updated_at=? WHERE user_id=? AND label_id=? AND version=?").bind(now(),owner,labelId,body.expectedVersion).run();await db.prepare("DELETE FROM gmail_project_cursors WHERE user_id=? AND label_id=?").bind(owner,labelId).run();return json({ok:true,removed:true,recordsPreserved:true});}
      await db.prepare("UPDATE gmail_project_bindings SET label_name=?,project_id=?,category=?,active=1,version=version+1,updated_at=? WHERE user_id=? AND label_id=? AND version=?").bind(label.name,body.projectId,body.category,now(),owner,labelId,body.expectedVersion).run();
    }
    const saved=await db.prepare("SELECT label_id AS labelId,label_name AS labelName,project_id AS projectId,category,active,version,updated_at AS updatedAt FROM gmail_project_bindings WHERE user_id=? AND label_id=?").bind(owner,labelId).first();return json({ok:true,binding:saved},body.expectedVersion===null?201:200);
  }
  if(key==="sync-recent"&&method==="POST"){
    const body=await bodyJson(request);if(Object.keys(body).length)fail('invalid_contract');requireConnected();
    if(connection.state==='error'||connection.failure)fail(connection.failure==='gmail_auth_expired'?'gmail_auth_expired':connection.failure==='gmail_permission_error'?'gmail_permission_error':'gmail_not_connected');
    const bindings=(await db.prepare("SELECT b.* FROM gmail_project_bindings b JOIN life_projects p ON p.user_id=b.user_id AND p.id=b.project_id WHERE b.user_id=? AND b.active=1 AND p.archived_at IS NULL ORDER BY b.label_id").bind(owner).all()).results??[];
    if(bindings.length===0)return json({ok:true,state:'no_selected_labels',checkedLabels:[],imported:0,duplicates:0,skipped:[],lastAttemptAt:null,lastSuccessAt:null,source});
    if(bindings.length>MAX_REFRESH_LABELS)fail('gmail_refresh_label_limit');
    const startedAt=now(),tokenId=randomUUID(),generation=connection.generation;
    const claimed=await db.prepare(`INSERT INTO gmail_sync_controls(user_id,generation,lease_token,lease_expires_at,last_attempt_at,last_success_at,failure_code,backoff_until,failure_count,version)
      VALUES(?,?,?,?,?,?,NULL,NULL,0,1)
      ON CONFLICT(user_id) DO UPDATE SET generation=excluded.generation,lease_token=excluded.lease_token,lease_expires_at=excluded.lease_expires_at,last_attempt_at=excluded.last_attempt_at,last_success_at=CASE WHEN gmail_sync_controls.generation<>excluded.generation THEN excluded.last_success_at ELSE gmail_sync_controls.last_success_at END,failure_code=NULL,backoff_until=CASE WHEN gmail_sync_controls.generation<>excluded.generation THEN NULL ELSE gmail_sync_controls.backoff_until END,failure_count=CASE WHEN gmail_sync_controls.generation<>excluded.generation THEN 0 ELSE gmail_sync_controls.failure_count END,version=gmail_sync_controls.version+1
      WHERE gmail_sync_controls.generation<>excluded.generation OR (COALESCE(gmail_sync_controls.lease_expires_at,0)<=? AND COALESCE(gmail_sync_controls.backoff_until,0)<=? AND (gmail_sync_controls.last_success_at IS NULL OR gmail_sync_controls.last_success_at<=?))
      RETURNING user_id,version`).bind(owner,generation,tokenId,startedAt+REFRESH_LEASE_MS,startedAt,connection.last_read_at??null,startedAt,startedAt,startedAt-REFRESH_INTERVAL_MS).first();
    if(!claimed){const prior=await db.prepare("SELECT lease_expires_at AS leaseExpiresAt,last_attempt_at AS lastAttemptAt,last_success_at AS lastSuccessAt,backoff_until AS backoffUntil,failure_code AS failureCode FROM gmail_sync_controls WHERE user_id=? AND generation=?").bind(owner,generation).first();const nextAt=Math.max(Number(prior?.leaseExpiresAt??0)>startedAt?Number(prior.leaseExpiresAt):0,Number(prior?.backoffUntil??0),Number(prior?.lastSuccessAt??0)+REFRESH_INTERVAL_MS);return json({ok:true,state:Number(prior?.leaseExpiresAt??0)>startedAt?'in_progress':'throttled',checkedLabels:[],imported:0,duplicates:0,skipped:[],lastAttemptAt:prior?.lastAttemptAt??null,lastSuccessAt:prior?.lastSuccessAt??null,nextAllowedAt:nextAt||null,failureCode:prior?.failureCode??null,source});}
    const lease={token:tokenId,generation,version:claimed.version};
    let phase='token';
    try{
      const token=await access();phase='label_list';const remoteLabels=await transport.userLabels(token),checkedLabels=[],all={imported:0,duplicates:0,skipped:[]};
      for(const binding of bindings){const remote=remoteLabels.find(label=>label.id===binding.label_id);if(!remote)fail('gmail_label_missing');phase='message_list';const page=await transport.listUserLabel(token,binding.label_id,{maxResults:USER_LABEL_PAGE_LIMIT});if(page.nextPageToken!==undefined&&(typeof page.nextPageToken!=='string'||!page.nextPageToken||page.nextPageToken.length>2048))fail('gmail_unavailable');phase='message_import';const result=await storeMessagePage({db,owner,binding,page,transport,token,now,lease,account:user.email,generation:connection.generation,onPhase:nextPhase=>{phase=nextPhase;}});all.imported+=result.imported.length;all.duplicates+=result.duplicates.length;all.skipped.push(...result.skipped);checkedLabels.push(binding.label_name);
        // First recent check seeds the independent historical cursor at page two.
        phase='cursor_save';const cursor=await db.prepare("SELECT page_token AS pageToken,complete FROM gmail_project_cursors WHERE user_id=? AND label_id=?").bind(owner,binding.label_id).first();if(!cursor){const next=page.nextPageToken??null,seed=db.prepare("INSERT INTO gmail_project_cursors(user_id,label_id,page_token,complete,version,updated_at) VALUES(?,?,?,?,1,?)").bind(owner,binding.label_id,next,next?0:1,now()),bindingGuard=conditionGuard(db,"EXISTS(SELECT 1 FROM gmail_project_bindings b JOIN life_projects p ON p.user_id=b.user_id AND p.id=b.project_id WHERE b.user_id=? AND b.label_id=? AND b.project_id=? AND b.active=1 AND b.version=? AND p.archived_at IS NULL)",[owner,binding.label_id,binding.project_id,binding.version]),leaseGuard=conditionGuard(db,"EXISTS(SELECT 1 FROM gmail_sync_controls WHERE user_id=? AND generation=? AND lease_token=? AND lease_expires_at>?)",[owner,generation,tokenId,now()]);await db.batch([seed,bindingGuard,leaseGuard]);}
      }
      phase='finalize';const completedAt=now();await db.batch([db.prepare("UPDATE gmail_sync_controls SET lease_token=NULL,lease_expires_at=NULL,last_success_at=?,failure_code=NULL,backoff_until=NULL,failure_count=0,version=version+1 WHERE user_id=? AND generation=? AND lease_token=? AND lease_expires_at>? AND version=?").bind(completedAt,owner,generation,tokenId,completedAt,lease.version),conditionGuard(db,"EXISTS(SELECT 1 FROM gmail_sync_controls WHERE user_id=? AND generation=? AND lease_token IS NULL AND last_success_at=? AND version=?)",[owner,generation,completedAt,lease.version+1]),db.prepare("UPDATE gmail_connection SET state='connected',last_read_at=?,failure=NULL WHERE user_id=? AND generation=?").bind(completedAt,owner,generation),changedGuard(db)]);
      const more=(await db.prepare("SELECT count(*) AS total FROM gmail_project_cursors WHERE user_id=? AND complete=0").bind(owner).first())?.total??0;
      return json({ok:true,state:'connected',checkedLabels,imported:all.imported,duplicates:all.duplicates,skipped:all.skipped,moreHistoryPages:Number(more),lastAttemptAt:startedAt,lastSuccessAt:completedAt,source});
    }catch(error){
      const code=safeCode(error,phase),failedAt=now(),prior=await db.prepare("SELECT failure_count AS failureCount,last_success_at AS lastSuccessAt FROM gmail_sync_controls WHERE user_id=? AND generation=? AND lease_token=?").bind(owner,generation,tokenId).first(),count=Math.min(6,Number(prior?.failureCount??0)+1),backoffUntil=retryAt(code,failedAt,count);await db.prepare("UPDATE gmail_sync_controls SET lease_token=NULL,lease_expires_at=NULL,failure_code=?,backoff_until=?,failure_count=?,version=version+1 WHERE user_id=? AND generation=? AND lease_token=?").bind(code,backoffUntil,count,owner,generation,tokenId).run();if(['gmail_auth_expired','gmail_permission_error','gmail_scope_insufficient','gmail_account_mismatch'].includes(code))await db.prepare("UPDATE gmail_connection SET state='error',failure=? WHERE user_id=? AND generation=?").bind(code,owner,generation).run();const status=code==='gmail_auth_expired'?401:code==='gmail_permission_error'||code==='gmail_scope_insufficient'||code==='gmail_account_mismatch'?403:code==='gmail_rate_limited'?429:code==='gmail_label_missing'||code==='gmail_source_missing'?404:code==='gmail_refresh_label_limit'?409:503;return json({ok:false,code,lastAttemptAt:startedAt,lastSuccessAt:prior?.lastSuccessAt??connection.last_read_at??null,retryAfterMs:Math.max(0,backoffUntil-failedAt),source},status);
    }
  }
  if(key==="sync-label"&&method==="POST"){
    const body=await bodyJson(request);if(Object.keys(body).some(k=>k!=="labelId")||!labelIdOk(body.labelId))fail("invalid_contract");
    const binding=await db.prepare("SELECT * FROM gmail_project_bindings WHERE user_id=? AND label_id=? AND active=1").bind(owner,body.labelId).first();if(!binding)fail("gmail_label_not_selected");
    const project=await db.prepare("SELECT id FROM life_projects WHERE user_id=? AND id=? AND archived_at IS NULL").bind(owner,binding.project_id).first();if(!project)fail("project_not_found");
    const cursor=await db.prepare("SELECT page_token AS pageToken,version FROM gmail_project_cursors WHERE user_id=? AND label_id=?").bind(owner,body.labelId).first();
    if(cursor&&cursor.pageToken===null)return json({ok:true,imported:0,duplicates:0,skipped:[],moreAvailable:false,state:'history_complete',source});
    const token=await access(),labels=await transport.userLabels(token),remoteLabel=labels.find(x=>x.id===body.labelId);if(!remoteLabel)fail("gmail_label_missing");
    const page=await transport.listUserLabel(token,body.labelId,{pageToken:cursor?.pageToken??undefined,maxResults:USER_LABEL_PAGE_LIMIT});
    const result=await storeMessagePage({db,owner,binding,page,transport,token,now,account:user.email,generation:connection.generation});
    const next=typeof page.nextPageToken==="string"&&page.nextPageToken.length<=2048?page.nextPageToken:null;if(page.nextPageToken!==undefined&&!next)fail("gmail_unavailable");
    const cursorUpdate=next?db.prepare("INSERT INTO gmail_project_cursors(user_id,label_id,page_token,complete,version,updated_at) VALUES(?,?,?,0,1,?) ON CONFLICT(user_id,label_id) DO UPDATE SET page_token=excluded.page_token,complete=0,version=gmail_project_cursors.version+1,updated_at=excluded.updated_at").bind(owner,body.labelId,next,now()):db.prepare("INSERT INTO gmail_project_cursors(user_id,label_id,page_token,complete,version,updated_at) VALUES(?,?,NULL,1,1,?) ON CONFLICT(user_id,label_id) DO UPDATE SET page_token=NULL,complete=1,version=gmail_project_cursors.version+1,updated_at=excluded.updated_at").bind(owner,body.labelId,now());
    const stillSelected=conditionGuard(db,"EXISTS(SELECT 1 FROM gmail_project_bindings b JOIN life_projects p ON p.user_id=b.user_id AND p.id=b.project_id WHERE b.user_id=? AND b.label_id=? AND b.project_id=? AND b.active=1 AND b.version=? AND p.archived_at IS NULL)",[owner,binding.label_id,binding.project_id,binding.version]);await db.batch([cursorUpdate,stillSelected]);
    return json({ok:true,imported:result.imported.length,duplicates:result.duplicates.length,skipped:result.skipped,moreAvailable:!!next,state:next?'history_more':'history_complete',source});
  }
  if(key==="project-messages"&&method==="GET"){
    const url=new URL(request.url),projectId=url.searchParams.get("projectId"),cursor=url.searchParams.get("before"),limit=Math.min(50,Math.max(1,Number(url.searchParams.get("limit"))||30));if(!projectId||!SAFE_ID.test(projectId))fail("invalid_contract");
    let before=null;if(cursor){const match=/^(\d+)~([A-Za-z0-9_-]{1,100})$/.exec(cursor);if(!match||!Number.isSafeInteger(Number(match[1]))||Number(match[1])<1)fail("invalid_contract");before={receivedAt:Number(match[1]),messageId:match[2]};}
    if(!await db.prepare("SELECT id FROM life_projects WHERE user_id=? AND id=?").bind(owner,projectId).first())fail("project_not_found");
    const result=await db.prepare(`SELECT g.message_id AS messageId,g.thread_id AS threadId,g.label_id AS labelId,g.category,g.received_at AS receivedAt,g.subject,g.original_url AS originalUrl,g.library_id AS libraryId,g.has_attachment AS hasAttachment,m.metadata_json AS metadataJson FROM gmail_project_messages g LEFT JOIN gmail_message_metadata m ON m.user_id=g.user_id AND m.message_id=g.message_id WHERE g.user_id=? AND g.project_id=? ${before?"AND (g.received_at<? OR (g.received_at=? AND g.message_id<?))":""} ORDER BY g.received_at DESC,g.message_id DESC LIMIT ?`).bind(...(before?[owner,projectId,before.receivedAt,before.receivedAt,before.messageId,limit+1]:[owner,projectId,limit+1])).all();
    const items=result.results??[],more=items.length>limit;if(more)items.pop();const last=items.at(-1);return json({ok:true,items:items.map(row=>withMetadata(row,user.email)),nextBefore:more&&last?`${last.receivedAt}~${last.messageId}`:null,source:"site_db"});
  }
  if(path[0]==='project-messages'&&path.length===3&&path[2]==='metadata'&&method==='POST'){
    const id=decodeURIComponent(path[1]);if(!SAFE_ID.test(id))fail('invalid_contract');const body=await bodyJson(request);if(Object.keys(body).length)fail('invalid_contract');
    const row=await db.prepare('SELECT message_id AS messageId,thread_id AS threadId FROM gmail_project_messages WHERE user_id=? AND message_id=?').bind(owner,id).first();if(!row)fail('gmail_source_missing');
    const token=await access(),message=await (transport.metadata??transport.read)(token,id);if(message.id!==id||String(message.threadId??'')!==row.threadId)fail('gmail_source_missing');
    await metadataStatement(db,owner,id,message,user.email,now()).run();const saved=await db.prepare('SELECT metadata_json AS metadataJson FROM gmail_message_metadata WHERE user_id=? AND message_id=?').bind(owner,id).first();
    return json({ok:true,message:withMetadata({...row,...saved},user.email),source});
  }
  if(key.startsWith("project-messages/")&&path.length===2&&method==="GET"){
    const messageId=decodeURIComponent(path[1]??"");if(!SAFE_ID.test(messageId))fail("invalid_contract");const row=await db.prepare("SELECT g.message_id AS messageId,g.thread_id AS threadId,g.category,g.received_at AS receivedAt,g.subject,g.original_url AS originalUrl,g.project_id AS projectId,g.label_id AS labelId,i.id AS libraryId,i.body,i.topic,i.kind,m.metadata_json AS metadataJson FROM gmail_project_messages g JOIN library_items i ON i.user_id=g.user_id AND i.id=g.library_id LEFT JOIN gmail_message_metadata m ON m.user_id=g.user_id AND m.message_id=g.message_id WHERE g.user_id=? AND g.message_id=?").bind(owner,messageId).first();if(!row)fail("gmail_source_missing");const attachments=await db.prepare("SELECT id,filename,mime_type AS mimeType,byte_size AS byteSize,content_hash AS contentHash,imported_at AS importedAt FROM gmail_project_attachments WHERE user_id=? AND message_id=? ORDER BY filename").bind(owner,messageId).all();return json({ok:true,message:withMetadata(row,user.email),attachments:attachments.results??[],bodyIsInertText:true,bodyMayBeTruncated:(row.body?.length??0)>=40000,source:"site_db"});
  }
  if(path[0]==='project-messages'&&path[1]&&path[2]==='attachments'&&path[4]==='import'&&method==='POST'){
    if(path.length!==5)fail('invalid_contract');const messageId=decodeURIComponent(path[1]),attachmentId=decodeURIComponent(path[3]);if(!SAFE_ID.test(messageId)||!attachmentId||attachmentId.length>200)fail('invalid_contract');const body=await bodyJson(request);if(Object.keys(body).length)fail('invalid_contract');const row=await db.prepare("SELECT a.id,a.filename,a.mime_type AS mimeType,a.byte_size AS byteSize,a.imported_at AS importedAt,m.label_id AS labelId FROM gmail_project_attachments a JOIN gmail_project_messages m ON m.user_id=a.user_id AND m.message_id=a.message_id JOIN gmail_project_bindings b ON b.user_id=m.user_id AND b.label_id=m.label_id AND b.active=1 WHERE a.user_id=? AND a.message_id=? AND a.attachment_id=?").bind(owner,messageId,attachmentId).first();if(!row)fail('gmail_source_missing');if(row.importedAt)return json({ok:true,attachment:{id:row.id,filename:row.filename,byteSize:row.byteSize,importedAt:row.importedAt},duplicate:true});if(!ATTACHMENT_TYPES.has(row.mimeType))fail('unsupported_attachment');if(row.byteSize>ATTACHMENT_LIMIT)fail('gmail_attachment_too_large');const token=await access(),remote=await transport.attachment(token,messageId,attachmentId);if(!remote||typeof remote.data!=='string'||Number(remote.size)!==row.byteSize||remote.size>ATTACHMENT_LIMIT)fail('gmail_attachment_too_large');const bytes=Buffer.from(remote.data,'base64url');if(bytes.byteLength!==row.byteSize||bytes.byteLength>ATTACHMENT_LIMIT)fail('gmail_attachment_too_large');const encoded=bytes.toString('base64url'),sealed=await sealGmail(encoded,config.tokenKey,owner),hash=sha(bytes);const saved=await db.prepare("UPDATE gmail_project_attachments SET encrypted_data=?,content_hash=?,imported_at=? WHERE user_id=? AND id=? AND imported_at IS NULL RETURNING id,filename,byte_size AS byteSize,imported_at AS importedAt").bind(sealed,hash,now(),owner,row.id).first();if(!saved)fail('version_conflict');return json({ok:true,attachment:saved,source});
  }
  if(path[0]==='attachments'&&path.length===2&&method==='GET'){
    const id=decodeURIComponent(path[1]);if(!SAFE_ID.test(id))fail('invalid_contract');const row=await db.prepare("SELECT filename,mime_type AS mimeType,encrypted_data AS encryptedData,content_hash AS contentHash,byte_size AS byteSize FROM gmail_project_attachments WHERE user_id=? AND id=? AND imported_at IS NOT NULL").bind(owner,id).first();if(!row||!row.encryptedData)fail('gmail_source_missing');const tokenKey=config?.tokenKey;if(!tokenKey)fail('gmail_not_configured');const bytes=Buffer.from(await unsealGmail(row.encryptedData,tokenKey,owner),'base64url');if(bytes.byteLength!==row.byteSize||sha(bytes)!==row.contentHash)fail('gmail_unavailable');return new Response(bytes,{status:200,headers:{'Content-Type':'application/octet-stream','Content-Length':String(bytes.byteLength),'Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(safeFilename(row.filename))}`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }
  return json({ok:false,code:"method_not_allowed"},405);
}
