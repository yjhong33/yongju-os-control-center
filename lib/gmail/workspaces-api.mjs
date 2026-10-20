import { createHash, randomUUID } from "node:crypto";
import { fail } from "../notion/persistence-core.mjs";
import { sealGmail, unsealGmail } from "./crypto.mjs";
import { GMAIL_READ_SCOPE } from "./transport.mjs";
import { header, safeMessageText, lamLessonCandidate } from "./content.mjs";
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
function attachmentParts(payload,out=[]){if(!payload||typeof payload!=='object')return out;if(payload.body?.attachmentId&&payload.filename)out.push({attachmentId:String(payload.body.attachmentId),filename:String(payload.filename),mimeType:String(payload.mimeType??'').toLowerCase().split(';')[0],byteSize:Number(payload.body.size??0)});for(const part of Array.isArray(payload.parts)?payload.parts:[])attachmentParts(part,out);return out;}
function safeFilename(value){const name=String(value).replace(/[\\/\0-\x1f\x7f]/g,'_').replace(/^\.+/,'').trim().slice(0,128);return name||'attachment';}
function metadata(message){
  const receivedAt=Number(message.internalDate);
  if(!Number.isSafeInteger(receivedAt)||receivedAt<1)fail("gmail_unavailable");
  const subject=header(message,"subject").slice(0,200)||"(제목 없음)";
  return {receivedAt,receivedOn:dateKst(receivedAt),subject,threadId:String(message.threadId??"")};
}
async function bodyJson(request){let value;try{value=await request.json();}catch{fail("invalid_contract");}if(!value||typeof value!=="object"||Array.isArray(value))fail("invalid_contract");return value;}

