// UX-20: installed-app identity = Curlio. Manifest/iOS name, the four Moment-mark icons, and the start screen (Moment mark +
// "Curlio", "Moment Lab" at the foot) with its intro → waiting motion, in dark, Light browser tab and reduced motion.
// Built Worker + isolated D1 + synthetic owner + installed Chrome (emulation, not a real Android/iOS install). Home's first
// data request is held by Playwright routing only to keep the start screen up long enough to sample it.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=Number(process.env.YONGJU_UI_TEST_PORT??5394),origin=`http://127.0.0.1:${port}`,out='docs/evidence/ux-20';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port});let browser;
try{
 assert.equal((await h.login()).status,303);
 // 1. Install identity.
 const manifest=await (await h.fetch('/manifest.webmanifest')).json();
 assert.equal(manifest.name,'Curlio');assert.equal(manifest.short_name,'Curlio');assert.equal(manifest.background_color,'#141A2E');
 for(const icon of manifest.icons){const r=await h.fetch(icon.src);assert.equal(r.status,200,icon.src);
  assert.deepEqual(Buffer.from(await r.arrayBuffer()),readFileSync(new URL(`../public${icon.src}`,import.meta.url)),'served icon = repository Moment icon '+icon.src);}
 const shell=await (await h.fetch('/')).text();
 assert.ok(shell.includes('<title>Curlio</title>'),'document title');assert.match(shell,/<meta name="apple-mobile-web-app-title" content="Curlio"/,'iOS home-screen name');
 assert.ok(shell.includes('yh-launch')&&shell.includes('yh-moment')&&shell.includes('Moment Lab'),'start screen in the first HTML');
 assert.ok(shell.indexOf('@keyframes curlio-settle')>0&&shell.indexOf('@keyframes curlio-settle')<shell.indexOf('</head>'),'start motion is in the pre-paint style');

 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const ctx=async({theme='dark',reduce=false}={})=>{const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:reduce?'reduce':'no-preference'});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);return c;};
 const sample=p=>p.evaluate(()=>{const l=document.querySelector('.yh-launch'),k=l.querySelector('.yh-launch-lockup').getBoundingClientRect(),f=l.querySelector('.yh-launch-foot').getBoundingClientRect();
  const st=s=>getComputedStyle(l.querySelector(s));
  return {bg:getComputedStyle(l).backgroundColor,html:getComputedStyle(document.documentElement).backgroundColor,accent:st('.yh-moment-ring').stroke,
   cx:Math.abs((k.left+k.right)/2-innerWidth/2),cy:Math.abs((k.top+k.bottom)/2-innerHeight/2),footGap:innerHeight-f.bottom,
   word:+st('.yh-launch-word').opacity,foot:+st('.yh-launch-foot').opacity,wait:+st('.yh-launch-wait').opacity,orbit:st('.yh-moment-orbit').transform,
   anims:document.getAnimations().filter(a=>a.playState==='running').length,names:[st('.yh-moment').animationName,st('.yh-moment-orbit').animationName].join('|'),yIcons:l.querySelectorAll('.yh-icon').length};});
 const cases=[{theme:'dark'},{theme:'light'},{theme:'dark',reduce:true}];
 for(const c of cases){const name=`${c.theme}${c.reduce?'-reduced':''}`,context=await ctx(c),p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  let release;const gate=new Promise(r=>{release=r;});await p.route('**/api/life?view=home',async r=>{await gate;await r.continue();});
  // A phone gets Home's code late: hold it 1.2 s so its loading step remounts the start screen after the name has risen.
  await p.route('**/home-screen-*.js',async r=>{await new Promise(z=>setTimeout(z,1200));await r.continue();});
  await p.goto(origin+'/',{waitUntil:'domcontentloaded'});await p.getByRole('status',{name:'Opening Curlio'}).waitFor();
  if(!c.reduce){const first=await p.evaluate(()=>{const as=document.getAnimations();as.forEach(a=>{a.pause();a.currentTime=0;});
   const r=document.querySelector('.yh-launch .yh-moment').getBoundingClientRect(),o={w:r.width,cx:Math.abs((r.left+r.right)/2-innerWidth/2),cy:Math.abs((r.top+r.bottom)/2-innerHeight/2),word:+getComputedStyle(document.querySelector('.yh-launch-word')).opacity};return o;});
   await p.screenshot({path:`${out}/start-${name}-first-frame.png`});await p.evaluate(()=>document.getAnimations().forEach(a=>a.play()));
   assert.ok(Math.abs(first.w-77)<=1&&first.cx<=1&&first.cy<=1&&first.word===0,'first frame = the splash: mark alone, centred, ~77px '+JSON.stringify(first));}
  // Home's loading steps mount the start screen again; the motion must continue, never restart (user report after deploy).
  const watch=p.evaluate(()=>new Promise(done=>{const seen=new WeakSet();let copies=0,wordDrop=0,markRegrow=0,wordUp=false,markIn=false;const t0=performance.now();
   const tick=()=>{const l=document.querySelector('.yh-launch');if(l){if(!seen.has(l)){seen.add(l);copies++;}
    const w=+getComputedStyle(l.querySelector('.yh-launch-word')).opacity,m=l.querySelector('.yh-moment').getBoundingClientRect().width;
    if(w>=.95)wordUp=true;else if(wordUp)wordDrop++;if(m<=45)markIn=true;else if(markIn)markRegrow++;}
    if(performance.now()-t0<3500)requestAnimationFrame(tick);else done({copies,wordDrop,markRegrow,wordUp,markIn});};tick();}));watch.catch(()=>{});
  await p.waitForTimeout(1500);const intro=await sample(p);await p.screenshot({path:`${out}/start-${name}-intro.png`});
  await p.waitForTimeout(1300);const wait=await sample(p);await p.screenshot({path:`${out}/start-${name}-waiting.png`});
  const tag=`${name} ${JSON.stringify({intro,wait})}`;
  assert.equal(intro.yIcons,0,'no Y icon: '+tag);assert.ok(intro.cx<=1&&intro.cy<=1,'lockup at the true centre: '+tag);assert.ok(Math.abs(intro.footGap-72)<=1,'Moment Lab 72px above the bottom: '+tag);
  assert.equal(intro.bg,intro.html,'start screen in the page colour: '+tag);assert.equal(intro.bg,c.theme==='dark'?'rgb(20, 26, 46)':'rgb(242, 242, 239)',tag);
  assert.equal(intro.accent,c.theme==='dark'?'rgb(227, 154, 91)':'rgb(196, 99, 58)','mark colour: '+tag);
  assert.ok(intro.word>=0.95,'name has risen: '+tag);assert.ok(intro.foot>=0.95,'Moment Lab has risen: '+tag);assert.equal(intro.wait,0,'no waiting line during the intro: '+tag);
  if(!c.reduce)assert.equal(intro.names,'curlio-settle|curlio-turn, curlio-spin','mark starts as the splash and turns into place: '+tag);
  assert.ok(wait.wait>=0.5,'waiting line shown while Home still loads: '+tag);
  if(c.reduce){assert.equal(wait.orbit,'none','reduced motion: the mark stays still: '+tag);}
  else{assert.notEqual(wait.orbit,'none','the mark orbits while waiting: '+tag);assert.ok(wait.anims>=1,'waiting loop running: '+tag);}
  const cont=await watch;assert.ok(cont.copies>=2,'the test sees a later loading step mount the start screen again: '+JSON.stringify(cont));
  assert.ok(cont.wordUp&&cont.markIn&&cont.wordDrop===0&&cont.markRegrow===0,'motion continues across copies, never restarts: '+name+' '+JSON.stringify(cont));
  release();await p.locator('#pj-h').waitFor();await p.locator('.yh-launch').waitFor({state:'detached'});
  assert.deepEqual(errors,[],name);await context.close();}
 console.log('PASS: UX-20 Curlio manifest/iOS name/title, Moment-mark icons served, start screen centred with Moment Lab foot, splash-matched mark turns into place, name/foot rise → waiting (only the mark turns + "Just a moment"), one timeline across remounted copies, dark / Light tab / reduced motion, then Home');
}finally{await browser?.close();await h.close();}
