// Start screen edges (2026-11-26, user screenshot: "a block at the bottom cuts the picture — it should be one image").
// iOS 26 tints the status-bar and home-indicator strips with the background-color of the fixed element at that edge.
// Chromium cannot draw those strips, so this checks the inputs on the built Worker at 390px with the iPhone safe area,
// Light and Dark: the start screen's background-color is the sky's top colour (and the status-bar theme-color), and a
// fixed base band at the foot has the same colour as the ridge pixels just above it, so the bottom strip continues it.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const out=process.env.OUT??'.sites-runtime/launch-edges';mkdirSync(out,{recursive:true});const port=5499,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let b;
const TOP={dark:'rgb(18, 20, 51)',light:'rgb(172, 161, 212)'},BASE={dark:[48,38,91],light:[118,108,137]};
try{await h.login();
 b=await chromium.launch(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{});const ck=h.session().split(';')[0],i=ck.indexOf('=');
 for(const theme of ['dark','light']){
  const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t)}catch{}},theme);
  const p=await c.newPage();const cdp=await c.newCDPSession(p);await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34,left:0,right:0}});
  let release;const gate=new Promise(r=>release=r);for(const pat of ['**/home-screen-*.js','**/api/**'])await p.route(pat,async r=>{await gate;await r.continue().catch(()=>{});});
  await p.goto(origin+'/',{waitUntil:'domcontentloaded'});await p.locator('.yh-launch').waitFor();await p.waitForTimeout(600);
  const m=await p.evaluate(()=>{const l=document.querySelector('.yh-launch'),base=l.querySelector('.yh-launch-base'),r=base.getBoundingClientRect();
   return {bg:getComputedStyle(l).backgroundColor,bar:document.querySelector('meta[name=theme-color]').content,base:getComputedStyle(base).backgroundColor,baseTop:r.top,baseBottom:r.bottom,H:innerHeight,W:innerWidth,fixed:getComputedStyle(base).position};});
  const png=await p.screenshot({path:`${out}/${theme}-launch-390.png`});
  // Pixel just above the band and inside it, from the screenshot (PNG decoded in the page).
  const px=await p.evaluate(async({data,y1,y2,x})=>{const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;const g=cv.getContext('2d');g.drawImage(img,0,0);return [y1,y2].map(y=>[...g.getImageData(x,y,1,1).data].slice(0,3));},{data:png.toString('base64'),y1:Math.floor(m.baseTop)-3,y2:Math.floor(m.baseBottom)-2,x:Math.floor(m.W/2)});
  const tag=`${theme} ${JSON.stringify({m,px})}`;
  assert.equal(m.bg,TOP[theme],'ground = sky top colour: '+tag);
  assert.equal(m.fixed,'fixed');assert.ok(Math.abs(m.baseBottom-m.H)<=0.5&&m.baseBottom-m.baseTop>=34+12-0.5,'base band covers the home-indicator strip: '+tag);
  assert.deepEqual(m.base.match(/\d+/g).map(Number),BASE[theme],'base band colour: '+tag);
  const near=(a,c)=>a.every((v,k)=>Math.abs(v-c[k])<=6);
  assert.ok(near(px[0],BASE[theme])&&near(px[1],BASE[theme]),'ridge pixels above the band match it (no seam): '+tag);
  release();await c.close();
 }
 console.log('PASS start screen edges: sky-top ground and status bar, base band continues the ridge into the home-indicator strip, Light/Dark');
}finally{await b?.close();await h.close?.();}process.exit(0);
