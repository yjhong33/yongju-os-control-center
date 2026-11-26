// 새 프로젝트 tile at the foot of the Projects grid (2026-11-26, user: "새 프로젝트 누르면 상단으로 이동"): tapping it opens
// the new-project flow at the top and brings the page there, also from far down a long list and with reduced motion.
// Built Worker, isolated D1, synthetic owner, 390px touch.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const out=process.env.OUT??'.sites-runtime/new-project-scroll';mkdirSync(out,{recursive:true});const port=5503,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let b;
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});return r.json().catch(()=>null);};
try{await h.login();for(let k=0;k<12;k++)await api('/api/life','POST',{type:'project',title:'프로젝트 '+(k+1)});
 b=await chromium.launch(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{});const ck=h.session().split(';')[0],i=ck.indexOf('=');
 for(const reducedMotion of ['no-preference','reduce']){
  const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion});
  await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  const p=await c.newPage();await p.goto(origin+'/projects');const tile=p.locator('.v2-project-add');await tile.waitFor();
  await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await tile.scrollIntoViewIfNeeded();await p.waitForTimeout(300);
  const before=await p.evaluate(()=>scrollY);assert.ok(before>300,`starts far down (${before})`);
  await tile.tap();await p.waitForTimeout(1000);
  const after=await p.evaluate(()=>{const f=document.querySelector('.v2-page-head + *');const r=f?.getBoundingClientRect();return {y:scrollY,flowTop:r&&Math.round(r.top),flowVisible:Boolean(r&&r.top<innerHeight&&r.bottom>0)};});
  assert.equal(after.y,0,`back at the top (${reducedMotion}): ${JSON.stringify(after)}`);assert.ok(after.flowVisible,'the new-project flow is in view');
  await p.screenshot({path:`${out}/${reducedMotion}-after-tap.png`});
  await c.close();
 }
 console.log('PASS 새 프로젝트 tile: opens the flow and returns to the top (smooth and reduced motion)');
}finally{await b?.close();await h.close?.();}process.exit(0);
