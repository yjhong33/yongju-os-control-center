import { fail } from "../notion/persistence-core.mjs";
import { safeGmailApiError } from "./content.mjs";

export const GMAIL_READ_SCOPE="https://www.googleapis.com/auth/gmail.readonly";
/** Opt-in (2026-11-12, user request): lets Attention move a mail to Gmail's Trash. It includes read access, so every
 * read path accepts either scope; nothing else writes to Gmail. The owner grants it from Settings. */
export const GMAIL_MODIFY_SCOPE="https://www.googleapis.com/auth/gmail.modify";
export const isGmailReadScope=scope=>scope===GMAIL_READ_SCOPE||scope===GMAIL_MODIFY_SCOPE;
/** A token's `scope` may list several scopes (e.g. readonly and modify together). Returns the stored grant, or null when
 * anything outside the two Gmail scopes is present or nothing usable was granted. */
export const normalizeGmailScope=value=>{if(typeof value!=="string")return null;const parts=new Set(value.split(/\s+/).filter(Boolean));if(!parts.size||[...parts].some(p=>p!==GMAIL_READ_SCOPE&&p!==GMAIL_MODIFY_SCOPE))return null;return parts.has(GMAIL_MODIFY_SCOPE)?GMAIL_MODIFY_SCOPE:GMAIL_READ_SCOPE;};
export const ALLOWED_LABELS=Object.freeze(["Study","Daily"]);

