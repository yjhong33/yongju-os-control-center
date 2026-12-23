import {IS_FRIENDS} from '../app-edition.mjs';
import {publicGuest} from '../guest/public.mjs';
import { landingPage } from './landing.mjs';
import * as oauth from 'oauth4webapi';
import {EncryptJWT,jwtDecrypt,base64url} from 'jose';
import {publicPage} from './public-pages.mjs';
// Google-only endpoints: no user-controlled issuer, discovery, token or JWKS URL.
const server=Object.freeze({issuer:'https://accounts.google.com',authorization_endpoint:'https://accounts.google.com/o/oauth2/v2/auth',token_endpoint:'https://oauth2.googleapis.com/token',jwks_uri:'https://www.googleapis.com/oauth2/v3/certs',id_token_signing_alg_values_supported:['RS256']});
// Kakao sign-in (friends' build, 2026-11-28, owner: "Google or Kakao, either one"). Fixed endpoints only; the access token
// is used once to read the account id and never stored.
const kakaoServer=Object.freeze({authorize:'https://kauth.kakao.com/oauth/authorize',token:'https://kauth.kakao.com/oauth/token',me:'https://kapi.kakao.com/v2/user/me'});
export const KAKAO_SUB=/^kakao:[1-9][0-9]{0,19}$/;
export const SESSION_COOKIE='__Host-yj_oidc_session',FLOW_COOKIE='__Host-yj_oidc_flow',INVITE_COOKIE='__Host-yj_invite';
export const SESSION_IDLE_TTL=1800, SESSION_ABSOLUTE_TTL=43200;
const FLOW_TTL=600,INVITE_TTL=21600,keyCache=new Map();
// iPhone app sign-in (2026-12-23, owner: "build the app sign-in yourself"). Google refuses OAuth inside the app's web view,
// so the app runs the same Google flow in the system browser sheet (ASWebAuthenticationSession) and receives a short
// sealed code on its own scheme. The code is bound to a verifier only the app holds (S256, as PKCE) and lives 60 s; the
// app trades it for the ordinary session cookie at /auth/native/exchange. No new token type, table or session format.
export const NATIVE_CALLBACK='thirtydays://auth',NATIVE_CODE_TTL=60;
const NATIVE_CHALLENGE=/^[A-Za-z0-9_-]{43}$/,NATIVE_VERIFIER=/^[A-Za-z0-9_-]{43,128}$/;
class Denied extends Error {constructor(){super('authentication_failed');}}
class NotInvited extends Error {constructor(){super('not_invited');}}
const deny=()=>{throw new Denied();};
export function oidcConfig(env){
 let u;try{u=new URL(env.PUBLIC_ORIGIN);}catch{deny();}
 if(u.username||u.password||u.search||u.hash||u.pathname!=='/'||!(u.protocol==='https:'||u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname)))deny();
 if(!/^[a-zA-Z0-9._-]+\.apps\.googleusercontent\.com$/.test(env.GOOGLE_OIDC_CLIENT_ID??'')||typeof env.GOOGLE_OIDC_CLIENT_SECRET!=='string'||env.GOOGLE_OIDC_CLIENT_SECRET.length<16||!/^[-_a-zA-Z0-9]{43}$/.test(env.OIDC_SESSION_KEY??'')||!/^[-_.a-zA-Z0-9]+@gmail\.com$/i.test(env.OIDC_OWNER_EMAIL??''))deny();
 const key=base64url.decode(env.OIDC_SESSION_KEY);if(key.length!==32||base64url.encode(key)!==env.OIDC_SESSION_KEY)deny();
 const ownerEmail=env.OIDC_OWNER_EMAIL.toLowerCase(),extra=parseAllowedEmails(env.OIDC_ALLOWED_EMAILS);
 // Friends' build only: an invite code lets people join themselves through /join?code=… (unset = no self sign-up).
 const inviteCode=env.OIDC_INVITE_CODE===undefined||env.OIDC_INVITE_CODE===''?null:/^[A-Za-z0-9_-]{16,64}$/.test(env.OIDC_INVITE_CODE)?env.OIDC_INVITE_CODE:deny();
 // Friends' build only (2026-11-26, owner: "anyone with the link should be able to sign up"): OIDC_OPEN_SIGNUP=on lets any
 // verified Google account become a member on first sign-in, without an invite. Revoked members stay revoked.
 const openSignup=env.OIDC_OPEN_SIGNUP==='on';
 const idleTtl=ttlVar(env.OIDC_SESSION_IDLE_TTL,SESSION_IDLE_TTL,SESSION_IDLE_TTL,30*86400),absoluteTtl=ttlVar(env.OIDC_SESSION_ABSOLUTE_TTL,SESSION_ABSOLUTE_TTL,Math.max(idleTtl,SESSION_ABSOLUTE_TTL),90*86400);
 // Kakao (friends' build only: needs open sign-up or an invite code). Malformed or missing keys switch Kakao off and leave
 // Google sign-in working, instead of closing the whole app.
 const kakao=(inviteCode||openSignup)&&/^[A-Za-z0-9]{20,64}$/.test(env.KAKAO_CLIENT_ID??'')&&/^[A-Za-z0-9_-]{16,128}$/.test(env.KAKAO_CLIENT_SECRET??'')?{clientId:env.KAKAO_CLIENT_ID,clientSecret:env.KAKAO_CLIENT_SECRET,redirectUri:u.origin+'/auth/kakao/callback'}:null;
 return {kakao,idleTtl,absoluteTtl,origin:u.origin,redirectUri:u.origin+'/auth/google/callback',clientId:env.GOOGLE_OIDC_CLIENT_ID,clientSecret:env.GOOGLE_OIDC_CLIENT_SECRET,key:env.OIDC_SESSION_KEY,ownerEmail,ownerSub:env.OIDC_OWNER_SUB??null,allowedEmails:new Set([ownerEmail,...extra]),inviteCode,openSignup,sharedAccess:extra.length>0||Boolean(inviteCode)||openSignup};
}
/** Session lifetime override in seconds (friends' build). Unset = the owner defaults; out of range = fail closed. */
function ttlVar(value,fallback,min,max){if(value===undefined||value===null||value==='')return fallback;const n=Number(value);if(!Number.isInteger(n)||n<min||n>max)deny();return n;}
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
 try{const c=oidcConfig(env),p=await unseal(readCookie(headers,SESSION_COOKIE),c,'session',c.idleTtl);
 if(p.provider==='kakao'){
  // Kakao members only (no owner path): an active membership row, open sign-up or an invite code, no Google address.
  if(typeof p.sub!=='string'||!KAKAO_SUB.test(p.sub)||p.email!==''||p.member!==1||!(c.inviteCode||c.openSignup)||!await memberActive(env.DB,p.sub))deny();
  if(p.name!==undefined&&(typeof p.name!=='string'||p.name.length>40))deny();
  const authAt=Object.hasOwn(p,'auth_at')?p.auth_at:p.iat;if(!Number.isInteger(authAt)||authAt<0||authAt>p.iat)deny();
  return {claims:{...p,auth_at:authAt},user:{userId:String(p.sub),email:'',displayName:typeof p.name==='string'&&p.name?p.name:'카카오 사용자',fullName:null}};
 }
 if(p.provider!==server.issuer||typeof p.sub!=='string'||!p.sub||p.sub.length>255||typeof p.email!=='string'||p.email!==p.email.toLowerCase())deny();
 if(!accountAllowed(c,p.email,p.sub)&&!((c.inviteCode||c.openSignup)&&p.member===1&&await memberActive(env.DB,p.sub)))deny();
 const authAt=Object.hasOwn(p,'auth_at')?p.auth_at:p.iat;
 if(!Number.isInteger(authAt)||authAt<0||authAt>p.iat)deny();
 return {claims:{...p,auth_at:authAt},user:{userId:'google:'+p.sub,email:String(p.email),displayName:String(p.email),fullName:null}};
 }catch{return null;}
}
export async function sessionUser(headers,env){return (await readSession(headers,env))?.user??null;}
// One decorative onboarding image, never a directory or an app/data route.
const WELCOME_SCENE='/scenes/alpine-dusk.webp';
const FONT_ASSET=/^\/fonts\/gowun-dodum\/gowun-dodum-[a-z0-9-]+\.woff2$/;
const INSTALL_ASSETS=new Set(['/manifest.webmanifest','/app-icon-192.png','/app-icon-512.png','/app-icon-maskable-192.png','/app-icon-maskable-512.png','/favicon.svg',WELCOME_SCENE,'/onboarding/orbit-hero-v1.webp',
 // 고비 알림 (2026-12-08): the service worker only shows pushed notifications; it holds no data, so a lapsed session
 // never stops its update check.
 '/sw.js']);
