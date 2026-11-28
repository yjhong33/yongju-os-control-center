import {diaryAttachmentCandidates} from './diary-pptx.mjs';
import {learningCoverage} from './learning-coverage.mjs';
import { createHash, randomBytes } from "node:crypto";
import { fail, StoreError, storageError } from "../notion/persistence-core.mjs";
import { first, statement, batch, changedGuard, conditionGuard } from "../notion/d1-core.mjs";
import { readNotionHttpBody } from "../notion/http-api.mjs";
import { sealGmail, unsealGmail, gmailChallenge } from "./crypto.mjs";
import { ALLOWED_LABELS, GMAIL_MODIFY_SCOPE, GMAIL_READ_SCOPE, isGmailReadScope, normalizeGmailScope } from "./transport.mjs";
import { createGmailImportStore } from "./import-store.mjs";
import { handleGmailWorkspaceRequest } from "./workspaces-api.mjs";
import { handleGmailAttentionRequest } from "./attention-api.mjs";
import { googleAccountMatches } from '../oidc/google-account.mjs';

const json=(value,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
const digest=value=>createHash("sha256").update(value).digest("hex");
const SCOPES=GMAIL_READ_SCOPE;

export function createGmailApi({getUser,getDb,getTransport,getConfig,getSource=()=>"mock",now=Date.now}) {
  return async request=>{
    try {
      const user=await getUser();
      if(!user?.userId)return json({ok:false,code:"unauthenticated"},401);
      const owner=String(user.userId),db0=await getDb();if(!db0)fail("storage_unavailable");
      const cookieOf=name=>{const raw=request.headers.get("cookie")?.split(";").map(v=>v.trim()).find(v=>v.startsWith(name+"="))?.slice(name.length+1);try{return raw?decodeURIComponent(raw):null;}catch{return null;}};const db=db0.withSession?.("first-primary")??db0,url=new URL(request.url),path=url.pathname.replace(/^\/api\/gmail\/?/,"").split("/").filter(Boolean).map(decodeURIComponent),method=request.method;
      if(method!=="GET"&&(request.headers.get("origin")&&request.headers.get("origin")!==url.origin||request.headers.get("sec-fetch-site")==="cross-site"))return json({ok:false,code:"origin_rejected"},403);
      const config=await getConfig(),transport=await getTransport(),transportSource=getSource()==="google_remote"?"google_remote":"mock";
      let connection=await first(db,"SELECT * FROM gmail_connection WHERE user_id=?",[owner]);
      const attentionResponse=await handleGmailAttentionRequest({request,path,owner,user,db,connection,config,transport,now});if(attentionResponse)return attentionResponse;
      const lamProjectLink=await first(db,"SELECT project_id AS projectId FROM project_module_links WHERE user_id=? AND module_id='lam'",[owner]);
      const cursorRows=await db.prepare("SELECT label_name AS labelName,page_token AS pageToken,complete,version FROM gmail_sync_cursors WHERE user_id=?").bind(owner).all();
      const cursors=new Map((cursorRows.results??[]).map(row=>[row.labelName,row]));
      const workspaceCursorRows=await db.prepare("SELECT c.label_id AS labelId,b.label_name AS labelName,c.complete,c.version FROM gmail_project_cursors c JOIN gmail_project_bindings b ON b.user_id=c.user_id AND b.label_id=c.label_id WHERE c.user_id=? AND b.active=1").bind(owner).all();
      const workspaceCursors=workspaceCursorRows.results??[];
      const syncControl=connection?await first(db,"SELECT last_attempt_at AS lastAttemptAt,last_success_at AS lastSuccessAt,failure_code AS failureCode,backoff_until AS backoffUntil,lease_expires_at AS leaseExpiresAt FROM gmail_sync_controls WHERE user_id=? AND generation=?",[owner,connection.generation]):null;
      const lastSuccessAt=()=>syncControl?.lastSuccessAt??connection?.last_read_at??null;
      const state=()=>!connection||connection.state==="disconnected"?"not_connected":connection.failure?"error":!lastSuccessAt()?"authorized_read_pending":now()-lastSuccessAt()<300000?"connected":"cached";
      const configured=()=>{if(!config?.clientId||!config?.clientSecret||!config?.tokenKey||!config?.redirectUri)fail("gmail_not_configured");const r=new URL(config.redirectUri);if(r.origin!==url.origin||r.pathname!=="/api/gmail/callback"||r.search||r.hash||r.protocol!=="https:")fail("gmail_not_configured");};
      const status=()=>({state:state(),configured:!!(config?.clientId&&config?.clientSecret&&config?.tokenKey&&config?.redirectUri),lamProjectLinked:!!lamProjectLink,moreAvailable:[...cursors.values()].some(row=>!row.complete)||workspaceCursors.some(row=>!row.complete),historyLabels:workspaceCursors.map(({labelId,labelName,complete,version})=>({labelId,labelName,state:complete?'complete':'more_available',version})),lastReadAt:lastSuccessAt(),lastAttemptAt:syncControl?.lastAttemptAt??null,lastSuccessAt:lastSuccessAt(),nextAllowedAt:Math.max(Number(syncControl?.backoffUntil??0),lastSuccessAt()?Number(lastSuccessAt())+300000:0)||null,syncFailure:syncControl?.failureCode??null,syncInProgress:Number(syncControl?.leaseExpiresAt??0)>now(),failure:connection?.failure??null,scope:connection?.scopes===SCOPES?"gmail.readonly":connection?.scopes===GMAIL_MODIFY_SCOPE?"gmail.modify":"none",allowedLabels:ALLOWED_LABELS,source:"site_db"});
      const workspaceResponse=await handleGmailWorkspaceRequest({request,path,owner,user,db,connection,config,transport,source:transportSource,now});if(workspaceResponse)return workspaceResponse;
      if(method==="GET"&&path.join("/")==="status")return json({ok:true,...status()});
      if(method==="GET"&&path.join("/")==="connect"){
        configured();if(request.headers.get("sec-fetch-site")==="cross-site")fail("origin_rejected");
        const nonce=randomBytes(32).toString("base64url"),verifier=randomBytes(32).toString("base64url"),generation=connection?.generation??0;
        await statement(db,"INSERT INTO gmail_oauth_states(user_id,id,verifier_enc,expires_at,consumed_at,generation) VALUES(?,?,?,?,NULL,?)",[owner,digest(nonce),await sealGmail(verifier,config.tokenKey,owner),now()+600000,generation]).run();
        const auth=new URL("https://accounts.google.com/o/oauth2/v2/auth");const wanted=url.searchParams.get("access")==="modify"?GMAIL_MODIFY_SCOPE:SCOPES;auth.search=new URLSearchParams({client_id:config.clientId,redirect_uri:config.redirectUri,response_type:"code",scope:wanted,access_type:"offline",prompt:"consent",include_granted_scopes:"false",state:nonce,code_challenge:await gmailChallenge(verifier),code_challenge_method:"S256"});
        // Where to land after Google (2026-11-12): only this app's Attention or Settings screens, so turning on Delete from
        // a mail returns to that mail. Anything else falls back to Settings.
        const back=url.searchParams.get("returnTo"),returnTo=typeof back==="string"&&back.length<=300&&/^\/(?:attention|settings)?(?:[?#][-\w=&%.#]*)?$/.test(back)?back:null;
        const headers=new Headers({Location:auth.href,"Cache-Control":"no-store"});
        headers.append("Set-Cookie",`yj_gmail_state=${nonce}; HttpOnly; SameSite=Lax; Path=/api/gmail; Max-Age=600; Secure`);
        headers.append("Set-Cookie",wanted===GMAIL_MODIFY_SCOPE?"yj_gmail_access=modify; HttpOnly; SameSite=Lax; Path=/api/gmail; Max-Age=600; Secure":"yj_gmail_access=; HttpOnly; SameSite=Lax; Path=/api/gmail; Max-Age=0; Secure");
        headers.append("Set-Cookie",returnTo?`yj_gmail_return=${encodeURIComponent(returnTo)}; HttpOnly; SameSite=Lax; Path=/api/gmail; Max-Age=600; Secure`:"yj_gmail_return=; HttpOnly; SameSite=Lax; Path=/api/gmail; Max-Age=0; Secure");
        return new Response(null,{status:302,headers});
      }
      if(method==="GET"&&path.join("/")==="callback"){
        // Back to where Delete was turned on (2026-11-12): only this app's Home, Attention or Settings. A failure lands there
        // too with ?gmail_error=<code>, so the screen can say why instead of showing a JSON error page.
        const backRaw=cookieOf("yj_gmail_return")??"",back=backRaw.length<=300&&/^\/(?:attention|settings)?(?:[?#][-\w=&%.#]*)?$/.test(backRaw)?backRaw:"/settings";
        const land=(params)=>{const target=back+(back.includes("?")?"&":"?")+params;const h=new Headers({Location:target,"Cache-Control":"no-store"});
          for(const name of ["yj_gmail_state","yj_gmail_return","yj_gmail_access"])h.append("Set-Cookie",`${name}=; HttpOnly; SameSite=Lax; Path=/api/gmail; Max-Age=0; Secure`);
          return new Response(null,{status:303,headers:h});};
        let granted;
        try{
          configured();const nonce=url.searchParams.get("state"),cookie=request.headers.get("cookie")?.split(";").map(v=>v.trim()).find(v=>v.startsWith("yj_gmail_state="))?.slice("yj_gmail_state=".length);
          if(!nonce||nonce!==cookie)fail("gmail_oauth_state_invalid");
          const s=await first(db,"SELECT * FROM gmail_oauth_states WHERE user_id=? AND id=?",[owner,digest(nonce)]);
          if(!s||s.consumed_at!==null||s.expires_at<=now()||s.generation!==(connection?.generation??0))fail("gmail_oauth_state_invalid");
          const consumed=await statement(db,"UPDATE gmail_oauth_states SET consumed_at=? WHERE user_id=? AND id=? AND consumed_at IS NULL AND expires_at>?",[now(),owner,s.id,now()]).run();
          if(Number(consumed?.meta?.changes??0)!==1)fail("gmail_oauth_state_invalid");
          if(url.searchParams.has("error"))fail("gmail_oauth_denied");
          const code=url.searchParams.get("code");if(!code||code.length>4096)fail("invalid_contract");
          const token=await transport.exchange({code,verifier:await unsealGmail(s.verifier_enc,config.tokenKey,owner)});
          granted=normalizeGmailScope(token.scope);if(!granted)fail("gmail_scope_insufficient");
          // Asked for edit access (Delete) but Google returned read-only: the Gmail box on Google's screen was left unticked.
          if(cookieOf("yj_gmail_access")==="modify"&&granted!==GMAIL_MODIFY_SCOPE)fail("gmail_modify_not_granted");
          if(typeof token.access_token!=="string"||!token.access_token||typeof token.refresh_token!=="string"||!token.refresh_token)fail("gmail_auth_expired");
          const email=await transport.profile(token.access_token);
          if(!googleAccountMatches(user,email))fail("gmail_account_mismatch");
          const encrypted=await sealGmail(token.refresh_token,config.tokenKey,owner),generation=(connection?.generation??0)+1;
          await batch(db,[conditionGuard(db,"COALESCE((SELECT generation FROM gmail_connection WHERE user_id=?),0)=?",[owner,s.generation]),statement(db,"INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation,last_read_at,failure) VALUES(?,?,?,'configured',?,NULL,NULL) ON CONFLICT(user_id) DO UPDATE SET token_enc=excluded.token_enc,scopes=excluded.scopes,state='configured',generation=excluded.generation,last_read_at=NULL,failure=NULL",[owner,encrypted,granted,generation]),changedGuard(db)]);
          connection=await first(db,"SELECT * FROM gmail_connection WHERE user_id=?",[owner]);
        }catch(error){return land("gmail_error="+encodeURIComponent((error instanceof StoreError?error:storageError(error)).message));}
        return land(granted===GMAIL_MODIFY_SCOPE?"gmail=authorized&delete=on":"gmail=authorized");
      }
      if(method==="POST"&&path.join("/")==="sync"){
        await readNotionHttpBody(request).then(body=>{if(body&&Object.keys(body).length)fail("invalid_contract");});
        if(!connection||connection.state==="disconnected")fail("gmail_not_connected");
        if(!isGmailReadScope(connection.scopes))fail("gmail_scope_insufficient");
        if(!lamProjectLink)fail("project_link_required");
        const tokenKey=config?.tokenKey;if(!tokenKey)fail("gmail_not_configured");
        const refresh=await unsealGmail(connection.token_enc,tokenKey,owner);
        let token;try{token=await transport.refresh(refresh);}catch(error){if(error?.message==="gmail_auth_expired")await statement(db,"UPDATE gmail_connection SET failure='gmail_auth_expired',state='error' WHERE user_id=? AND generation=?",[owner,connection.generation]).run();throw error;}
        if(token.scope&&!normalizeGmailScope(token.scope))fail("gmail_scope_insufficient");
        if(typeof token.access_token!=="string"||!token.access_token)fail("gmail_auth_expired");
        const labels=await transport.labels(token.access_token);const selected=ALLOWED_LABELS.map(name=>labels.find(label=>label.name===name)).filter(Boolean);
        if(selected.length!==ALLOWED_LABELS.length)fail("gmail_label_missing");
        const messages=[],cursorUpdates=[];
        for(const label of selected){const cursor=cursors.get(label.name);if(cursor?.complete)continue;if(cursor?.pageToken!==null&&cursor?.pageToken!==undefined&&(typeof cursor.pageToken!=="string"||cursor.pageToken.length>2048))fail("gmail_unavailable");const page=await transport.list(token.access_token,label.id,{maxResults:5,query:"{subject:Lam subject:\"아침 다이어리\" subject:\"Daily 브리핑\"}",...(cursor?.pageToken?{pageToken:cursor.pageToken}:{})});if(!Array.isArray(page.messages??[])||(page.messages??[]).length>5)fail('gmail_read_limit');for(const stub of page.messages??[]){if(typeof stub.id==="string")messages.push(stub.id);}if(page.nextPageToken!==undefined&&(typeof page.nextPageToken!=="string"||!page.nextPageToken||page.nextPageToken.length>2048))fail("gmail_unavailable");cursorUpdates.push({label:label.name,pageToken:page.nextPageToken??null});}
        const ids=[...new Set(messages)];if(ids.length>10)fail("gmail_read_limit");
        const full=[];for(const id of ids)full.push(await transport.read(token.access_token,id));
        full.sort((a,b)=>Number(a.internalDate)-Number(b.internalDate));
        const store=createGmailImportStore(db);let imported=0,duplicates=0,skipped=0;
        for(const message of full){const writeGuards=()=>[conditionGuard(db,"EXISTS(SELECT 1 FROM gmail_connection WHERE user_id=? AND generation=? AND state IN ('configured','connected'))",[owner,connection.generation]),conditionGuard(db,"NOT EXISTS(SELECT 1 FROM project_module_links l JOIN life_projects p ON p.user_id=l.user_id AND p.id=l.project_id WHERE l.user_id=? AND l.module_id='lam' AND (p.archived_at IS NOT NULL OR p.deleted_at IS NOT NULL))",[owner])];const attachmentLessons=await diaryAttachmentCandidates({message,transport,token:token.access_token});const result=attachmentLessons.length?await store.importDiarySections({userId:owner,message,now:now(),candidatesOverride:attachmentLessons,writeGuards}):await store.importMessage({userId:owner,message,now:now(),writeGuards});if(result.imported)imported++;else if(result.duplicate)duplicates++;else skipped++;}
        const updatedLabels=new Set(cursorUpdates.map(row=>row.label));const truncated=cursorUpdates.some(row=>row.pageToken!==null)||[...cursors.entries()].some(([label,row])=>!row.complete&&!updatedLabels.has(label));
        const cursorStatements=cursorUpdates.map(({label,pageToken})=>pageToken
          ?statement(db,"INSERT INTO gmail_sync_cursors(user_id,label_name,page_token,complete,version,updated_at) VALUES(?,?,?,0,1,?) ON CONFLICT(user_id,label_name) DO UPDATE SET page_token=excluded.page_token,complete=0,version=gmail_sync_cursors.version+1,updated_at=excluded.updated_at",[owner,label,pageToken,now()])
          :statement(db,"INSERT INTO gmail_sync_cursors(user_id,label_name,page_token,complete,version,updated_at) VALUES(?,?,NULL,1,1,?) ON CONFLICT(user_id,label_name) DO UPDATE SET page_token=NULL,complete=1,version=gmail_sync_cursors.version+1,updated_at=excluded.updated_at",[owner,label,now()]));
        await batch(db,[conditionGuard(db,"EXISTS(SELECT 1 FROM gmail_connection WHERE user_id=? AND generation=? AND state IN ('configured','connected'))",[owner,connection.generation]),statement(db,"UPDATE gmail_connection SET state='connected',last_read_at=?,failure=NULL WHERE user_id=? AND generation=?",[now(),owner,connection.generation]),...cursorStatements,changedGuard(db),...(truncated?[]:[statement(db,"DELETE FROM gmail_sync_cursors WHERE user_id=?",[owner])])]);
        cursors.clear();
        const refreshedCursors=await db.prepare("SELECT label_name AS labelName,page_token AS pageToken,complete,version FROM gmail_sync_cursors WHERE user_id=?").bind(owner).all();for(const row of refreshedCursors.results??[])cursors.set(row.labelName,row);
        connection=await first(db,"SELECT * FROM gmail_connection WHERE user_id=?",[owner]);
        return json({ok:true,state:state(),imported,duplicates,skipped,truncated,moreAvailable:truncated,labels:selected.map(x=>x.name),source:transportSource,messageBodiesReturned:false});
      }
      if(method==="GET"&&path.join("/")==="lessons"){
        if(!connection||connection.state==="disconnected")return json({ok:true,state:"not_connected",lessons:[]});
        const lessons=await createGmailImportStore(db).list(owner);return json({ok:true,state:state(),lessons,coverage:learningCoverage(lessons),source:"site_db"});
      }
      if(method==="POST"&&path.join("/")==="disconnect"){
        let body={};try{body=await request.json();}catch{}
        if(body?.confirm!==true||Object.keys(body).some(k=>k!=="confirm"))fail("confirmation_required");
        if(connection)await statement(db,"UPDATE gmail_connection SET state='disconnected',generation=generation+1,failure=NULL WHERE user_id=? AND generation=?",[owner,connection.generation]).run();
        return json({ok:true,state:"not_connected",recordsPreserved:true,tokenRetainedForRecovery:true});
      }
      return json({ok:false,code:"not_found"},404);
    } catch(error) {
      const code=(error instanceof StoreError?error:storageError(error)).message;
      const statuses={unauthenticated:401,gmail_auth_expired:401,gmail_oauth_denied:403,gmail_scope_insufficient:403,gmail_permission_error:403,gmail_account_mismatch:403,origin_rejected:403,not_found:404,gmail_source_missing:404,project_not_found:404,invalid_contract:400,invalid_request:400,confirmation_required:422,unsupported_attachment:422,gmail_attachment_too_large:413,gmail_not_configured:503,gmail_token_unreadable:503,storage_unavailable:503,gmail_unavailable:503,gmail_timeout:503,gmail_network_error:503,gmail_redirect_rejected:502,gmail_invalid_response:502,gmail_label_missing:404,gmail_not_connected:409,gmail_label_not_selected:409,gmail_refresh_label_limit:409,project_link_required:409,gmail_oauth_state_invalid:400,gmail_rate_limited:429,gmail_read_limit:429,gmail_request_rejected:502,version_conflict:409};
      return json({ok:false,code},statuses[code]??503);
    }
  };
}
