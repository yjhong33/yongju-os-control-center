// UX-26 (was MOBILE-STARTUP): Curlio start screen on a cold start, then Home. Built Worker, isolated D1 and synthetic owner. Mobile viewport/standalone CSS emulation is NOT a real OS launch.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=Number(process.env.YONGJU_UI_TEST_PORT??5398),origin=`http://127.0.0.1:${port}`,out='docs/evidence/mobile-startup';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port});let browser;const evidence=[];
try{
 const m=await(await h.fetch('/manifest.webmanifest')).json();
 assert.equal(m.id,'/');assert.equal(m.name,'30 Days');assert.equal(m.background_color,'#161616');
 assert.equal((await h.fetch('/manifest.webmanifest')).headers.get('cache-control'),'public, no-cache');
 for(const icon of m.icons){assert.ok(icon.src.endsWith('?v=curlio-20261029'));const r=await h.fetch(icon.src);assert.equal(r.status,200);assert.deepEqual(Buffer.from(await r.arrayBuffer()),readFileSync(new URL('../public'+icon.src.split('?')[0],import.meta.url)));}
 assert.equal((await h.fetch('/api/life?view=home')).status,401);assert.equal((await h.login()).status,303);
 const html=await(await h.fetch('/')).text();assert.ok(html.includes('yh-launch')&&html.includes('Moment Lab'),'first HTML is the Curlio start screen');assert.ok(html.indexOf('@keyframes curlio-ring')>0&&html.indexOf('@keyframes curlio-ring')<html.indexOf('</head>'),'start motion is in the pre-paint style');
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 for(const spec of [{theme:'dark',width:390},{theme:'light',width:390},{theme:'dark',width:1440},{theme:'light',width:390,reduce:true,standalone:true}]){
  const name=`${spec.theme}-${spec.width}${spec.reduce?'-reduced-standalone':''}`;
  const c=await browser.newContext({viewport:{width:spec.width,height:844},isMobile:spec.width===390,hasTouch:spec.width===390,reducedMotion:spec.reduce?'reduce':'no-preference'});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(({theme,standalone})=>{localStorage.setItem('yj-theme',theme);if(standalone){const mm=window.matchMedia.bind(window);window.matchMedia=q=>q==='(display-mode: standalone)'?{...mm(q),matches:true}:mm(q);}},spec);
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  let codeRelease,lifeRelease,auxRelease;const codeGate=new Promise(r=>codeRelease=r),lifeGate=new Promise(r=>lifeRelease=r),auxGate=new Promise(r=>auxRelease=r);
  await p.route('**/home-screen-*.js',async r=>{await codeGate;await r.continue();});
  await p.route('**/api/life?view=home',async r=>{await lifeGate;await r.continue();});
  await p.route('**/api/gmail/attention?range=all*',async r=>{await auxGate;await r.continue();});
  await p.route('**/api/tasks?status=open',async r=>{await auxGate;await r.continue();});
  await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
  // UX-26: a cold start shows the Curlio start screen (design: Launch → Loading) until Home's first data is in.
  await p.getByRole('status',{name:'Opening 30 Days'}).waitFor();
  const look=()=>p.evaluate(()=>{const l=document.querySelector('.yh-launch'),k=l.querySelector('.yh-launch-lockup').getBoundingClientRect(),f=l.querySelector('.yh-launch-foot').getBoundingClientRect(),st=s=>getComputedStyle(l.querySelector(s));
   return {bg:getComputedStyle(l).backgroundColor,accent:st('.yh-moment-ring').stroke,cx:Math.abs((k.left+k.right)/2-innerWidth/2),cy:Math.abs((k.top+k.bottom)/2-innerHeight/2),footGap:innerHeight-f.bottom,
    word:+st('.yh-launch-word').opacity,foot:+st('.yh-launch-foot').opacity,wait:+st('.yh-launch-wait').opacity,waitText:l.querySelector('.yh-launch-wait').textContent,orbit:st('.yh-moment-orbit').animationName,bar:document.querySelector('meta[name=theme-color]').content};});
  await p.waitForTimeout(1000);const intro=await look();await p.screenshot({path:`${out}/${name}-launch.png`});
  const dark=spec.theme==='dark',tag=`${name} ${JSON.stringify(intro)}`;
  assert.equal(intro.bg,dark?'rgb(22, 22, 22)':'rgb(244, 243, 239)','start ground: '+tag);assert.equal(intro.accent,dark?'rgb(227, 154, 91)':'rgb(196, 99, 58)','mark colour: '+tag);
  assert.ok(intro.cx<=1&&intro.cy<=1,'lockup at the true centre: '+tag);assert.ok(Math.abs(intro.footGap-72)<=1,'Moment Lab 72px above the bottom: '+tag);
  assert.ok(intro.word>=0.95&&intro.foot>=0.95,'name and foot have risen: '+tag);assert.equal(intro.wait,0,'no waiting line during the intro: '+tag);
  assert.equal(intro.bar,intro.bg,'status bar takes the start colour: '+tag);
  codeRelease();await p.waitForTimeout(1300);const wait=await look();await p.screenshot({path:`${out}/${name}-waiting.png`});
  assert.ok(wait.wait>=0.5&&wait.waitText==='잠시만 기다려 주세요','waiting line while Home loads: '+JSON.stringify(wait));
  assert.equal(wait.orbit,spec.reduce?'none':'curlio-spin','mark orbits while waiting (still with reduced motion): '+JSON.stringify(wait));
  lifeRelease();await p.locator('#pj-h').waitFor();await p.locator('.yh-launch').waitFor({state:'detached'});
  assert.equal(await p.evaluate(()=>document.querySelector('meta[name=theme-color]').content),dark?'#141A2E':'#F4F3EF','status bar back to the page colour');
  await p.getByText('Loading tasks…',{exact:true}).waitFor();
  assert.equal(await p.locator('.v2-skeleton').count(),0,'slow ancillary reads do not block Home');
  assert.equal(await p.getByText('No active projects',{exact:true}).count(),1);
  assert.equal(await p.locator('.yh-launch').count(),0);
  await p.screenshot({path:`${out}/${name}-regional-loading.png`});
  auxRelease();await p.getByText('Loading tasks…',{exact:true}).waitFor({state:'detached'});
  await p.screenshot({path:`${out}/${name}-ready.png`});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow');
  await p.goto(origin+'/calendar');await p.locator('.v2-skeleton').waitFor({state:'detached'});await p.goto(origin+'/');await p.locator('#pj-h').waitFor();assert.equal(await p.locator('.yh-launch').count(),0);
  await p.reload({waitUntil:'domcontentloaded'});await p.locator('#pj-h').waitFor();await p.locator('.yh-launch').waitFor({state:'detached'});
  // Preserve auth and per-browser preference across normal reload/re-entry.
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),spec.theme);assert.deepEqual(errors,[]);
  evidence.push({...spec,launch:true,waiting:true,coreLoading:true,regionalLoading:true,reentry:true,reload:true,overflow:false,pageErrors:errors});await c.close();
 }
 // Existing authenticated shell must still explain expiry/failure and offer recovery.
 for(const status of [401,503]){const c=await browser.newContext();await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);const p=await c.newPage();await p.route('**/api/life?view=home',r=>r.fulfill({status,contentType:'application/json',body:'{}'}));await p.goto(origin+'/');await p.getByRole('alert').waitFor();await p.locator('.yh-launch').waitFor({state:'detached'});assert.ok(await p.getByText(status===401?'Sign in again':'Try again',{exact:true}).count());await c.close();}
 writeFileSync(`${out}/browser-results.json`,JSON.stringify({source:'synthetic built Worker',cases:evidence,errors:[401,503],realAndroid:false,realIOS:false},null,2));
 console.log('PASS: Curlio icons/manifest/auth boundary, first HTML start screen, design launch → waiting in 4 viewport/theme cases, delayed code/core/ancillary reads, re-entry without start screen, reload, expiry/failure; real OS launch unverified');
}finally{await browser?.close();await h.close();}
