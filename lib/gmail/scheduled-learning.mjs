import { randomUUID } from "node:crypto";
import { unsealGmail } from "./crypto.mjs";
import { createGmailTransport, isGmailReadScope, normalizeGmailScope } from "./transport.mjs";
import { decodeProjectCursor, encodeProjectCursor } from "./project-cursor.mjs";
import { storeMessagePage } from "./workspaces-api.mjs";
import { changedGuard, conditionGuard } from "../notion/d1-core.mjs";

const PAGE_SIZE=20, START_UTC=Date.UTC(2026,9,1,15), LEASE_MS=14*60_000, REQUEST_BUDGET=48;
const safeProvider=new Set(["gmail_auth_expired","gmail_permission_error","gmail_rate_limited","gmail_scope_insufficient","gmail_account_mismatch","gmail_label_missing","gmail_source_missing","gmail_not_configured","gmail_token_unreadable","gmail_request_rejected","gmail_timeout","gmail_network_error","gmail_redirect_rejected","gmail_invalid_response",...Array.from({length:100},(_,i)=>`gmail_http_${500+i}`)]);
const stageCode=(error,phase)=>safeProvider.has(String(error?.message??""))?String(error.message):`gmail_cron_${phase}`;
const retryAt=(code,now,count)=>["gmail_auth_expired","gmail_scope_insufficient","gmail_account_mismatch","gmail_permission_error","gmail_token_unreadable"].includes(code)?now+86400000:now+Math.min(30,2**Math.min(count,4))*60000;
const queryFor=(start,end)=>`after:${start} before:${end}`;

