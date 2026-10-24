// Built Worker and isolated browser profile/D1. Synthetic Google endpoints only.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const origin='http://127.0.0.1:5269',h=await oidcWorkerFixture({origin,port:5269}),out='.sites-runtime/ux09-auth';mkdirSync(out,{recursive:true});let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 for(const standalone of [false,true]){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  if(standalone)await context.addInitScript(()=>{const original=window.matchMedia.bind(window);window.matchMedia=query=>{const result=original(query);if(query.includes('display-mode: standalone'))Object.defineProperty(result,'matches',{value:true});return result;};});
  let authorizations=0,dropSession=false;
  await context.route(origin+'/auth/google/callback*',async route=>{if(!dropSession)return route.continue();const response=await route.fetch({maxRedirects:0});const headers=response.headers();delete headers['set-cookie'];await context.clearCookies({name:'__Host-yj_oidc_session'});await route.fulfill({response,headers});});
  await context.route('https://accounts.google.com/**',async route=>{authorizations++;const auth=new URL(route.request().url());assert.equal(auth.searchParams.has('prompt'),false);assert.equal(auth.searchParams.get('scope'),'openid email');const callback=await h.issue(auth);const cancel=origin+'/auth/google/callback?'+new URLSearchParams({error:'access_denied',state:auth.searchParams.get('state')});await route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:`<html lang="ko"><a href="${callback.replaceAll('&','&amp;')}">합성 계정 계속</a><a href="${cancel.replaceAll('&','&amp;')}">취소</a></html>`});});
  await context.route(/^https:\/\/fonts\./,r=>r.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  // Playwright does not re-route server redirect chains to a synthetic external provider.
  // Trace the real 303 chain with the shared browser cookie jar, then navigate to its exact provider Location.
  const enter=async path=>{let target=new URL(path,origin).href;for(let i=0;i<3;i++){const r=await context.request.get(target,{maxRedirects:0});assert.equal(r.status(),303,'entry has no intermediate form');target=new URL(r.headers().location,target).href;if(new URL(target).hostname==='accounts.google.com'){await page.goto(target);return;}}throw Error('entry redirect loop');};
  await enter('/projects');await page.getByRole('link',{name:'취소',exact:true}).click();await page.getByRole('heading',{name:'Could not verify your sign-in'}).waitFor();assert.equal(authorizations,1);assert.equal(await page.locator('html').getAttribute('lang'),'en');assert.doesNotMatch(await page.locator('main').innerText(),/[가-힣]/);assert.equal(await page.getByRole('link',{name:'Sign in again',exact:true}).getAttribute('href'),'/auth/login?returnTo=%2Fprojects');
  await enter(await page.getByRole('link',{name:'Sign in again',exact:true}).getAttribute('href'));await page.getByRole('link',{name:'합성 계정 계속',exact:true}).click();await page.waitForURL(origin+'/projects');await page.getByRole('heading',{name:'Projects',exact:true}).waitFor();assert.equal(authorizations,2);
  await page.goto(origin+'/');await page.getByRole('heading',{name:'Today',exact:true}).waitFor();assert.equal(authorizations,2,'valid session enters home without another provider request');
  await page.screenshot({path:out+'/'+(standalone?'standalone-simulated':'browser')+'-390.png',fullPage:true});
  await context.clearCookies();dropSession=true;await enter('/');await page.getByRole('link',{name:'합성 계정 계속',exact:true}).click();await page.getByRole('heading',{name:'Could not save your sign-in session'}).waitFor();assert.equal(authorizations,3);assert.ok(page.url().includes('/auth/complete?'));assert.deepEqual(errors,[]);await context.close();
 }
 writeFileSync(out+'/evidence.json',JSON.stringify({builtWorker:true,syntheticGoogle:true,realGoogle:false,realDevice:false,standaloneMediaSimulated:true,automaticEntry:true,cancelRetryReturnPath:true,validSessionHome:true,blockedCookieStops:true},null,2));
 console.log('UX-09 auth browser PASS: automatic entry, no forced selection, cancel/retry/return, existing session, blocked-cookie loop stop; standalone media SIMULATED.');
}finally{await browser?.close();await h.close();}