/** User-selected Gmail label reads. Existing Study/Daily compatibility routes remain separate. */
export async function handleGmailWorkspaceRequest({request,path,owner,user,db,connection,config,transport,source="mock",now=Date.now}){
  const key=path.join("/");
  const handled=key==="labels"||key==="bindings"||key.startsWith("bindings/")||key==="sync-label"||key==="project-messages"||key.startsWith("project-messages/")||key.startsWith("attachments/");
  if(!handled)return null;
  const method=request.method;
  const connected=!!connection&&connection.state!=="disconnected";
  const requireConnected=()=>{if(!connected)fail("gmail_not_connected");if(connection.scopes!==GMAIL_READ_SCOPE)fail("gmail_scope_insufficient");if(!config?.tokenKey)fail("gmail_not_configured");};
  const access=async()=>{requireConnected();let token;try{token=await transport.refresh(await unsealGmail(connection.token_enc,config.tokenKey,owner));}catch(error){if(error?.message==="gmail_auth_expired")throw error;fail("gmail_unavailable");}if(token.scope&&token.scope!==GMAIL_READ_SCOPE)fail("gmail_scope_insufficient");if(!token.access_token)fail("gmail_auth_expired");const mailbox=await transport.profile(token.access_token);if(String(mailbox).toLowerCase()!==String(user.email??"").toLowerCase())fail("gmail_account_mismatch");return token.access_token;};
  if(key==="labels"&&method==="GET"){
    if(!connected)return json({ok:true,state:"not_connected",labels:[],source:"unverified"});
    const token=await access();return json({ok:true,state:"connected",labels:await transport.userLabels(token),source});
  }
  if(key==="bindings"&&method==="GET"){
    const r=await db.prepare("SELECT label_id AS labelId,label_name AS labelName,project_id AS projectId,category,active,version,updated_at AS updatedAt FROM gmail_project_bindings WHERE user_id=? ORDER BY label_name").bind(owner).all();
    return json({ok:true,bindings:r.results??[],state:(r.results??[]).length?"selected":"no_selected_labels"});
  }
  if(key.startsWith("bindings/")&&(method==="PUT"||method==="DELETE")){
    const labelId=decodeURIComponent(path[1]??"");if(!labelIdOk(labelId))fail("invalid_contract");
    const body=await bodyJson(request);if(Object.keys(body).some(k=>!(["projectId","category","expectedVersion"].includes(k))))fail("invalid_contract");
    if(!(body.expectedVersion===null||Number.isSafeInteger(body.expectedVersion)&&body.expectedVersion>0))fail("invalid_contract");
    if(method==="PUT"&&(!CATEGORIES.has(body.category)||typeof body.projectId!=="string"||!SAFE_ID.test(body.projectId))||method==="DELETE"&&(body.projectId!==undefined||body.category!==undefined))fail("invalid_contract");
    const token=await access(),labels=await transport.userLabels(token),label=labels.find(x=>x.id===labelId);if(!label)fail("gmail_label_missing");
    if(method==="PUT"&&!await db.prepare("SELECT id FROM life_projects WHERE user_id=? AND id=? AND archived_at IS NULL").bind(owner,body.projectId).first())fail("project_not_found");
    const current=await db.prepare("SELECT version,project_id AS projectId,category,active FROM gmail_project_bindings WHERE user_id=? AND label_id=?").bind(owner,labelId).first();
    if(body.expectedVersion===null){if(current){if(method==="PUT"&&current.active&&current.projectId===body.projectId&&current.category===body.category)return json({ok:true,binding:{labelId,labelName:label.name,...current},unchanged:true});fail("version_conflict");}if(method==="DELETE")return json({ok:true,removed:false});
      await db.prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES(?,?,?,?,?,1,1,?,?)").bind(owner,labelId,label.name,body.projectId,body.category,now(),now()).run();
    }else{if(!current||current.version!==body.expectedVersion)fail("version_conflict");if(method==="DELETE"){await db.prepare("UPDATE gmail_project_bindings SET active=0,version=version+1,updated_at=? WHERE user_id=? AND label_id=? AND version=?").bind(now(),owner,labelId,body.expectedVersion).run();await db.prepare("DELETE FROM gmail_project_cursors WHERE user_id=? AND label_id=?").bind(owner,labelId).run();return json({ok:true,removed:true,recordsPreserved:true});}
      await db.prepare("UPDATE gmail_project_bindings SET label_name=?,project_id=?,category=?,active=1,version=version+1,updated_at=? WHERE user_id=? AND label_id=? AND version=?").bind(label.name,body.projectId,body.category,now(),owner,labelId,body.expectedVersion).run();
    }
    const saved=await db.prepare("SELECT label_id AS labelId,label_name AS labelName,project_id AS projectId,category,active,version,updated_at AS updatedAt FROM gmail_project_bindings WHERE user_id=? AND label_id=?").bind(owner,labelId).first();return json({ok:true,binding:saved},body.expectedVersion===null?201:200);
  }
  if(key==="sync-label"&&method==="POST"){
    const body=await bodyJson(request);if(Object.keys(body).some(k=>k!=="labelId")||!labelIdOk(body.labelId))fail("invalid_contract");
    const binding=await db.prepare("SELECT * FROM gmail_project_bindings WHERE user_id=? AND label_id=? AND active=1").bind(owner,body.labelId).first();if(!binding)fail("gmail_label_not_selected");
    const project=await db.prepare("SELECT id FROM life_projects WHERE user_id=? AND id=? AND archived_at IS NULL").bind(owner,binding.project_id).first();if(!project)fail("project_not_found");
    const token=await access(),labels=await transport.userLabels(token),remoteLabel=labels.find(x=>x.id===body.labelId);if(!remoteLabel)fail("gmail_label_missing");
    const cursor=await db.prepare("SELECT page_token AS pageToken,version FROM gmail_project_cursors WHERE user_id=? AND label_id=?").bind(owner,body.labelId).first();
    const page=await transport.listUserLabel(token,body.labelId,{pageToken:cursor?.pageToken??undefined,maxResults:USER_LABEL_PAGE_LIMIT});
    if(!Array.isArray(page.messages)||page.messages.length>USER_LABEL_PAGE_LIMIT||page.messages.some(m=>!SAFE_ID.test(String(m.id??""))))fail("gmail_unavailable");
    const imported=[],duplicates=[],skipped=[];
    for(const stub of page.messages){
      const existing=await db.prepare("SELECT library_id AS libraryId,project_id AS projectId FROM gmail_project_messages WHERE user_id=? AND message_id=?").bind(owner,stub.id).first();
      if(existing){if(existing.projectId!==binding.project_id)skipped.push({messageId:stub.id,reason:"already_linked_elsewhere"});else duplicates.push(stub.id);continue;}
      const message=await transport.read(token,stub.id),meta=metadata(message),safeBody=safeMessageText(message.payload);if(!safeBody){skipped.push({messageId:stub.id,reason:"no_safe_text_body"});continue;}
      const lesson=binding.category==="lam_study"?lamLessonCandidate(message):null;
      const kind=lesson?"learning_sheet":"other",itemId=randomUUID(),createdAt=new Date(now()).toISOString(),sourceRef=originalUrl(stub.id),bodyHash=sha(safeBody);
      const prior=lesson?await db.prepare("SELECT message_id AS messageId FROM gmail_imports WHERE user_id=? AND thread_id=? ORDER BY received_at DESC LIMIT 1").bind(owner,lesson.threadId).first():null;
      const already=await db.prepare("SELECT id FROM library_items WHERE user_id=? AND dedupe_key=?").bind(owner,`gmail:${stub.id}`).first();
      if(already){skipped.push({messageId:stub.id,reason:"existing_import_requires_review"});continue;}
      const lessonData=lesson??null,attachments=attachmentParts(message.payload).filter(a=>a.attachmentId.length<=200&&Number.isSafeInteger(a.byteSize)&&a.byteSize>=0);
      const libraryInsert=db.prepare(`INSERT INTO library_items(id,user_id,kind,title,source_service,source_ref,dedupe_key,received_on,topic,summary,body,goal_id,project_id,read_at,archived_at,created_at,updated_at) VALUES(?,?,?,?,'gmail',?,?,?, ?,NULL,?,NULL,?,NULL,NULL,?,?)`).bind(itemId,owner,kind,meta.subject,sourceRef,`gmail:${stub.id}`,lessonData?.receivedOn??meta.receivedOn,lessonData?parseLessonTitle(meta.subject).topic:null,safeBody,binding.project_id,createdAt,createdAt);
      const provenance=provenanceStatement(db,{userId:owner,recordType:"library",recordId:itemId,createdAt,evidence:"gmail_readonly_user_authorized_import"});
      const messageInsert=db.prepare("INSERT INTO gmail_project_messages(user_id,message_id,thread_id,label_id,project_id,library_id,category,received_at,subject,original_url,body_hash,mapping_state,has_attachment,imported_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,'mapped',?,?)").bind(owner,stub.id,meta.threadId,body.labelId,binding.project_id,itemId,binding.category,meta.receivedAt,meta.subject,sourceRef,bodyHash,attachments.length?1:0,now());
      const statements=[libraryInsert,provenance,messageInsert];
      if(lessonData)statements.push(db.prepare("INSERT INTO gmail_imports(user_id,message_id,thread_id,library_id,received_at,lesson_date,day_number,relation_kind,related_message_id) VALUES(?,?,?,?,?,?,?,?,?)").bind(owner,stub.id,meta.threadId,itemId,lessonData.receivedAt,lessonData.lessonDate,lessonData.dayNumber,prior?"update":lessonData.relationKind,prior?.messageId??null));
      for(const attachment of attachments)statements.push(db.prepare("INSERT OR IGNORE INTO gmail_project_attachments(user_id,id,message_id,attachment_id,filename,mime_type,byte_size,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(owner,randomUUID(),stub.id,attachment.attachmentId,safeFilename(attachment.filename),attachment.mimeType||'application/octet-stream',attachment.byteSize,now()));
      try{await db.batch(statements);imported.push(stub.id);}catch(error){const winner=await db.prepare("SELECT project_id AS projectId FROM gmail_project_messages WHERE user_id=? AND message_id=?").bind(owner,stub.id).first();if(winner?.projectId===binding.project_id)duplicates.push(stub.id);else throw error;}
    }
    const next=typeof page.nextPageToken==="string"&&page.nextPageToken.length<=2048?page.nextPageToken:null;if(page.nextPageToken!==undefined&&!next)fail("gmail_unavailable");
    if(next)await db.prepare("INSERT INTO gmail_project_cursors(user_id,label_id,page_token,complete,version,updated_at) VALUES(?,?,?,0,1,?) ON CONFLICT(user_id,label_id) DO UPDATE SET page_token=excluded.page_token,complete=0,version=gmail_project_cursors.version+1,updated_at=excluded.updated_at").bind(owner,body.labelId,next,now()).run();
    else await db.prepare("INSERT INTO gmail_project_cursors(user_id,label_id,page_token,complete,version,updated_at) VALUES(?,?,NULL,1,1,?) ON CONFLICT(user_id,label_id) DO UPDATE SET page_token=NULL,complete=1,version=gmail_project_cursors.version+1,updated_at=excluded.updated_at").bind(owner,body.labelId,now()).run();
    return json({ok:true,imported:imported.length,duplicates:duplicates.length,skipped,moreAvailable:!!next,source});
  }
  if(key==="project-messages"&&method==="GET"){
    const url=new URL(request.url),projectId=url.searchParams.get("projectId"),cursor=url.searchParams.get("before"),limit=Math.min(50,Math.max(1,Number(url.searchParams.get("limit"))||30));if(!projectId||!SAFE_ID.test(projectId))fail("invalid_contract");
    let before=null;if(cursor){const match=/^(\d+)~([A-Za-z0-9_-]{1,100})$/.exec(cursor);if(!match||!Number.isSafeInteger(Number(match[1]))||Number(match[1])<1)fail("invalid_contract");before={receivedAt:Number(match[1]),messageId:match[2]};}
    if(!await db.prepare("SELECT id FROM life_projects WHERE user_id=? AND id=?").bind(owner,projectId).first())fail("project_not_found");
    const result=await db.prepare(`SELECT message_id AS messageId,thread_id AS threadId,label_id AS labelId,category,received_at AS receivedAt,subject,original_url AS originalUrl,library_id AS libraryId,has_attachment AS hasAttachment FROM gmail_project_messages WHERE user_id=? AND project_id=? ${before?"AND (received_at<? OR (received_at=? AND message_id<?))":""} ORDER BY received_at DESC,message_id DESC LIMIT ?`).bind(...(before?[owner,projectId,before.receivedAt,before.receivedAt,before.messageId,limit+1]:[owner,projectId,limit+1])).all();
    const items=result.results??[],more=items.length>limit;if(more)items.pop();const last=items.at(-1);return json({ok:true,items,nextBefore:more&&last?`${last.receivedAt}~${last.messageId}`:null,source:"site_db"});
  }
  if(key.startsWith("project-messages/")&&method==="GET"){
    const messageId=decodeURIComponent(path[1]??"");if(!SAFE_ID.test(messageId))fail("invalid_contract");const row=await db.prepare("SELECT g.message_id AS messageId,g.thread_id AS threadId,g.category,g.received_at AS receivedAt,g.subject,g.original_url AS originalUrl,g.project_id AS projectId,g.label_id AS labelId,i.id AS libraryId,i.body,i.topic,i.kind FROM gmail_project_messages g JOIN library_items i ON i.user_id=g.user_id AND i.id=g.library_id WHERE g.user_id=? AND g.message_id=?").bind(owner,messageId).first();if(!row)fail("gmail_source_missing");const attachments=await db.prepare("SELECT id,filename,mime_type AS mimeType,byte_size AS byteSize,content_hash AS contentHash,imported_at AS importedAt FROM gmail_project_attachments WHERE user_id=? AND message_id=? ORDER BY filename").bind(owner,messageId).all();return json({ok:true,message:row,attachments:attachments.results??[],bodyIsInertText:true,source:"site_db"});
  }
  if(path[0]==='project-messages'&&path[1]&&path[2]==='attachments'&&path[4]==='import'&&method==='POST'){
    if(path.length!==5)fail('invalid_contract');const messageId=decodeURIComponent(path[1]),attachmentId=decodeURIComponent(path[3]);if(!SAFE_ID.test(messageId)||!attachmentId||attachmentId.length>200)fail('invalid_contract');const body=await bodyJson(request);if(Object.keys(body).length)fail('invalid_contract');const row=await db.prepare("SELECT a.id,a.filename,a.mime_type AS mimeType,a.byte_size AS byteSize,a.imported_at AS importedAt,m.label_id AS labelId FROM gmail_project_attachments a JOIN gmail_project_messages m ON m.user_id=a.user_id AND m.message_id=a.message_id JOIN gmail_project_bindings b ON b.user_id=m.user_id AND b.label_id=m.label_id AND b.active=1 WHERE a.user_id=? AND a.message_id=? AND a.attachment_id=?").bind(owner,messageId,attachmentId).first();if(!row)fail('gmail_source_missing');if(row.importedAt)return json({ok:true,attachment:{id:row.id,filename:row.filename,byteSize:row.byteSize,importedAt:row.importedAt},duplicate:true});if(!ATTACHMENT_TYPES.has(row.mimeType))fail('unsupported_attachment');if(row.byteSize>ATTACHMENT_LIMIT)fail('gmail_attachment_too_large');const token=await access(),remote=await transport.attachment(token,messageId,attachmentId);if(!remote||typeof remote.data!=='string'||Number(remote.size)!==row.byteSize||remote.size>ATTACHMENT_LIMIT)fail('gmail_attachment_too_large');const bytes=Buffer.from(remote.data,'base64url');if(bytes.byteLength!==row.byteSize||bytes.byteLength>ATTACHMENT_LIMIT)fail('gmail_attachment_too_large');const encoded=bytes.toString('base64url'),sealed=await sealGmail(encoded,config.tokenKey,owner),hash=sha(bytes);const saved=await db.prepare("UPDATE gmail_project_attachments SET encrypted_data=?,content_hash=?,imported_at=? WHERE user_id=? AND id=? AND imported_at IS NULL RETURNING id,filename,byte_size AS byteSize,imported_at AS importedAt").bind(sealed,hash,now(),owner,row.id).first();if(!saved)fail('version_conflict');return json({ok:true,attachment:saved,source});
  }
  if(path[0]==='attachments'&&path.length===2&&method==='GET'){
    const id=decodeURIComponent(path[1]);if(!SAFE_ID.test(id))fail('invalid_contract');const row=await db.prepare("SELECT filename,mime_type AS mimeType,encrypted_data AS encryptedData,content_hash AS contentHash,byte_size AS byteSize FROM gmail_project_attachments WHERE user_id=? AND id=? AND imported_at IS NOT NULL").bind(owner,id).first();if(!row||!row.encryptedData)fail('gmail_source_missing');const tokenKey=config?.tokenKey;if(!tokenKey)fail('gmail_not_configured');const bytes=Buffer.from(await unsealGmail(row.encryptedData,tokenKey,owner),'base64url');if(bytes.byteLength!==row.byteSize||sha(bytes)!==row.contentHash)fail('gmail_unavailable');return new Response(bytes,{status:200,headers:{'Content-Type':'application/octet-stream','Content-Length':String(bytes.byteLength),'Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(safeFilename(row.filename))}`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }
  return json({ok:false,code:"method_not_allowed"},405);
}