const baseHeaders={'cache-control':'private, no-store','referrer-policy':'strict-origin','x-content-type-options':'nosniff'};
function page(title,body,status=200){return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0d1112"><title>YH manager · ${title}</title><style>html{color-scheme:dark;background:#0d1112;color:#e9eeed;font-family:system-ui}body{margin:0;min-height:100dvh;display:grid;place-items:center}main{max-width:30rem;margin:2rem;padding:2rem;text-align:center}.mark{display:grid;place-items:center;margin:0 auto 1.5rem;width:72px;height:72px;border-radius:20px;background:#3cc6b2;color:#092622;font-size:34px;font-weight:800}h1{font-size:1.35rem}p{color:#a3afac;line-height:1.6}a{color:#72ddca;display:inline-block;padding:12px}small{color:#899491}</style><body><main><div class="mark" aria-hidden="true">YH</div><p>YH manager</p><h1>${title}</h1>${body}<small>Private workspace</small></main></body></html>`,{status,headers:{...baseHeaders,'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://accounts.google.com; frame-ancestors 'none'; base-uri 'none'"}});}

const esc=v=>String(v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
/** Friends' build (Korean, 30 Days-branded, dark). No script: CSP stays default-src 'none'. */
function curlioPage(title,body,status=200,head=''){if(IS_FRIENDS&&status>=400)body+='<a class="link" href="/guest">계정 없이 계속하기</a>';return new Response(`<!doctype html><html lang="ko" data-theme="dark"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><meta name="theme-color" content="#101b20">${head}<title>30 Days · ${esc(title)}</title><style>html{color-scheme:dark;background:#101b20;color:#f0f4f3;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Noto Sans KR',system-ui,sans-serif}body{margin:0;min-height:100dvh;display:grid;place-items:center}main{max-width:26rem;margin:1.5rem;padding:2rem 1.5rem;text-align:center;word-break:keep-all}.mark{font-family:Georgia,serif;font-size:28px;letter-spacing:-.02em;margin-bottom:1.75rem;color:#d9c9a6}h1{font-size:1.3rem;line-height:1.45;margin:0 0 .75rem}p{color:#cad8d8;line-height:1.65;margin:.5rem 0}.btn{display:block;margin:1.5rem 0 .5rem;padding:15px 18px;border-radius:999px;background:#a5d3c8;color:#152e2d;text-decoration:none;font-weight:600}.link{display:inline-block;padding:12px;color:#cad8d8}input{width:100%;box-sizing:border-box;margin-top:.75rem;padding:12px;border:1px solid #4b636a;border-radius:12px;font:inherit;font-size:16px;background:#24353c;color:#f0f4f3;text-align:center}ol{text-align:left;color:#cad8d8;line-height:1.7;padding-left:1.25rem}</style><body><main><div class="mark" aria-hidden="true">30 Days</div><h1>${esc(title)}</h1>${body}</main></body></html>`,{status,headers:{...baseHeaders,'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://accounts.google.com; frame-ancestors 'none'; base-uri 'none'"}});}
/** Google refuses sign-in inside app web views (KakaoTalk, Instagram, …: "403 disallowed_useragent"). */
export function inAppBrowser(ua=''){
 if(/KAKAOTALK/i.test(ua))return 'kakao';
 if(/\bLine\//i.test(ua))return 'line';
 if(/Instagram|FBAN|FBAV|FB_IAB|NAVER\(inapp|everytimeApp|DaumApps|Snapchat|Twitter|; wv\)/i.test(ua))return 'other';
 return null;
}
function openOutside(kind,target,ua){
 if(kind==='kakao'){const to='kakaotalk://web/openExternal?url='+encodeURIComponent(target);return curlioPage('브라우저에서 열고 있어요',`<p>카카오톡 안에서는 구글 로그인이 막혀 있어서 Safari·Chrome으로 엽니다.</p><a class="btn" href="${esc(to)}">Safari·Chrome에서 열기</a><p>열리지 않으면 오른쪽 아래(또는 위) <b>⋯</b> 메뉴에서 <b>다른 브라우저로 열기</b>를 눌러 주세요.</p>`,200,`<meta http-equiv="refresh" content="0;url=${esc(to)}">`);}
 const android=/Android/i.test(ua),u=new URL(target);
 const chrome=`intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;package=com.android.chrome;end`;
 return curlioPage('Safari나 Chrome에서 열어 주세요',`<p>지금 화면은 앱 안의 브라우저라서 구글 로그인이 막혀 있어요.</p>${android?`<a class="btn" href="${esc(chrome)}">Chrome에서 열기</a>`:''}<ol><li>오른쪽 위(또는 아래) <b>⋯</b> 메뉴를 누르세요.</li><li><b>${android?'다른 브라우저로 열기':'Safari로 열기'}</b>를 고르세요.</li></ol><p>또는 아래 링크를 길게 눌러 복사한 뒤 ${android?'Chrome':'Safari'}에 붙여넣어 주세요.</p><input readonly value="${esc(target)}" aria-label="초대 링크">`);
}
function error(status,code){return Response.json({ok:false,code},{status,headers:baseHeaders});}
/** Friends' build: the signed-out first page (lib/oidc/landing.mjs). Static; its button starts /auth/login. */
function landing(returnTo,cookies=[],kakao=false){const headers=new Headers({...baseHeaders,'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; script-src 'self'; manifest-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'"});for(const value of cookies)headers.append('set-cookie',value);return new Response(landingPage({returnTo,kakao,guestEnabled:IS_FRIENDS}),{status:200,headers});}
/** A small request body (sign-in forms, the app's code exchange); larger bodies are refused. */
async function smallBody(request){
 if(request.headers.get('content-length')&&Number(request.headers.get('content-length'))>4096)deny();
 let body='';const reader=request.body?.getReader();if(reader){let size=0;const decoder=new TextDecoder();try{while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>4096){await reader.cancel();deny();}body+=decoder.decode(part.value,{stream:true});}body+=decoder.decode();}finally{reader.releaseLock();}}
 return body;
}
function redirect(url,cookies=[]){const headers=new Headers({...baseHeaders,location:url});for(const value of cookies)headers.append('set-cookie',value);return new Response(null,{status:303,headers});}
/** @param {{fetchImpl?: typeof fetch, appFetch: Function}} options */
export function createGoogleGateway({fetchImpl=globalThis.fetch,appFetch}){
 const jwksCache={};
 const clientOptions={ [oauth.customFetch]:async(url,options)=>{
  if(![server.token_endpoint,server.jwks_uri].includes(String(url)))deny();
  return fetchImpl(url,{...options,redirect:'manual',signal:AbortSignal.timeout(5000)});
 },[oauth.jwksCache]:jwksCache};
 const kakaoFetch=(target,options)=>{if(![kakaoServer.token,kakaoServer.me].includes(target))deny();return fetchImpl(target,{...options,redirect:'manual',signal:AbortSignal.timeout(5000)});};
 return async function(request,env,ctx){
  let c;try{c=oidcConfig(env);}catch{return error(503,'authentication_not_configured');}
  const url=new URL(request.url);if(url.origin!==c.origin)return error(403,'origin_denied');
  if(!['read_only','synthetic_write','manual_notion_write'].includes(env.TRIAL_EXTERNAL_MODE)&&['NOTION_API_TOKEN','NOTION_DATA_SOURCE_ID','GOOGLE_CALENDAR_CLIENT_ID','GOOGLE_CALENDAR_CLIENT_SECRET','CALENDAR_TOKEN_KEY'].some(k=>env[k]))return error(503,'external_connections_forbidden_in_trial');
  if(!['GET','HEAD','OPTIONS'].includes(request.method)&&request.headers.get('origin')!==c.origin)return error(403,'origin_denied');
  // Friends' build: home page, privacy policy and terms for Google's OAuth branding (static, no data, no sign-in).
  if(c.sharedAccess){const guest=IS_FRIENDS?await publicGuest(request,env):null;if(guest)return guest;const pub=publicPage(url.pathname,request.method);if(pub)return pub;}
  // Public install metadata only: bypass neither the app renderer nor its private API boundary.
  // Build a fresh request so cookies and asserted user identity never reach the asset binding.
  if (['GET','HEAD'].includes(request.method) && (INSTALL_ASSETS.has(url.pathname) || (c.sharedAccess && FONT_ASSET.test(url.pathname)))) {
   if(!env.ASSETS?.fetch)return error(503,'install_assets_unavailable');
   const asset=await env.ASSETS.fetch(new Request(new URL(url.pathname,c.origin),{method:request.method}));
   const headers=new Headers(asset.headers);headers.delete('set-cookie');
   headers.set('cache-control',url.pathname === '/manifest.webmanifest' || url.pathname === '/sw.js' ? 'public, no-cache' : FONT_ASSET.test(url.pathname) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600');headers.set('x-content-type-options','nosniff');
   headers.set('referrer-policy','strict-origin');
   return new Response(request.method==='HEAD'?null:asset.body,{status:asset.status,statusText:asset.statusText,headers});
  }
  const session=await readSession(request.headers,env),user=session?.user??null;
  const googleAuthorize=async(back,extra={})=>{
   const state=oauth.generateRandomState(),nonce=oauth.generateRandomNonce(),verifier=oauth.generateRandomCodeVerifier(),challenge=await oauth.calculatePKCECodeChallenge(verifier);
   const flow=await seal({state,nonce,verifier,back,...extra},c,'flow',FLOW_TTL),authorize=new URL(server.authorization_endpoint);
   authorize.search=new URLSearchParams({client_id:c.clientId,redirect_uri:c.redirectUri,response_type:'code',scope:'openid email',state,nonce,code_challenge:challenge,code_challenge_method:'S256',access_type:'online',...(c.sharedAccess?{prompt:'select_account'}:{login_hint:c.ownerEmail})}).toString();
   return redirect(authorize.href,[cookie(FLOW_COOKIE,flow,FLOW_TTL)]);
  };
  const renew=async response=>{
   const now=Math.floor(Date.now()/1000),p=session?.claims;
   if(!p||(!url.pathname.startsWith('/api/')&&(url.pathname.startsWith('/_next/')||/\.[a-z0-9]+$/i.test(url.pathname)))||now-p.auth_at>c.absoluteTtl||p.exp-now>c.idleTtl/2)return response;
   const value=await seal({sub:p.sub,email:p.email,provider:p.provider,auth_at:p.auth_at,...(p.member===1?{member:1}:{}),...(typeof p.name==='string'&&p.name?{name:p.name}:{})},c,'session',c.idleTtl);
   const result=new Response(response.body,response),existing=result.headers.getSetCookie();
   result.headers.delete('set-cookie');
   for(const item of existing)if(!item.startsWith(SESSION_COOKIE+'='))result.headers.append('set-cookie',item);
   result.headers.append('set-cookie',cookie(SESSION_COOKIE,value,c.idleTtl));
   return result;
  };
  // Invite link (friends' build): /join?code=… lets a new person sign up once with Google, then lands on /onboarding.
  if(url.pathname==='/join'){
   if(request.method!=='GET')return error(405,'method_not_allowed');
   // Open sign-up: an old invite link (any code) is simply the way in.
   if(c.openSignup&&!(c.inviteCode&&sameText(url.searchParams.get('code')??'',c.inviteCode))){if(user)return renew(redirect('/onboarding'));return landing('/onboarding',[],Boolean(c.kakao));}
   if(!c.inviteCode||!sameText(url.searchParams.get('code')??'',c.inviteCode))return curlioPage('초대 링크가 올바르지 않아요','<p>초대해 준 사람에게 링크를 다시 받아 주세요.</p>',403);
   const ua=request.headers.get('user-agent')??'',kind=inAppBrowser(ua);
   if(kind==='line'&&url.searchParams.get('openExternalBrowser')!=='1'){const out=new URL(url);out.searchParams.set('openExternalBrowser','1');return redirect(out.href);}
   if(kind&&kind!=='line')return openOutside(kind,c.origin+'/join?code='+encodeURIComponent(c.inviteCode),ua);
   if(user)return renew(redirect('/onboarding'));
   // The invite is remembered, then the first page (ring, 30 Days, Google로 계속하기) instead of Google straight away.
   return landing('/onboarding',[cookie(INVITE_COOKIE,await seal({invite:1},c,'invite',INVITE_TTL),INVITE_TTL)],Boolean(c.kakao));
  }
  if(url.pathname==='/auth/login'){
   if(request.method==='GET'&&user)return renew(redirect(safeReturnTo(url.searchParams.get('returnTo')??'/')));
   if(!['GET','POST'].includes(request.method))return error(405,'method_not_allowed');
   if(c.sharedAccess&&request.method==='GET'){const ua=request.headers.get('user-agent')??'',kind=inAppBrowser(ua);if(kind)return openOutside(kind==='line'?'other':kind,c.origin+'/',ua);}
   let body='';try{body=await smallBody(request);}catch{return error(400,'invalid_request');}
   const values=new URLSearchParams(body),back=safeReturnTo((request.method==='GET'?url.searchParams:values).get('returnTo')??'/');
   return googleAuthorize(back);
  }
  // iPhone app: the same Google flow, started in the system browser sheet with the app's S256 challenge.
  if(url.pathname==='/auth/native/start'){
   if(request.method!=='GET')return error(405,'method_not_allowed');
   const challenge=url.searchParams.get('challenge')??'';
   if(!NATIVE_CHALLENGE.test(challenge))return error(400,'invalid_request');
   return googleAuthorize(safeReturnTo(url.searchParams.get('returnTo')??'/'),{native:challenge});
  }
  // iPhone app: trade the code from NATIVE_CALLBACK and its verifier for the ordinary session cookie.
  if(url.pathname==='/auth/native/exchange'){
   if(request.method!=='POST')return error(405,'method_not_allowed');
   try{
    let input;try{input=JSON.parse(await smallBody(request));}catch{deny();}
    const code=input?.code,verifier=input?.verifier;
    if(typeof code!=='string'||typeof verifier!=='string'||!NATIVE_VERIFIER.test(verifier))deny();
    const p=await unseal(code,c,'native-code',NATIVE_CODE_TTL);
    const proof=base64url.encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
    if(typeof p.challenge!=='string'||!sameText(proof,p.challenge))deny();
    if(p.provider!==server.issuer||typeof p.sub!=='string'||!p.sub||p.sub.length>255||typeof p.email!=='string'||p.email!==p.email.toLowerCase()||!Number.isInteger(p.auth_at)||typeof p.back!=='string')deny();
    // Same checks as every request: an account removed since the callback is refused here too.
    if(!accountAllowed(c,p.email,p.sub)&&!((c.inviteCode||c.openSignup)&&p.member===1&&await memberActive(env.DB,p.sub)))deny();
    const value=await seal({sub:p.sub,email:p.email,provider:server.issuer,auth_at:p.auth_at,...(p.member===1?{member:1}:{})},c,'session',c.idleTtl);
    const headers=new Headers({...baseHeaders,'content-type':'application/json'});headers.append('set-cookie',cookie(SESSION_COOKIE,value,c.idleTtl));
    return new Response(JSON.stringify({ok:true,returnTo:safeReturnTo(p.back)}),{status:200,headers});
   }catch{return error(400,'native_sign_in_failed');}
  }
  // Kakao sign-in. Works inside KakaoTalk's own browser (Google's does not), so no "open in Safari" step here.
  if(url.pathname==='/auth/kakao/login'){
   if(!c.kakao)return error(404,'not_found');
   if(request.method!=='GET')return error(405,'method_not_allowed');
   const back=safeReturnTo(url.searchParams.get('returnTo')??'/');
   if(user)return renew(redirect(back));
   const state=oauth.generateRandomState(),flow=await seal({via:'kakao',state,back},c,'flow',FLOW_TTL),authorize=new URL(kakaoServer.authorize);
   authorize.search=new URLSearchParams({client_id:c.kakao.clientId,redirect_uri:c.kakao.redirectUri,response_type:'code',state}).toString();
   return redirect(authorize.href,[cookie(FLOW_COOKIE,flow,FLOW_TTL)]);
  }
  if(url.pathname==='/auth/kakao/callback'){
   if(!c.kakao)return error(404,'not_found');
   if(request.method!=='GET')return error(405,'method_not_allowed');
   const refuse=(title,body)=>{const r=curlioPage(title,body,403);r.headers.append('set-cookie',cookie(FLOW_COOKIE,'',0));return r;};
   let back='/';
   try{
    if(url.search.length>8192)deny();
    if(url.searchParams.has('error'))return refuse('카카오 로그인이 완료되지 않았어요',`<p>로그인을 취소했거나 동의하지 않았어요.</p><a class="btn" href="/auth/kakao/login?returnTo=${encodeURIComponent('/')}">다시 로그인</a>`);
    const flow=await unseal(readCookie(request.headers,FLOW_COOKIE),c,'flow',FLOW_TTL);
    if(flow.via!=='kakao'||typeof flow.state!=='string'||typeof flow.back!=='string')deny();
    back=safeReturnTo(flow.back);
    const code=url.searchParams.get('code'),state=url.searchParams.get('state');
    if(!code||code.length>2048||!state||!sameText(state,flow.state))deny();
    const tokenResponse=await kakaoFetch(kakaoServer.token,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded;charset=utf-8'},body:new URLSearchParams({grant_type:'authorization_code',client_id:c.kakao.clientId,redirect_uri:c.kakao.redirectUri,code,client_secret:c.kakao.clientSecret}).toString()});
    if(!tokenResponse.ok)deny();
    const token=await tokenResponse.json();
    if(typeof token?.access_token!=='string'||!token.access_token||token.access_token.length>4096)deny();
    const meResponse=await kakaoFetch(kakaoServer.me,{method:'GET',headers:{authorization:'Bearer '+token.access_token}});
    if(!meResponse.ok)deny();
    const me=await meResponse.json();
    if(!Number.isSafeInteger(me?.id)||me.id<=0)deny();
    const sub='kakao:'+me.id,account=me.kakao_account??{};
    const name=typeof account.profile?.nickname==='string'?account.profile.nickname.trim().slice(0,40):'';
    // Kept only in the membership row (to tell people apart when removing someone); never used as a Google address.
    const email=account.is_email_valid===true&&account.is_email_verified===true&&typeof account.email==='string'&&account.email.length<=254?account.email.toLowerCase():'';
    const row=await memberRow(env.DB,sub);
    if(row&&row.revoked_at!==null)deny();
    if(!row){if(!c.openSignup){try{await unseal(readCookie(request.headers,INVITE_COOKIE),c,'invite',INVITE_TTL);}catch{throw new NotInvited();}}await addMember(env.DB,sub,email);}
    const session=await seal({sub,email:'',provider:'kakao',auth_at:Math.floor(Date.now()/1000),member:1,...(name?{name}:{})},c,'session',c.idleTtl);
    // No Kakao token is persisted, logged or returned to the browser.
    return redirect('/auth/complete?returnTo='+encodeURIComponent(back),[cookie(FLOW_COOKIE,'',0),cookie(INVITE_COOKIE,'',0),cookie(SESSION_COOKIE,session,c.idleTtl)]);
   }catch(e){
    if(e instanceof NotInvited)return refuse('초대 링크로 먼저 들어와 주세요','<p>처음 가입할 때는 받은 <b>초대 링크</b>를 눌러서 시작해야 해요.</p><p>이미 가입했다면 가입할 때 쓴 계정으로 로그인해 주세요.</p>');
    return refuse('로그인을 확인하지 못했어요',`<p>잠시 후 다시 시도해 주세요.</p><a class="btn" href="/auth/kakao/login?returnTo=${encodeURIComponent(back)}">다시 로그인</a>`);
   }
  }
  if(url.pathname==='/auth/complete'){
   if(request.method!=='GET')return error(405,'method_not_allowed');
   const back=safeReturnTo(url.searchParams.get('returnTo')??'/');
   if(user)return renew(redirect(back));
   return page('Could not save your sign-in session',`<p>Check that your browser allows cookies, then try signing in again.</p><a href="/auth/login?returnTo=${encodeURIComponent(back)}">Sign in again</a>${c.sharedAccess&&IS_FRIENDS?'<p><a href="/guest">계정 없이 계속하기</a></p>':''}`,403);
  }
  if(url.pathname==='/auth/google/callback'){
   if(request.method!=='GET')return error(405,'method_not_allowed');
   let back='/';
   try{
    if(url.search.length>8192)deny();
    if(c.sharedAccess&&url.searchParams.has('error')){const r=curlioPage('구글 로그인이 완료되지 않았어요',`<p>로그인을 취소했거나, 아직 이 앱을 쓸 수 있는 계정으로 등록되지 않았어요.</p><p>계속 같은 화면이 나오면 초대해 준 사람에게 알려 주세요.</p><a class="btn" href="/auth/login?returnTo=${encodeURIComponent('/')}">다시 로그인</a>`,403);r.headers.append('set-cookie',cookie(FLOW_COOKIE,'',0));return r;}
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
     if(!c.inviteCode&&!c.openSignup)deny();
     const row=await memberRow(env.DB,p.sub);
     if(row&&row.revoked_at!==null)deny();
     if(!row){if(!c.openSignup){try{await unseal(readCookie(request.headers,INVITE_COOKIE),c,'invite',INVITE_TTL);}catch{throw new NotInvited();}}await addMember(env.DB,p.sub,p.email.toLowerCase());}
     member=1;
    }
    if(result.scope&&result.scope.split(' ').some(s=>!['openid','email','https://www.googleapis.com/auth/userinfo.email'].includes(s)))deny();
    const claims={sub:p.sub,email:p.email.toLowerCase(),provider:server.issuer,auth_at:Math.floor(Date.now()/1000),...(member?{member:1}:{})};
    // iPhone app: no session in the browser sheet; a 60 s code for the app instead (see NATIVE_CALLBACK).
    if(Object.hasOwn(flow,'native')){
     if(typeof flow.native!=='string'||!NATIVE_CHALLENGE.test(flow.native))deny();
     const code=await seal({...claims,challenge:flow.native,back},c,'native-code',NATIVE_CODE_TTL);
     return redirect(NATIVE_CALLBACK+'?code='+encodeURIComponent(code),[cookie(FLOW_COOKIE,'',0),cookie(INVITE_COOKIE,'',0)]);
    }
    const session=await seal(claims,c,'session',c.idleTtl);
    // No Google ID/access/refresh token is persisted, logged or returned to browser.
    return redirect('/auth/complete?returnTo='+encodeURIComponent(back),[cookie(FLOW_COOKIE,'',0),cookie(INVITE_COOKIE,'',0),cookie(SESSION_COOKIE,session,c.idleTtl)]);
   }catch(e){
    if(e instanceof NotInvited){const r=curlioPage('초대 링크로 먼저 들어와 주세요','<p>처음 가입할 때는 받은 <b>초대 링크</b>를 눌러서 시작해야 해요. 카카오톡으로 받았다면 링크를 누른 뒤 Safari·Chrome에서 열어 주세요.</p><p>이미 가입했다면 가입할 때 쓴 구글 계정을 골라 주세요.</p>',403);r.headers.append('set-cookie',cookie(FLOW_COOKIE,'',0));return r;}
    if(c.sharedAccess){const r=curlioPage('로그인을 확인하지 못했어요',`<p>잠시 후 다시 시도해 주세요. 앱 안의 브라우저(카카오톡 등)라면 Safari·Chrome에서 열어 주세요.</p><a class="btn" href="/auth/login?returnTo=${encodeURIComponent(back)}">다시 로그인</a>`,403);r.headers.append('set-cookie',cookie(FLOW_COOKIE,'',0));return r;}
    const r=page('Could not verify your sign-in',`<p>Your account or sign-in request could not be verified. Try signing in again.</p><a href="/auth/login?returnTo=${encodeURIComponent(back)}">Sign in again</a>`,403);r.headers.append('set-cookie',cookie(FLOW_COOKIE,'',0));return r;}
  }
  if(url.pathname==='/auth/logged-out'&&request.method==='GET'&&c.sharedAccess&&IS_FRIENDS)return user?renew(redirect('/')):landing('/',[],Boolean(c.kakao));
  if(url.pathname==='/auth/logged-out'&&request.method==='GET')return page('Signed out','<p>The site session in this browser has ended.</p><a href="/auth/login">Sign in again</a>');
  if(!user){
   if(url.pathname.startsWith('/api/'))return error(401,'unauthenticated');
   if(url.pathname.startsWith('/_next/')||/\.[a-z0-9]+$/i.test(url.pathname))return error(403,'unauthenticated');
   if(c.sharedAccess&&['GET','HEAD'].includes(request.method))return landing(safeReturnTo(url.pathname+url.search),[],Boolean(c.kakao));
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
