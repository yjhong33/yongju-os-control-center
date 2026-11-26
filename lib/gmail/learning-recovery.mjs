import {createGmailImportStore} from './import-store.mjs';
import {header,isLamDigestSubject} from './content.mjs';
import {conditionGuard} from '../notion/d1-core.mjs';
import {fail} from '../notion/persistence-core.mjs';

const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const html=body=>new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LAM learning recovery</title><main><h1>LAM learning recovery</h1>${body}</main></html>`,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'private, no-store','content-security-policy':"default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",'x-content-type-options':'nosniff'}});
const selfAddress=(value,email)=>value.split(',').some(part=>(part.match(/<([^<>]+)>/)?.[1]??part.trim()).toLowerCase()===email.toLowerCase());

/** Explicit owner recovery, max three IDs; no inbox search, attachments, schedules or cursor/watermark changes. */
export async function recoverLearning({request,owner,user,db,connection,access,transport,now,source}){
 const bindings=(await db.prepare("SELECT label_id,label_name,project_id,version FROM gmail_project_bindings WHERE user_id=? AND active=1 AND label_name IN ('Daily','Study') AND category IN ('lam_study','lam_onboarding') ORDER BY label_name").bind(owner).all()).results??[];
 if(request.method==='GET')return html(`<p>Recover missing LAM sections from up to three explicitly selected self-addressed Daily briefing messages. Existing lessons, answers, notes and completion records are preserved. This does not run the scheduled sync.</p><form method="post"><label>Selected learning label <select name="labelId">${bindings.map(b=>`<option value="${escape(b.label_id)}">${escape(b.label_name)}</option>`).join('')}</select></label><p><label>Message IDs (one per line, maximum 3)<br><textarea name="messageIds" rows="4" cols="40" required></textarea></label></p><button type="submit">Recover selected learning sections</button></form>`);
 if(request.method!=='POST')fail('invalid_contract');
 if(request.headers.get('origin')!==new URL(request.url).origin)fail('origin_rejected');
 const form=request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded');
 const raw=await request.text();if(raw.length>2048)fail('invalid_contract');
 let body;try{body=form?Object.fromEntries(new URLSearchParams(raw)):JSON.parse(raw);}catch{fail('invalid_contract');}
 if(!body||Object.keys(body).some(k=>!['labelId','messageIds'].includes(k)))fail('invalid_contract');
 const ids=form?String(body.messageIds??'').trim().split(/\s+/):body.messageIds;
 if(!Array.isArray(ids)||ids.length<1||ids.length>3||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!/^\w[\w-]{7,99}$/.test(id)))fail('invalid_contract');
 const binding=bindings.find(b=>b.label_id===body.labelId);if(!binding)fail('gmail_label_not_selected');
 const moduleLink=await db.prepare("SELECT project_id AS projectId FROM project_module_links WHERE user_id=? AND module_id='lam'").bind(owner).first();if(moduleLink&&moduleLink.projectId!==binding.project_id)fail('version_conflict');
 const token=await access(),remoteLabels=await transport.userLabels(token);
 if(!remoteLabels.some(l=>l.id===binding.label_id&&l.name===binding.label_name))fail('gmail_label_missing');
 const generation=connection.generation,writeGuards=()=>[
  conditionGuard(db,"EXISTS(SELECT 1 FROM gmail_connection WHERE user_id=? AND generation=? AND state IN ('configured','connected'))",[owner,generation]),
  conditionGuard(db,"EXISTS(SELECT 1 FROM gmail_project_bindings b JOIN life_projects p ON p.deleted_at IS NULL AND p.user_id=b.user_id AND p.id=b.project_id WHERE b.user_id=? AND b.label_id=? AND b.project_id=? AND b.active=1 AND b.version=? AND p.archived_at IS NULL)",[owner,binding.label_id,binding.project_id,binding.version]),
 ];
 // Validate every requested original before any write; no arbitrary mailbox read/list expansion.
 const messages=[];
 for(const id of ids){const m=await transport.read(token,id);if(m.id!==id||!m.labelIds?.includes(binding.label_id)||!isLamDigestSubject(header(m,'subject'))||!selfAddress(header(m,'from'),user.email)||!selfAddress(header(m,'to'),user.email))fail('gmail_source_missing');messages.push(m);}
 const store=createGmailImportStore(db),results=[];
 for(const message of messages){
  const prior=await db.prepare("SELECT project_id AS projectId FROM gmail_project_messages WHERE user_id=? AND message_id=?").bind(owner,message.id).first();
  if(prior&&prior.projectId!==binding.project_id)fail('version_conflict');
  const result=await store.importDiarySections({userId:owner,message,projectId:binding.project_id,now:now(),writeGuards});results.push({messageId:message.id,...result});
 }
 const lessons=(await store.list(owner)).filter(l=>ids.includes(l.messageId)).map(l=>({libraryId:l.libraryId,messageId:l.messageId,dayNumber:l.dayNumber,lessonDate:l.lessonDate,sectionKey:l.sectionKey,deliveryKind:l.deliveryKind,relatedLibraryId:l.relatedLibraryId,lessonHref:l.lessonHref}));
 const result={ok:true,state:'manual_recovery_completed',results,lessons,recordsPreserved:true,scheduledRun:false,source};
 return form?html(`<pre>${escape(JSON.stringify(result,null,2))}</pre><p><a href="/api/gmail/reprocess-learning">Recover another explicit selection</a></p>`):Response.json(result,{headers:{'cache-control':'private, no-store'}});
}
