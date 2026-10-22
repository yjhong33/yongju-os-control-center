// UX-17: install files readable without a session (built Worker), Home section folding, "Next Actions", longer top fade,
// and no page-level horizontal movement on Home (300–430 px, wide font, touch drags). Built Worker, isolated D1, synthetic
// owner, installed Chrome emulation — not a real Android device.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seedUx15} from './ux15-seed.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=5375,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const out='docs/evidence/ux-17';mkdirSync(out,{recursive:true});
try{
 // 1. Install files: no session needed, no cookie set; everything else still gated.
 for(const p of ['/manifest.webmanifest','/app-icon-192.png','/app-icon-512.png','/app-icon-maskable-192.png','/app-icon-maskable-512.png','/favicon.svg']){
  const r=await h.dispatch(origin+p);assert.equal(r.status,200,p);assert.equal(r.headers.get('set-cookie'),null);assert.equal(r.headers.get('cache-control'),'public, max-age=3600');
  if(p.endsWith('.webmanifest')){const m=await r.json();assert.equal(m.name,'YH manager');assert.equal(m.short_name,'YH manager');assert.equal(m.background_color,'#0E0F11');assert.equal(m.theme_color,'#0E0F11');}else await r.arrayBuffer();}
 for(const p of ['/_next/static/x.js','/_private_shell/home.shell','/manifest.webmanifest?v=2'])assert.equal((await h.dispatch(origin+p)).status,403,p);
 assert.equal((await h.dispatch(origin+'/api/tasks')).status,401);assert.equal((await h.dispatch(origin+'/')).status,303);

 await h.login();await seedUx15(h);
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const ctx=async(width,theme='dark',extra={})=>{const c=await browser.newContext({viewport:{width,height:800},isMobile:width<1024,hasTouch:width<1024,...extra});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);return c;};
 for(const [w,theme] of [[390,'dark'],[360,'light']]){
  const c=await ctx(w,theme),p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+'/');await p.locator('#pj-h').waitFor();await p.locator('.yh-launch').waitFor({state:'detached'});
  // 2. Section folding: three headings, open by default, one 44px button each, keyboard + tap, remembered in this browser.
  const heads=await p.evaluate(()=>['agenda-h','pj-h','new-h'].map(id=>{const b=document.querySelector(`#${id} > button`),r=b.getBoundingClientRect();return {text:b.innerText.trim(),exp:b.getAttribute('aria-expanded'),ctl:b.getAttribute('aria-controls'),h:r.height,w:r.width};}));
  assert.deepEqual(heads.map(x=>x.text.split(/\s+\d/)[0].trim()),['Today','Next Actions','Needs Attention']);
  assert.ok(heads.every(x=>x.exp==='true'&&x.h>=44&&x.w>=44&&x.ctl),'open by default, 44px '+JSON.stringify(heads));
  const btn=p.locator('#pj-h > button');await btn.click();assert.equal(await btn.getAttribute('aria-expanded'),'false');assert.ok(await p.locator('#pj-body').isHidden(),'body folds');
  assert.ok(await p.getByRole('link',{name:'All projects'}).isVisible(),'heading-row link stays');
  await p.reload();await p.locator('#pj-h').waitFor();assert.equal(await p.locator('#pj-h > button').getAttribute('aria-expanded'),'false','remembered after reload');
  await p.locator('#pj-h > button').focus();await p.keyboard.press('Enter');assert.equal(await p.locator('#pj-h > button').getAttribute('aria-expanded'),'true','Enter toggles');
  await p.keyboard.press('Space');assert.equal(await p.locator('#pj-h > button').getAttribute('aria-expanded'),'false','Space toggles');await p.keyboard.press('Space');
  await p.locator('#new-h > button').click();assert.ok(await p.locator('#new-body').isHidden());await p.locator('#new-h > button').click();
  await p.locator('#agenda-h > button').click();assert.ok(await p.locator('#agenda-body').isHidden());await p.locator('#agenda-h > button').click();assert.ok(await p.locator('#agenda-body').isVisible());
  // 3. Top fade: off at the top, 84px (+ safe area 0) after scrolling, never takes taps, eased into the page colour.
  const fade=async()=>p.evaluate(()=>{const f=document.querySelector('.v2-top-fade'),s=getComputedStyle(f);return {o:s.opacity,h:f.getBoundingClientRect().height,pe:s.pointerEvents,bg:s.backgroundImage};});
  await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(400);assert.equal((await fade()).o,'0');await p.evaluate(()=>scrollTo(0,500));await p.waitForTimeout(400);const f=await fade();
  assert.equal(f.o,'1');assert.equal(Math.round(f.h),84);assert.equal(f.pe,'none');assert.ok((f.bg.match(/rgba?\(|color\(/g)??[]).length>=5,'eased stops');
  const hit=await p.evaluate(()=>{const e=document.elementFromPoint(innerWidth/2,30);return !e.closest('.v2-top-fade');});assert.ok(hit,'taps reach the content under the fade');
  await p.screenshot({path:`${out}/home-scrolled-${theme}-${w}.png`});
  await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(300);await p.screenshot({path:`${out}/home-${theme}-${w}.png`});
  assert.deepEqual(errors,[]);await c.close();
 }
 // 4. No horizontal movement on Home: widths 300–430, a wide fallback font, touch drags on several areas, during and after.
 for(const [w,wide] of [[300,true],[320,true],[360,false],[390,true],[430,false]]){
  const c=await ctx(w,'dark'),p=await c.newPage();
  if(wide)await p.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='*{font-family:Verdana,"Noto Sans KR",sans-serif !important;letter-spacing:.02em}';document.head.append(s);}));
  await p.goto(origin+'/');await p.locator('#pj-h').waitFor();await p.locator('.yh-launch').waitFor({state:'detached'});
  const cdp=await c.newCDPSession(p);const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
  const geo=()=>p.evaluate(()=>{const d=document.documentElement,bar=document.querySelector('.v2-tabs').getBoundingClientRect();return {sx:scrollX,sw:d.scrollWidth,bw:document.body.scrollWidth,cw:d.clientWidth,vv:Math.round(visualViewport.offsetLeft),bl:Math.round(bar.left),br:Math.round(bar.right)};});
  const base=await geo();assert.equal(base.sw,w,`${w}: page = screen`);assert.equal(base.bw,w);
  for(const sel of ['.v2-home-head','#agenda','.v2-role-project','.v2-role-attention']){const el=p.locator(sel).first();await el.scrollIntoViewIfNeeded();const b=await el.boundingBox();const y=Math.round(b.y+Math.min(30,b.height/2));
   for(const dir of [-1,1]){const x0=dir<0?w-30:30;await touch('touchStart',x0,y);for(let n=1;n<=8;n++){await touch('touchMove',x0+dir*n*28,y);const g=await geo();assert.ok(g.sx===0&&g.sw===w&&g.vv===0&&g.bl===base.bl&&g.br===base.br,`${w} ${sel}: during drag ${JSON.stringify(g)}`);}await touch('touchEnd');}
   await p.waitForTimeout(150);const g=await geo();assert.ok(g.sx===0&&g.sw===w&&g.bl===base.bl,`${w} ${sel}: after drag ${JSON.stringify(g)}`);}
  assert.equal(await p.evaluate(()=>[...document.querySelectorAll('.v2-root *')].filter(e=>/(auto|scroll)/.test(getComputedStyle(e).overflowX)&&e.tagName!=='TEXTAREA'&&e.scrollWidth>e.clientWidth).length),0,`${w}: no sideways scroller on Home`);
  await c.close();
 }
 // 5. Reduced motion: the launch screen leaves without a transition.
 {const c=await ctx(390,'light',{reducedMotion:'reduce'}),p=await c.newPage();await p.goto(origin+'/');await p.locator('#pj-h').waitFor();await p.locator('.yh-launch').waitFor({state:'detached',timeout:2000});await c.close();}
 console.log('PASS UX-17: install files public (6 paths, no cookie) and everything else gated; Today/Next Actions/Needs Attention fold (aria-expanded, Enter/Space, 44px, remembered); top fade 84px eased, untouchable; Home page width and bar fixed during/after touch drags at 300–430 incl. wide font; launch leaves under reduced motion');
}finally{await browser?.close();await h.close();}