export function createGmailTransport({clientId,clientSecret,redirectUri,fetchImpl=fetch}) {
  if(typeof window!=="undefined") fail("server_only");
  const request=async(url,options={})=>{
    let response;try{response=await fetchImpl(url,{...options,redirect:"manual",signal:AbortSignal.timeout(15000)});}catch(error){fail(error?.name==="TimeoutError"||error?.name==="AbortError"?"gmail_timeout":"gmail_network_error");}
    if(response.status>=300&&response.status<400)fail("gmail_redirect_rejected");
    if(!response.ok){let data={};try{data=await response.json();}catch{}fail(safeGmailApiError(response.status,data.error));}
    try{return await response.json();}catch{fail("gmail_invalid_response");}
  };
  const tokenRequest=params=>request("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,...params})});
  const api=(path,query={})=>{const u=new URL(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`);for(const [key,value] of Object.entries(query))for(const part of Array.isArray(value)?value:[value])u.searchParams.append(key,String(part));return u;};
  const auth=token=>({Authorization:`Bearer ${token}`});
  return {
    kind:"google_gmail",
    exchange:({code,verifier})=>tokenRequest({code,code_verifier:verifier,redirect_uri:redirectUri,grant_type:"authorization_code"}),
    refresh:token=>tokenRequest({refresh_token:token,grant_type:"refresh_token"}),
    async profileDetails(token){const result=await request(api("profile"),{headers:auth(token)});if(typeof result.emailAddress!=="string"||typeof result.historyId!=="string")fail("gmail_unavailable");return {emailAddress:result.emailAddress,historyId:result.historyId};},
    async profile(token){const result=await request(api("profile"),{headers:auth(token)});if(typeof result.emailAddress!=="string")fail("gmail_unavailable");return result.emailAddress;},
    async labels(token){const result=await request(api("labels"),{headers:auth(token)});return Array.isArray(result.labels)?result.labels.filter(l=>ALLOWED_LABELS.includes(l.name)).map(l=>({id:l.id,name:l.name})):[];},
    async userLabels(token){const result=await request(api("labels"),{headers:auth(token)});return Array.isArray(result.labels)?result.labels.filter(l=>l.type==="user"&&typeof l.id==="string"&&typeof l.name==="string").map(l=>({id:l.id,name:l.name,messagesTotal:Number.isSafeInteger(l.messagesTotal)?l.messagesTotal:0})):[];},
    async list(token,labelId,{pageToken,maxResults=100,query="subject:Lam"}={}){if(typeof labelId!=="string"||!labelId||labelId.length>200)fail("gmail_label_missing");if(!["subject:Lam","{subject:Lam subject:\"아침 다이어리\" subject:\"Daily 브리핑\"}"].includes(query)||pageToken!==undefined&&(typeof pageToken!=="string"||!pageToken||pageToken.length>2048))fail("invalid_contract");return request(api("messages",{labelIds:labelId,q:query,maxResults:String(Math.min(100,Math.max(1,maxResults))),...(pageToken?{pageToken}:{}),includeSpamTrash:"false"}),{headers:auth(token)});},
    async listUserLabel(token,labelId,{pageToken,maxResults=20,query}={}){if(typeof labelId!=="string"||!/^Label_[0-9]+$/.test(labelId)||pageToken!==undefined&&(typeof pageToken!=="string"||!pageToken||pageToken.length>4096)||query!==undefined&&(typeof query!=="string"||query.length>120))fail("gmail_label_missing");return request(api("messages",{labelIds:labelId,maxResults:String(Math.min(20,Math.max(1,maxResults))),...(pageToken?{pageToken}:{}),...(query?{q:query}:{}),includeSpamTrash:"false"}),{headers:auth(token)});},
    async listInbox(token,{pageToken,maxResults=20}={}){if(pageToken!==undefined&&(typeof pageToken!=="string"||!pageToken||pageToken.length>4096))fail("invalid_contract");return request(api("messages",{q:"-in:spam -in:trash -in:sent -in:drafts",maxResults:String(Math.min(50,Math.max(1,maxResults))),includeSpamTrash:"false",...(pageToken?{pageToken}:{})}),{headers:auth(token)});},
    async listHistory(token,startHistoryId,{pageToken,maxResults=100}={}){if(typeof startHistoryId!=="string"||!/^\d{1,30}$/.test(startHistoryId)||pageToken!==undefined&&(typeof pageToken!=="string"||!pageToken||pageToken.length>4096))fail("invalid_contract");try{return await request(api("history",{startHistoryId,maxResults:String(Math.min(100,Math.max(1,maxResults))),historyTypes:["messageAdded","messageDeleted","labelAdded"],...(pageToken?{pageToken}:{})}),{headers:auth(token)});}catch(error){if(error?.message==="gmail_source_missing")fail("gmail_history_expired");throw error;}},
    metadata:(token,messageId)=>{if(typeof messageId!=="string"||!/^[-_A-Za-z0-9]{8,200}$/.test(messageId))fail("invalid_contract");return request(api(`messages/${encodeURIComponent(messageId)}`,{format:"metadata",metadataHeaders:["From","Subject","Date","List-Id","List-Unsubscribe","Precedence"]}),{headers:auth(token)});},
    untrash:async(token,messageId)=>{if(typeof messageId!=="string"||!/^[-_A-Za-z0-9]{8,200}$/.test(messageId))fail("invalid_contract");return request(api(`messages/${encodeURIComponent(messageId)}/untrash`),{method:"POST",headers:auth(token)});},
    trash:async(token,messageId)=>{if(typeof messageId!=="string"||!/^[-_A-Za-z0-9]{8,200}$/.test(messageId))fail("invalid_contract");return request(api(`messages/${encodeURIComponent(messageId)}/trash`),{method:"POST",headers:auth(token)});},
    read:(token,messageId)=>{if(typeof messageId!=="string"||!/^[-_A-Za-z0-9]{8,200}$/.test(messageId))fail("gmail_unavailable");return request(api(`messages/${encodeURIComponent(messageId)}`,{format:"full"}),{headers:auth(token)});},
    async attachment(token,messageId,attachmentId){if(typeof messageId!=="string"||!/^[-_A-Za-z0-9]{8,200}$/.test(messageId)||typeof attachmentId!=="string"||attachmentId.length>200)fail("invalid_contract");return request(api(`messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}`),{headers:auth(token)});},
  };
}

export function runtimeGmail(env){return createGmailTransport({clientId:env.GMAIL_CLIENT_ID,clientSecret:env.GMAIL_CLIENT_SECRET,redirectUri:env.GMAIL_REDIRECT_URI});}
