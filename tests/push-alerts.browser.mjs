import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
// 고비 알림 switch (2026-12-08) on 내 정보: permission → service worker → subscribe → saved on the server with one
// welcome push; off removes it; the service worker shows a pushed notification. The browser's push service itself is
// stubbed (headless Chromium has none); everything on our side is real.
const origin='http://127.0.0.1:5668',out='.sites-runtime/push-alerts';mkdirSync(out,{recursive:true});
const pushed=[];const h=await oidcWorkerFixture({origin,port:5668,bindings:{ONBOARDING_GATE:'off'},outbound:async(url,init)=>{if(url.startsWith('https://fcm.googleapis.com/')){pushed.push({url,encoding:new Headers(init.headers).get('content-encoding')});return new Response(null,{status:201});}return null;}});let browser;
try{
 await h.login();browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});await c.grantPermissions(['notifications'],{origin});
 await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 await c.addInitScript(()=>{
  const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  // Kept in localStorage so the device stays subscribed across a reload, as a real one does.
  const wrap=saved=>saved&&{endpoint:saved.endpoint,toJSON:()=>saved,unsubscribe:async()=>{current=null;localStorage.removeItem('test-push-sub');return true;}};
  let current=null;try{current=wrap(JSON.parse(localStorage.getItem('test-push-sub')));}catch{}
  PushManager.prototype.getSubscription=async function(){return current;};
  PushManager.prototype.subscribe=async function(options){
   if(!(options.applicationServerKey instanceof Uint8Array)||options.applicationServerKey.length!==65)throw new Error('bad key');
   const pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']),pub=await crypto.subtle.exportKey('raw',pair.publicKey);
   const endpoint='https://fcm.googleapis.com/fcm/send/test-'+Math.random().toString(36).slice(2),keys={p256dh:b64u(pub),auth:b64u(crypto.getRandomValues(new Uint8Array(16)))};
   localStorage.setItem('test-push-sub',JSON.stringify({endpoint,keys}));current=wrap({endpoint,keys});return current;};
 });
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+'/profile');const row=p.getByRole('switch',{name:'고비 알림'});await row.waitFor();assert.equal(await row.getAttribute('aria-checked'),'false');
 await row.scrollIntoViewIfNeeded();await p.screenshot({path:`${out}/off.png`});
 const on=()=>[...document.querySelectorAll('[role=switch]')].some(s=>s.textContent.includes('고비 알림')&&s.getAttribute('aria-checked')==='true');await row.click();await p.waitForFunction(on);
 const rows=await h.db().prepare('SELECT endpoint,lang FROM push_subscriptions').all();assert.equal(rows.results.length,1);assert.equal(rows.results[0].lang,'ko');
 assert.equal(pushed.length,1,'one welcome push');assert.equal(pushed[0].encoding,'aes128gcm');
 assert.equal(await p.evaluate(async()=>(await navigator.serviceWorker.getRegistration('/'))?.active?.scriptURL.endsWith('/sw.js')),true);
 await p.screenshot({path:`${out}/on.png`});
 // The service worker shows what is pushed.
 const cdp=await c.newCDPSession(p);const regs=[];cdp.on('ServiceWorker.workerRegistrationUpdated',e=>regs.push(...e.registrations));await cdp.send('ServiceWorker.enable');await p.waitForTimeout(500);
 const reg=regs.find(r=>r.scopeURL===origin+'/');assert.ok(reg,'registration visible');
 await cdp.send('ServiceWorker.deliverPushMessage',{origin,registrationId:reg.registrationId,data:JSON.stringify({title:'오늘의 고비',body:'10분 스트레칭 3일째예요.',url:'/projects/30days?tab=log',tag:'hardday:test'})});
 await p.waitForTimeout(800);const shown=await p.evaluate(async()=>(await (await navigator.serviceWorker.ready).getNotifications()).map(n=>({title:n.title,body:n.body,tag:n.tag,url:n.data?.url})));
 assert.deepEqual(shown.find(n=>n.tag==='hardday:test'),{title:'오늘의 고비',body:'10분 스트레칭 3일째예요.',tag:'hardday:test',url:'/projects/30days?tab=log'});
 // Signed out, the worker script still loads (no data in it), so its update check never fails.
 const anon=await fetch(origin+'/sw.js',{redirect:'manual'});assert.equal(anon.status,200);assert.match(anon.headers.get('cache-control')??'',/no-cache/);
 await p.reload();const again=p.getByRole('switch',{name:'고비 알림'});await again.waitFor();await p.waitForFunction(()=>[...document.querySelectorAll('[role=switch]')].some(s=>s.textContent.includes('고비 알림')&&s.getAttribute('aria-checked')==='true'));
 await again.click();await p.waitForFunction(()=>![...document.querySelectorAll('[role=switch]')].some(s=>s.textContent.includes('고비 알림')&&s.getAttribute('aria-checked')==='true'));
 assert.equal((await h.db().prepare('SELECT COUNT(*) AS n FROM push_subscriptions').first()).n,0,'off forgets the device');
 assert.deepEqual(errors,[]);console.log('PASS 고비 알림 switch: subscribe + welcome push, service worker notification, signed-out worker script, unsubscribe');
 // iPhone Safari outside the Home Screen app: no PushManager → the row says where it works and stays off.
 const ios=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'});
 await ios.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await ios.addInitScript(()=>{delete window.PushManager;});
 const q=await ios.newPage();await q.goto(origin+'/profile');const install=q.getByRole('switch',{name:'고비 알림 (홈 화면 앱에서)'});await install.waitFor();assert.equal(await install.isDisabled(),true);await install.scrollIntoViewIfNeeded();await q.screenshot({path:`${out}/ios-install.png`});
 console.log('PASS iPhone browser: 고비 알림 (홈 화면 앱에서), disabled');
}catch(e){for(const c of browser?.contexts()??[])for(const p of c.pages())await p.screenshot({path:out+'/failure.png'}).catch(()=>{});throw e;}finally{await browser?.close();await h.close();}
