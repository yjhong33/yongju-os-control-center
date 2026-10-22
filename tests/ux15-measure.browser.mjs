// UX-15 measurement (not a pass/fail test): runs the same steps on any build so before/after numbers are comparable.
// Built Worker, isolated D1, synthetic owner, installed Chrome. Emulates a mid-range phone: 390×844, touch, 4× CPU
// slowdown and 100 ms extra network latency. Writes .sites-runtime/ux15/measure-<label>.json and launch frames.
// Usage: node tests/ux15-measure.browser.mjs <label>
import '../scripts/sites-env.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seedUx15} from './ux15-seed.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const label=process.argv[2]??'run',out='.sites-runtime/ux15',frames=`${out}/frames-${label}`;mkdirSync(frames,{recursive:true});
const port=5361,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;const result={label,at:new Date().toISOString(),runs:[]};
// Records each visible state change of the start sequence, once per animation frame, from the first script on the page.
const probe=`(()=>{const log=[];window.__ux15={log,longtasks:[],shifts:[]};let last='';
 const state=()=>{const d=document,h=d.documentElement,b=d.body;const bg=getComputedStyle(h).backgroundColor;
  const s=[bg,b&&getComputedStyle(b).backgroundColor,d.querySelector('.yh-launch')?'launch':'',d.querySelector('.v2-tabs')?'shell':'',d.querySelector('.v2-home-head')?'home':'',d.querySelector('[data-private-shell-loading]')?'loading':'',d.querySelectorAll('.yh-brand-mark,.yh-launch-mark,.v2-brand-mark').length+'marks'].join('|');
  if(s!==last){last=s;log.push({t:Math.round(performance.now()),s});}requestAnimationFrame(state);};requestAnimationFrame(state);
 try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__ux15.longtasks.push({t:Math.round(e.startTime),d:Math.round(e.duration)});}).observe({type:'longtask',buffered:true});}catch{}
 try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__ux15.shifts.push({t:Math.round(e.startTime),v:+e.value.toFixed(4)});}).observe({type:'layout-shift',buffered:true});}catch{}
})();`;
try{
 await h.login();const seeded=await seedUx15(h);
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 for(const theme of ['dark','light']){
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await context.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  if(theme==='light')await context.addInitScript(()=>{try{localStorage.setItem('yj-theme','light');}catch{}});
  await context.addInitScript(probe);
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const cdp=await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:100,downloadThroughput:-1,uploadThroughput:-1});
  // Screencast the start sequence (each painted frame) so a white or repeated launch screen is visible.
  let shot=0;const shots=[];cdp.on('Page.screencastFrame',async f=>{shot++;if(shot<=40){const name=`${frames}/${theme}-${String(shot).padStart(2,'0')}.jpg`;writeFileSync(name,Buffer.from(f.data,'base64'));shots.push({n:shot,t:f.metadata.timestamp});}await cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{});});
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:50,everyNthFrame:1});
  const t0=Date.now();
  await page.goto(origin+'/',{waitUntil:'commit'});
  await page.locator('.v2-home-head').waitFor({timeout:60000});
  const homeVisibleWall=Date.now()-t0;
  await page.waitForTimeout(1500);
  await cdp.send('Page.stopScreencast');
  const nav=await page.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0],p=Object.fromEntries(performance.getEntriesByType('paint').map(e=>[e.name,Math.round(e.startTime)]));
   const api=performance.getEntriesByType('resource').filter(e=>e.name.includes('/api/')).map(e=>({url:new URL(e.name).pathname+new URL(e.name).search,start:Math.round(e.startTime),end:Math.round(e.responseEnd)}));
   const js=performance.getEntriesByType('resource').filter(e=>/\.js(\?|$)/.test(e.name));
   return {ttfb:Math.round(n.responseStart),domContentLoaded:Math.round(n.domContentLoadedEventEnd),load:Math.round(n.loadEventEnd),...p,api,jsCount:js.length,jsBytes:js.reduce((s,e)=>s+(e.encodedBodySize||0),0),probe:window.__ux15};});
  const homeAt=nav.probe.log.find(x=>x.s.includes('|home'))?.t??null;
  const tbt=nav.probe.longtasks.reduce((s,x)=>s+Math.max(0,x.d-50),0);
  const lastLong=nav.probe.longtasks.filter(x=>homeAt!==null&&x.t>=homeAt-1).reduce((m,x)=>Math.max(m,x.t+x.d),homeAt??0);
  const dup=Object.entries(nav.api.reduce((m,x)=>(m[x.url]=(m[x.url]??0)+1,m),{})).filter(([,n])=>n>1);
  const launch={theme,homeVisibleWall,ttfb:nav.ttfb,fcp:nav['first-contentful-paint']??null,homeAt,interactiveAt:lastLong,tbt,cls:+nav.probe.shifts.reduce((s,x)=>s+x.v,0).toFixed(4),
   states:nav.probe.log,api:nav.api,duplicateApi:dup,jsCount:nav.jsCount,jsKB:Math.round(nav.jsBytes/1024),screencastFrames:shots.length,errors};
  // Scroll: a touch fling down and back up on Home, with frame gaps, long tasks and DOM mutations during the gesture.
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  await page.evaluate(()=>{window.__scroll={gaps:[],mut:0,long:[]};let p=performance.now(),on=true;const f=t=>{window.__scroll.gaps.push(t-p);p=t;if(on)requestAnimationFrame(f);};requestAnimationFrame(f);window.__stopScroll=()=>{on=false;};
   new MutationObserver(l=>{window.__scroll.mut+=l.length;}).observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});
   try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__scroll.long.push(Math.round(e.duration));}).observe({type:'longtask'});}catch{}});
  await cdp.send('Input.synthesizeScrollGesture',{x:195,y:600,yDistance:-1400,speed:2400,gestureSourceType:'touch'});
  await cdp.send('Input.synthesizeScrollGesture',{x:195,y:300,yDistance:1400,speed:2400,gestureSourceType:'touch'});
  const scroll=await page.evaluate(()=>{window.__stopScroll();const g=window.__scroll.gaps.slice(1);const sorted=[...g].sort((a,b)=>a-b);
   return {frames:g.length,over33ms:g.filter(x=>x>33.4).length,p95:Math.round(sorted[Math.floor(sorted.length*.95)]??0),max:Math.round(sorted.at(-1)??0),domMutations:window.__scroll.mut,longTasks:window.__scroll.long};});
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
  // Horizontal drags: on plain content (date header), on a list, and on the project area. Page and bar must not move.
  const geo=()=>page.evaluate(()=>{const d=document.documentElement,vv=visualViewport,bar=document.querySelector('.v2-tabs')?.getBoundingClientRect();
   const out=[...document.querySelectorAll('.v2-root *')].filter(e=>{const r=e.getBoundingClientRect();if(r.width===0||r.right<=innerWidth+1)return false;for(let a=e.parentElement;a;a=a.parentElement){const o=getComputedStyle(a);if(/(auto|scroll|hidden|clip)/.test(o.overflowX))return false;}return true;}).length;
   return {scrollX,scrollWidth:d.scrollWidth,clientWidth:d.clientWidth,bodyScrollWidth:document.body.scrollWidth,vvLeft:Math.round(vv.offsetLeft),scale:+vv.scale.toFixed(3),barLeft:Math.round(bar.left),barRight:Math.round(bar.right),sticking:out};});
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
  const drags={};
  for(const [name,sel] of [['header','.v2-home-head'],['attention','.v2-role-attention'],['projects','.v2-role-project']]){
   const el=page.locator(sel).first();await el.scrollIntoViewIfNeeded();const b=await el.boundingBox();if(!b){drags[name]=null;continue;}
   const y=Math.round(b.y+Math.min(b.height-10,40)),during=[];
   for(const dir of [-1,1]){const x0=dir<0?320:70;await touch('touchStart',x0,y);for(let n=1;n<=8;n++){await touch('touchMove',x0+dir*n*30,y);during.push(await geo());}await touch('touchEnd');}
   await page.waitForTimeout(400);
   drags[name]={duringMaxScrollX:Math.max(...during.map(g=>Math.abs(g.scrollX))),duringMaxWidth:Math.max(...during.map(g=>g.scrollWidth)),duringMaxVvLeft:Math.max(...during.map(g=>Math.abs(g.vvLeft))),duringBarShift:Math.max(...during.map(g=>Math.abs(g.barLeft-during[0].barLeft))),after:await geo()};
  }
  // Tab switch: Home → Projects → Home, time from tap to the next screen's content.
  const tabTime=async(name,ready)=>{const s=Date.now();await page.locator('.v2-tabs').getByRole('link',{name,exact:true}).click();await page.locator(ready).first().waitFor();return Date.now()-s;};
  const tabs={toProjects:await tabTime('Projects','.v2-pj-card, [role="tablist"], .v2-project-list, main h1'),toHome:await tabTime('Home','.v2-home-head')};
  await page.screenshot({path:`${out}/home-${label}-${theme}.png`});
  result.runs.push({...launch,scroll,drags,tabs});await context.close();
  console.log(theme,JSON.stringify({homeVisibleWall,fcp:launch.fcp,homeAt:launch.homeAt,interactiveAt:launch.interactiveAt,tbt,cls:launch.cls,api:nav.api.length,dup:dup.length,scroll,tabs}));
 }
 result.seeded={projects:['none','one','many'].map(k=>seeded[k].title)};
 writeFileSync(`${out}/measure-${label}.json`,JSON.stringify(result,null,1));console.log('wrote',`${out}/measure-${label}.json`);
}finally{await browser?.close();await h.close();}
