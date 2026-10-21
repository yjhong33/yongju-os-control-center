// Built Worker and isolated browser profile/D1. Synthetic Google endpoints only.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const origin='https://yj.test',h=await oidcWorkerFixture({origin}),out='.sites-runtime/ux09-auth';mkdirSync(out,{recursive:true});let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 for(const standalone of [false,true]){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  if(standalone)await context.addInitScript(()=>{const original=window.matchMedia.bind(window);window.matchMedia=query=>{const result=original(query);if(query.includes('display-mode: standalone'))Object.defineProperty(result,'matches',{value:true});return result;};});
  let authorizations=0,dropSession=false;
  await context.route(origin+'/**',async route=>{const q=route.request(),headers=await q.allHeaders();delete headers['content-length'];const r=await h.dispatch(q.url(),{method:q.method(),headers,...(['GET','HEAD'].includes(q.method())?{}:{body:q.postDataBuffer()})});const hs={};r.headers.forEach((v,k)=>{if(k!=='set-cookie')hs[k]=v;});const cookies=r.headers.getSetCookie().filter(v=>!dropSession||!v.startsWith('__Host-yj_oidc_session='));if(cookies.length)hs['set-cookie']=cookies.join('\n');await route.fulfill({status:r.status,headers:hs,body:Buffer.from(await r.arrayBuffer())});});
  await context.route('https://accounts.google.com/**',async route=>{authorizations++;const auth=new URL(route.request().url());assert.equal(auth.searchParams.has('prompt'),false);assert.equal(auth.searchParams.get('scope'),'openid email');const callback=await h.issue(auth);const cancel=origin+'/auth/google/callback?'+new URLSearchParams({error:'access_denied',state:auth.searchParams.get('state')});await route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:`<html lang="ko"><a href="${callback.replaceAll('&','&amp;')}">합성 계정 계속</a><a href="${cancel.replaceAll('&','&amp;')}">취소</a></html>`});});
  await context.route(/^https:\/\/fonts\./,r=>r.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/projects');await page.getByRole('link',{name:'취소',exact:true}).click();await page.getByRole('heading',{name:'로그인 확인 실패'}).waitFor();assert.equal(authorizations,1);assert.equal(await page.getByRole('link',{name:'다시 로그인',exact:true}).getAttribute('href'),'/auth/login?returnTo=%2Fprojects');
  await page.getByRole('link',{name:'다시 로그인',exact:true}).click();await page.getByRole('link',{name:'합성 계정 계속',exact:true}).click();await page.waitForURL(origin+'/projects');await page.getByRole('heading',{name:'프로젝트',exact:true}).waitFor();assert.equal(authorizations,2);
  await page.goto(origin+'/');await page.getByRole('heading',{name:'오늘 일정',exact:true}).waitFor();assert.equal(authorizations,2,'valid session enters home without another provider request');
  await page.screenshot({path:out+'/'+(standalone?'standalone-simulated':'browser')+'-390.png',fullPage:true});
  await context.clearCookies();dropSession=true;await page.goto(origin+'/');await page.getByRole('link',{name:'합성 계정 계속',exact:true}).click();await page.getByRole('heading',{name:'로그인 세션을 저장하지 못했습니다'}).waitFor();assert.equal(authorizations,3);assert.ok(page.url().includes('/auth/complete?'));assert.deepEqual(errors,[]);await context.close();
 }
 writeFileSync(out+'/evidence.json',JSON.stringify({builtWorker:true,syntheticGoogle:true,realGoogle:false,realDevice:false,standaloneMediaSimulated:true,automaticEntry:true,cancelRetryReturnPath:true,validSessionHome:true,blockedCookieStops:true},null,2));
 console.log('UX-09 auth browser PASS: automatic entry, no forced selection, cancel/retry/return, existing session, blocked-cookie loop stop; standalone media SIMULATED.');
}finally{await browser?.close();await h.close();}