export async function runScheduledLearningSync({db,env,now=Date.now}){
 const started=now();if(!env.OIDC_OWNER_SUB)return {state:"failed",failureCode:"gmail_not_configured"};const owner=`google:${env.OIDC_OWNER_SUB}`,connection=await db.prepare("SELECT user_id AS userId,token_enc AS tokenEnc,scopes,state,generation FROM gmail_connection WHERE user_id=? AND state IN ('configured','connected')").bind(owner).first();
 if(!connection)return {state:"skipped",reason:"no_connected_mailbox"};
 if(connection.userId!==owner)return {state:"failed",failureCode:"gmail_account_mismatch"};
 if(!isGmailReadScope(connection.scopes))return {state:"failed",failureCode:"gmail_scope_insufficient"};
 if(!env.GMAIL_TOKEN_KEY||!env.GMAIL_CLIENT_ID||!env.GMAIL_CLIENT_SECRET||!env.GMAIL_REDIRECT_URI||!env.OIDC_OWNER_EMAIL)return {state:"failed",failureCode:"gmail_not_configured"};
 const labels=(await db.prepare("SELECT label_id,label_name,project_id,category,version FROM gmail_project_bindings WHERE user_id=? AND active=1 AND label_name IN ('Daily','Study') ORDER BY label_name").bind(owner).all()).results??[];
 if(!labels.length)return {state:"skipped",reason:"no_daily_study_bindings"};
 const tokenId=randomUUID(),generation=connection.generation;
 const lease=await db.prepare(`INSERT INTO gmail_sync_controls(user_id,generation,lease_token,lease_expires_at,last_attempt_at,last_success_at,failure_code,backoff_until,failure_count,version)
 VALUES(?,?,?,?,?,NULL,NULL,NULL,0,1) ON CONFLICT(user_id) DO UPDATE SET generation=excluded.generation,lease_token=excluded.lease_token,lease_expires_at=excluded.lease_expires_at,last_attempt_at=excluded.last_attempt_at,failure_code=NULL,backoff_until=NULL,failure_count=CASE WHEN gmail_sync_controls.generation<>excluded.generation THEN 0 ELSE gmail_sync_controls.failure_count END,version=gmail_sync_controls.version+1
 WHERE gmail_sync_controls.generation<>excluded.generation OR (COALESCE(gmail_sync_controls.lease_expires_at,0)<=? AND COALESCE(gmail_sync_controls.backoff_until,0)<=?) RETURNING version`).bind(owner,generation,tokenId,started+LEASE_MS,started,started,started).first();
 if(!lease)return {state:"skipped",reason:"lease_or_backoff"};
 let phase="token",requestCount=0,activeLabelId=null;
 const transport=createGmailTransport({clientId:env.GMAIL_CLIENT_ID,clientSecret:env.GMAIL_CLIENT_SECRET,redirectUri:env.GMAIL_REDIRECT_URI,fetchImpl:async(...args)=>{if(requestCount>=REQUEST_BUDGET){const e=new Error("gmail_cron_request_budget");throw e;}requestCount++;return fetch(...args);}});
 const failControl=async code=>{const failed=now(),prior=await db.prepare("SELECT failure_count AS failureCount FROM gmail_sync_controls WHERE user_id=? AND generation=? AND lease_token=?").bind(owner,generation,tokenId).first(),count=Math.min(6,Number(prior?.failureCount??0)+1);await db.prepare("UPDATE gmail_sync_controls SET lease_token=NULL,lease_expires_at=NULL,failure_code=?,backoff_until=?,failure_count=?,version=version+1 WHERE user_id=? AND generation=? AND lease_token=?").bind(code,retryAt(code,failed,count),count,owner,generation,tokenId).run();return {state:"failed",failureCode:code,checkedLabels:[],imported:0,duplicates:0,requestCount};};
 try{
  const refresh=await unsealGmail(connection.tokenEnc,env.GMAIL_TOKEN_KEY,owner),token=await transport.refresh(refresh);
  if(token.scope&&!normalizeGmailScope(token.scope))throw new Error("gmail_scope_insufficient");
  if(!token.access_token)throw new Error("gmail_auth_expired");
  phase="profile";const mailbox=await transport.profile(token.access_token);if(String(mailbox).toLowerCase()!==String(env.OIDC_OWNER_EMAIL).toLowerCase())throw new Error("gmail_account_mismatch");
  phase="label_list";const remoteLabels=await transport.userLabels(token.access_token),result={imported:0,duplicates:0,skipped:0,attachmentErrors:0,checkedLabels:[],pendingLabels:[],requestCount:0},processedMessages=new Set();
  for(const binding of labels){
   activeLabelId=binding.label_id;
   const remote=remoteLabels.find(item=>item.id===binding.label_id&&item.name===binding.label_name);if(!remote)throw new Error("gmail_label_missing");
   const cursor=await db.prepare("SELECT page_token AS pageToken,complete,version FROM gmail_project_cursors WHERE user_id=? AND label_id=?").bind(owner,binding.label_id).first(),state=decodeProjectCursor(cursor?.pageToken),schedule=state.scheduled??{watermarkSec:null,windowStartSec:null,windowEndSec:null,pageToken:null,lastAttemptAt:null,lastSuccessAt:null,imported:0,duplicates:0,skipped:0,failureCode:null,warningCode:null,pending:false};
   if(!schedule.windowStartSec){const watermark=Number(schedule.watermarkSec)||Math.floor(START_UTC/1000);schedule.windowStartSec=watermark-1;schedule.windowEndSec=Math.floor(started/1000);schedule.pageToken=null;schedule.imported=0;schedule.duplicates=0;schedule.skipped=0;}
   schedule.lastAttemptAt=started;schedule.failureCode=null;schedule.warningCode=null;
   const saveProgress=async()=>{const encoded=encodeProjectCursor({historyToken:state.historyToken,scheduled:schedule}),guard=conditionGuard(db,"EXISTS(SELECT 1 FROM gmail_connection WHERE user_id=? AND generation=? AND state IN ('configured','connected')) AND EXISTS(SELECT 1 FROM gmail_project_bindings b JOIN life_projects p ON p.deleted_at IS NULL AND p.user_id=b.user_id AND p.id=b.project_id WHERE b.user_id=? AND b.label_id=? AND b.project_id=? AND b.active=1 AND b.version=? AND p.archived_at IS NULL)",[owner,generation,owner,binding.label_id,binding.project_id,binding.version]);await db.batch([db.prepare("INSERT INTO gmail_project_cursors(user_id,label_id,page_token,complete,version,updated_at) VALUES(?,?,?,?,1,?) ON CONFLICT(user_id,label_id) DO UPDATE SET page_token=excluded.page_token,version=gmail_project_cursors.version+1,updated_at=excluded.updated_at").bind(owner,binding.label_id,encoded,cursor?.complete??1,now()),guard,conditionGuard(db,"EXISTS(SELECT 1 FROM gmail_sync_controls WHERE user_id=? AND generation=? AND lease_token=? AND lease_expires_at>?)",[owner,generation,tokenId,now()])]);};
   await saveProgress();
   phase="message_list";const page=await transport.listUserLabel(token.access_token,binding.label_id,{pageToken:schedule.pageToken??undefined,maxResults:PAGE_SIZE,query:queryFor(schedule.windowStartSec,schedule.windowEndSec)});
   if(page.nextPageToken!==undefined&&(typeof page.nextPageToken!=="string"||!page.nextPageToken||page.nextPageToken.length>4096))throw new Error("gmail_invalid_response");
   phase="message_import";const imported=await storeMessagePage({db,owner,binding,page,transport,token:token.access_token,now,account:env.OIDC_OWNER_EMAIL,generation,lease:{token:tokenId,generation},includeSchedules:false,processedMessages,onPhase:nextPhase=>{phase=nextPhase;},onAttachmentError:code=>{schedule.warningCode=code;}});
   schedule.imported+=imported.imported.length;schedule.duplicates+=imported.duplicates.length;schedule.skipped+=imported.skipped.length;
   const next=page.nextPageToken??null;
   if(next){schedule.pageToken=next;schedule.pending=true;result.pendingLabels.push(binding.label_name);}
   else{schedule.watermarkSec=schedule.windowEndSec;schedule.windowStartSec=null;schedule.windowEndSec=null;schedule.pageToken=null;schedule.pending=false;schedule.lastSuccessAt=now();result.checkedLabels.push(binding.label_name);}
   phase="cursor_save";await saveProgress();
   result.imported+=imported.imported.length;result.duplicates+=imported.duplicates.length;result.skipped+=imported.skipped.length;result.attachmentErrors+=imported.attachmentErrors;
  }
  result.requestCount=requestCount;const completed=now();await db.batch([db.prepare("UPDATE gmail_sync_controls SET lease_token=NULL,lease_expires_at=NULL,last_success_at=?,failure_code=NULL,backoff_until=NULL,failure_count=0,version=version+1 WHERE user_id=? AND generation=? AND lease_token=? AND version=?").bind(completed,owner,generation,tokenId,lease.version),changedGuard(db)]);return {state:result.pendingLabels.length?"pending":"completed",...result,lastAttemptAt:started,lastSuccessAt:completed};
 }catch(error){const code=stageCode(error,phase);console.warn('scheduled Gmail sync failed',code);if(activeLabelId){const row=await db.prepare("SELECT page_token AS pageToken FROM gmail_project_cursors WHERE user_id=? AND label_id=?").bind(owner,activeLabelId).first(),state=decodeProjectCursor(row?.pageToken),scheduled=state.scheduled;if(scheduled){scheduled.lastAttemptAt=started;scheduled.failureCode=code;scheduled.pending=Boolean(scheduled.windowStartSec);await db.prepare("UPDATE gmail_project_cursors SET page_token=?,version=version+1,updated_at=? WHERE user_id=? AND label_id=?").bind(encodeProjectCursor({historyToken:state.historyToken,scheduled}),now(),owner,activeLabelId).run();}}return await failControl(code);}
}
