import * as oauth from 'oauth4webapi';
import {EncryptJWT,jwtDecrypt,base64url} from 'jose';
// Google-only endpoints: no user-controlled issuer, discovery, token or JWKS URL.
const server=Object.freeze({issuer:'https://accounts.google.com',authorization_endpoint:'https://accounts.google.com/o/oauth2/v2/auth',token_endpoint:'https://oauth2.googleapis.com/token',jwks_uri:'https://www.googleapis.com/oauth2/v3/certs',id_token_signing_alg_values_supported:['RS256']});
export const SESSION_COOKIE='__Host-yj_oidc_session',FLOW_COOKIE='__Host-yj_oidc_flow',INVITE_COOKIE='__Host-yj_invite';
export const SESSION_IDLE_TTL=1800, SESSION_ABSOLUTE_TTL=43200;
const FLOW_TTL=600,INVITE_TTL=1800,keyCache=new Map();
class Denied extends Error {constructor(){super('authentication_failed');}}
const deny=()=>{throw new Denied();};
export function oidcConfig(env){
 let u;try{u=new URL(env.PUBLIC_ORIGIN);}catch{deny();}
 if(u.username||u.password||u.search||u.hash||u.pathname!=='/'||!(u.protocol==='https:'||u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname)))deny();
 if(!/^[a-zA-Z0-9._-]+\.apps\.googleusercontent\.com$/.test(env.GOOGLE_OIDC_CLIENT_ID??'')||typeof env.GOOGLE_OIDC_CLIENT_SECRET!=='string'||env.GOOGLE_OIDC_CLIENT_SECRET.length<16||!/^[-_a-zA-Z0-9]{43}$/.test(env.OIDC_SESSION_KEY??'')||!/^[-_.a-zA-Z0-9]+@gmail\.com$/i.test(env.OIDC_OWNER_EMAIL??''))deny();
 const key=base64url.decode(env.OIDC_SESSION_KEY);if(key.length!==32||base64url.encode(key)!==env.OIDC_SESSION_KEY)deny();
 const ownerEmail=env.OIDC_OWNER_EMAIL.toLowerCase(),extra=parseAllowedEmails(env.OIDC_ALLOWED_EMAILS);
 // Friends' build only: an invite code lets people join themselves through /join?code=… (unset = no self sign-up).
 const inviteCode=env.OIDC_INVITE_CODE===undefined||env.OIDC_INVITE_CODE===''?null:/^[A-Za-z0-9_-]{16,64}$/.test(env.OIDC_INVITE_CODE)?env.OIDC_INVITE_CODE:deny();
 return {origin:u.origin,redirectUri:u.origin+'/auth/google/callback',clientId:env.GOOGLE_OIDC_CLIENT_ID,clientSecret:env.GOOGLE_OIDC_CLIENT_SECRET,key:env.OIDC_SESSION_KEY,ownerEmail,ownerSub:env.OIDC_OWNER_SUB??null,allowedEmails:new Set([ownerEmail,...extra]),inviteCode,sharedAccess:extra.length>0||Boolean(inviteCode)};
}
/** Friends' build only: extra Gmail accounts allowed besides the owner. Any malformed entry fails closed. */
export function parseAllowedEmails(value){
 if(value===undefined||value===null||String(value).trim()==='')return [];
 const list=String(value).split(/[\s,]+/).filter(Boolean).map(x=>x.toLowerCase());
 if(list.length>100||list.some(x=>!/^[-_.a-z0-9]+@gmail\.com$/.test(x)))deny();
 return [...new Set(list)];
}
/** Accounts that joined through the invite link (friends' build). Created on first join; revoked_at blocks the account. */
const MEMBERS_DDL='CREATE TABLE IF NOT EXISTS friends_members (sub TEXT PRIMARY KEY NOT NULL, email TEXT NOT NULL, joined_at INTEGER NOT NULL, revoked_at INTEGER)';
async function memberRow(db,sub){if(!db)return null;try{return await db.prepare('SELECT revoked_at FROM friends_members WHERE sub=?').bind(sub).first();}catch{return null;}}
async function memberActive(db,sub){const row=await memberRow(db,sub);return Boolean(row)&&row.revoked_at===null;}
async function addMember(db,sub,email){if(!db)deny();await db.prepare(MEMBERS_DDL).run();await db.prepare('INSERT INTO friends_members(sub,email,joined_at,revoked_at) VALUES(?,?,?,NULL) ON CONFLICT(sub) DO UPDATE SET email=excluded.email').bind(sub,email,Date.now()).run();}
function sameText(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;}
/** Owner keeps the optional subject pin; invited accounts are matched by verified Gmail address. */
function accountAllowed(c,email,sub){
 if(typeof email!=='string'||!c.allowedEmails.has(email.toLowerCase()))return false;
 return !(email.toLowerCase()===c.ownerEmail&&c.ownerSub&&sub!==c.ownerSub);
}
export function safeReturnTo(value='/'){
 if(typeof value!=='string'||value.length>1024)return '/';
 try{const u=new URL(value,'https://return.invalid');return value.startsWith('/')&&!value.startsWith('//')&&u.origin==='https://return.invalid'&&!u.pathname.startsWith('/auth/')?u.pathname+u.search+u.hash:'/';}catch{return '/';}
}
async function cookieKey(c,kind){
 const cacheKey=c.key+':'+kind;if(keyCache.has(cacheKey))return keyCache.get(cacheKey);
 const master=await crypto.subtle.importKey('raw',base64url.decode(c.key),'HKDF',false,['deriveBits']);
 const key=new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:new TextEncoder().encode('YONGJU OIDC v1'),info:new TextEncoder().encode(kind)},master,256));
 if(keyCache.size>=4)keyCache.clear();keyCache.set(cacheKey,key);return key;
}
async function seal(data,c,kind,ttl){const now=Math.floor(Date.now()/1000);return new EncryptJWT(data).setProtectedHeader({alg:'dir',enc:'A256GCM',typ:'JWT'}).setIssuer(c.origin).setAudience(c.clientId+':'+kind).setIssuedAt(now).setExpirationTime(now+ttl).encrypt(await cookieKey(c,kind));}
async function unseal(value,c,kind,ttl){
 if(!value||value.length>4096)deny();
 const now=Math.floor(Date.now()/1000);
 const {payload}=await jwtDecrypt(value,await cookieKey(c,kind),{issuer:c.origin,audience:c.clientId+':'+kind,keyManagementAlgorithms:['dir'],contentEncryptionAlgorithms:['A256GCM'],clockTolerance:0,currentDate:new Date(now*1000),requiredClaims:['iat','exp']});
 if(!Number.isInteger(payload.iat)||!Number.isInteger(payload.exp)||payload.iat>now||payload.exp-payload.iat>ttl||payload.exp<=now)deny();return payload;
}
function cookie(name,value,ttl){return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${ttl}`;}
function readCookie(headers,name){const parts=(headers.get('cookie')??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));if(parts.length!==1)return null;return parts[0].slice(name.length+1);}
async function readSession(headers,env){
 try{const c=oidcConfig(env),p=await unseal(readCookie(headers,SESSION_COOKIE),c,'session',SESSION_IDLE_TTL);
 if(p.provider!==server.issuer||typeof p.sub!=='string'||!p.sub||p.sub.length>255||typeof p.email!=='string'||p.email!==p.email.toLowerCase())deny();
 if(!accountAllowed(c,p.email,p.sub)&&!(c.inviteCode&&p.member===1&&await memberActive(env.DB,p.sub)))deny();
 const authAt=Object.hasOwn(p,'auth_at')?p.auth_at:p.iat;
 if(!Number.isInteger(authAt)||authAt<0||authAt>p.iat)deny();
 return {claims:{...p,auth_at:authAt},user:{userId:'google:'+p.sub,email:String(p.email),displayName:String(p.email),fullName:null}};
 }catch{return null;}
}
export async function sessionUser(headers,env){return (await readSession(headers,env))?.user??null;}
const INSTALL_ASSETS=new Set(['/manifest.webmanifest','/app-icon-192.png','/app-icon-512.png','/app-icon-maskable-192.png','/app-icon-maskable-512.png','/favicon.svg']);
const baseHeaders={'cache-control':'private, no-store','referrer-policy':'strict-origin','x-content-type-options':'nosniff'};
function page(title,body,status=200){return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0d1112"><title>YH manager · ${title}</title><style>html{color-scheme:dark;background:#0d1112;color:#e9eeed;font-family:system-ui}body{margin:0;min-height:100dvh;display:grid;place-items:center}main{max-width:30rem;margin:2rem;padding:2rem;text-align:center}.mark{display:grid;place-items:center;margin:0 auto 1.5rem;width:72px;height:72px;border-radius:20px;background:#3cc6b2;color:#092622;font-size:34px;font-weight:800}h1{font-size:1.35rem}p{color:#a3afac;line-height:1.6}a{color:#72ddca;display:inline-block;padding:12px}small{color:#899491}</style><body><main><div class="mark" aria-hidden="true">YH</div><p>YH manager</p><h1>${title}</h1>${body}<small>Private workspace</small></main></body></html>`,{status,headers:{...baseHeaders,'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://accounts.google.com; frame-ancestors 'none'; base-uri 'none'"}});}

function error(status,code){return Response.json({ok:false,code},{status,headers:baseHeaders});}
function redirect(url,cookies=[]){const headers=new Headers({...baseHeaders,location:url});for(const value of cookies)headers.append('set-cookie',value);return new Response(null,{status:303,headers});}
/** @param {{fetchImpl?: typeof fetch, appFetch: Function}} options */
export function createGoogleGateway({fetchImpl=globalThis.fetch,appFetch}){
 const jwksCache={};
 const clientOptions={ [oauth.customFetch]:async(url,options)=>{
  if(![server.token_endpoint,server.jwks_uri].includes(String(url)))deny();
  return fetchImpl(url,{...options,redirect:'manual',signal:AbortSignal.timeout(5000)});
 },[oauth.jwksCache]:jwksCache};
 return async function(request,env,ctx){
  let c;try{c=oidcConfig(env);}catch{return error(503,'authentication_not_configured');}
  const url=new URL(request.url);if(url.origin!==c.origin)return error(403,'origin_denied');
  if(!['read_only','synthetic_write','manual_notion_write'].includes(env.TRIAL_EXTERNAL_MODE)&&['NOTION_API_TOKEN','NOTION_DATA_SOURCE_ID','GOOGLE_CALENDAR_CLIENT_ID','GOOGLE_CALENDAR_CLIENT_SECRET','CALENDAR_TOKEN_KEY'].some(k=>env[k]))return error(503,'external_connections_forbidden_in_trial');
  if(!['GET','HEAD','OPTIONS'].includes(request.method)&&request.headers.get('origin')!==c.origin)return error(403,'origin_denied');
  // Public install metadata only: bypass neither the app renderer nor its private API boundary.
  // Build a fresh request so cookies and asserted user identity never reach the asset binding.
  if (['GET','HEAD'].includes(request.method) && INSTALL_ASSETS.has(url.pathname)) {
   if(!env.ASSETS?.fetch)return error(503,'install_assets_unavailable');
   const asset=await env.ASSETS.fetch(new Request(new URL(url.pathname,c.origin),{method:request.method}));
   const headers=new Headers(asset.headers);headers.delete('set-cookie');
   headers.set('cache-control',url.pathname === '/manifest.webmanifest' ? 'public, no-cache' : 'public, max-age=3600');headers.set('x-content-type-options','nosniff');
   headers.set('referrer-policy','strict-origin');
   return new Response(request.method==='HEAD'?null:asset.body,{status:asset.status,statusText:asset.statusText,headers});
  }
  const session=await readSession(request.headers,env),user=session?.user??null;
  const renew=async response=>{
   const now=Math.floor(Date.now()/1000),p=session?.claims;
   if(!p||(!url.pathname.startsWith('/api/')&&(url.pathname.startsWith('/_next/')||/\.[a-z0-9]+$/i.test(url.pathname)))||now-p.auth_at>SESSION_ABSOLUTE_TTL||p.exp-now>SESSION_IDLE_TTL/2)return response;
   const value=await seal({sub:p.sub,email:p.email,provider:p.provider,auth_at:p.auth_at,...(p.member===1?{member:1}:{})},c,'session',SESSION_IDLE_TTL);
   const result=new Response(response.body,response),existing=result.headers.getSetCookie();
   result.headers.delete('set-cookie');
   for(const item of existing)if(!item.startsWith(SESSION_COOKIE+'='))result.headers.append('set-cookie',item);
   result.headers.append('set-cookie',cookie(SESSION_COOKIE,value,SESSION_IDLE_TTL));
   return result;
  };
  // Invite link (friends' build): /join?code=… lets a new person sign up once with Google, then lands on /onboarding.
  if(url.pathname==='/join'){
   if(request.method!=='GET')return error(405,'method_not_allowed');
   if(!c.inviteCode||!sameText(url.searchParams.get('code')??'',c.inviteCode))return page('This invite link isn’t valid','<p>Ask the person who invited you for a new link.</p>',403);
   if(user)return renew(redirect('/onboarding'));
   return redirect('/auth/login?returnTo=%2Fonboarding',[cookie(INVITE_COOKIE,await seal({invite:1},c,'invite',INVITE_TTL),INVITE_TTL)]);
  }
  if(url.pathname==='/auth/login'){
   if(request.method==='GET'&&user)return renew(redirect(safeReturnTo(url.searchParams.get('returnTo')??'/')));
   if(!['GET','POST'].includes(request.method))return error(405,'method_not_allowed');
   if((request.headers.get('content-length')&&Number(request.headers.get('content-length'))>4096))return error(400,'invalid_request');
   let body='';try{const reader=request.body?.getReader();if(reader){let size=0;const decoder=new TextDecoder();try{while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>4096){await reader.cancel();deny();}body+=decoder.decode(part.value,{stream:true});}body+=decoder.decode();}finally{reader.releaseLock();}}}catch{return error(400,'invalid_request');}
   const values=new URLSearchParams(body),back=safeReturnTo((request.method==='GET'?url.searchParams:values).get('returnTo')??'/');
   const state=oauth.generateRandomState(),nonce=oauth.generateRandomNonce(),verifier=oauth.generateRandomCodeVerifier(),challenge=await oauth.calculatePKCECodeChallenge(verifier);
   const flow=await seal({state,nonce,verifier,back},c,'flow',FLOW_TTL),authorize=new URL(server.authorization_endpoint);
   authorize.search=new URLSearchParams({client_id:c.clientId,redirect_uri:c.redirectUri,response_type:'code',scope:'openid email',state,nonce,code_challenge:challenge,code_challenge_method:'S256',access_type:'online',...(c.sharedAccess?{prompt:'select_account'}:{login_hint:c.ownerEmail})}).toString();
   return redirect(authorize.href,[cookie(FLOW_COOKIE,flow,FLOW_TTL)]);
  }
  if(url.pathname==='/auth/complete'){
   if(request.method!=='GET')return error(405,'method_not_allowed');
   const back=safeReturnTo(url.searchParams.get('returnTo')??'/');
   if(user)return renew(redirect(back));
   return page('Could not save your sign-in session',`<p>Check that your browser allows cookies, then try signing in again.</p><a href="/auth/login?returnTo=${encodeURIComponent(back)}">Sign in again</a>`,403);
  }
  if(url.pathname==='/auth/google/callback'){
   if(request.method!=='GET')return error(405,'method_not_allowed');
   let back='/';
   try{
    if(url.search.length>8192)deny();
    const flow=await unseal(readCookie(request.headers,FLOW_COOKIE),c,'flow',FLOW_TTL);
    back=safeReturnTo(flow.back);
    if(typeof flow.state!=='string'||typeof flow.nonce!=='string'||typeof flow.verifier!=='string'||typeof flow.back!=='string')deny();
    const client={client_id:c.clientId,id_token_signed_response_alg:'RS256',[oauth.clockTolerance]:0},params=oauth.validateAuthResponse(server,client,url,flow.state);
    const response=await oauth.authorizationCodeGrantRequest(server,client,oauth.ClientSecretPost(c.clientSecret),params,c.redirectUri,flow.verifier,clientOptions);
    const result=await oauth.processAuthorizationCodeResponse(server,client,response,{expectedNonce:flow.nonce,requireIdToken:true});
    await oauth.validateApplicationLevelSignature(server,response,clientOptions);
    const p=oauth.getValidatedIdTokenClaims(result);
    if(!p||!Number.isSafeInteger(p.iat)||!Number.isSafeInteger(p.exp)||p.iat>Math.floor(Date.now()/1000)||p.exp<=Math.floor(Date.now()/1000)||p.email_verified!==true||typeof p.email!=='string'||typeof p.sub!=='string'||!p.sub||p.sub.length>255)deny();
    let member=0;
    if(!accountAllowed(c,p.email,p.sub)){
     if(!c.inviteCode)deny();
     const row=await memberRow(env.DB,p.sub);
     if(row&&row.revoked_at!==null)deny();
     if(!row){await unseal(readCookie(request.headers,INVITE_COOKIE),c,'invite',INVITE_TTL);await addMember(env.DB,p.sub,p.email.toLowerCase());}
     member=1;
    }
    if(result.scope&&result.scope.split(' ').some(s=>!['openid','email','https://www.googleapis.com/auth/userinfo.email'].includes(s)))deny();
    const session=await seal({sub:p.sub,email:p.email.toLowerCase(),provider:server.issuer,auth_at:Math.floor(Date.now()/1000),...(member?{member:1}:{})},c,'session',SESSION_IDLE_TTL);
    // No Google ID/access/refresh token is persisted, logged or returned to browser.
    return redirect('/auth/complete?returnTo='+encodeURIComponent(back),[cookie(FLOW_COOKIE,'',0),cookie(INVITE_COOKIE,'',0),cookie(SESSION_COOKIE,session,SESSION_IDLE_TTL)]);
   }catch{const r=page('Could not verify your sign-in',`<p>Your account or sign-in request could not be verified. Try signing in again.</p><a href="/auth/login?returnTo=${encodeURIComponent(back)}">Sign in again</a>`,403);r.headers.append('set-cookie',cookie(FLOW_COOKIE,'',0));return r;}
  }
  if(url.pathname==='/auth/logged-out'&&request.method==='GET')return page('Signed out','<p>The site session in this browser has ended.</p><a href="/auth/login">Sign in again</a>');
  if(!user){
   if(url.pathname.startsWith('/api/'))return error(401,'unauthenticated');
   if(url.pathname.startsWith('/_next/')||/\.[a-z0-9]+$/i.test(url.pathname))return error(403,'unauthenticated');
   return redirect(c.origin+'/auth/login?returnTo='+encodeURIComponent(safeReturnTo(url.pathname+url.search)));
  }
  if(url.pathname==='/auth/logout'){
   if(request.method!=='POST')return error(405,'method_not_allowed');
   return redirect(c.origin+'/auth/logged-out',[cookie(SESSION_COOKIE,'',0),cookie(FLOW_COOKIE,'',0)]);
  }
  const headers=new Headers(request.headers);for(const name of [...headers.keys()])if(/^(oai-authenticated-user-|cf-access-|x-yongju-)/i.test(name))headers.delete(name);
  const response=await appFetch(new Request(request,{headers}),env,ctx,user),result=new Response(response.body,response);for(const [k,v]of Object.entries(baseHeaders))result.headers.set(k,v);return renew(result);
 };
}
