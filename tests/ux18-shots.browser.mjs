// UX-18 before/after captures: same seed, same screens, same sizes. `node tests/ux18-shots.browser.mjs before|after`.
// Built Worker, isolated D1, synthetic owner, Chromium emulation (not a real Android device).
import '../scripts/sites-env.mjs';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seedUx18} from './ux18-seed.mjs';
import {createDisplaySettingsMock} from './ux18-contract-mock.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const label=process.argv[2]??'after',port=5381,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const out=`docs/evidence/ux-18/${label}`;mkdirSync(out,{recursive:true});
try{
 await h.login();const s=await seedUx18(h);
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 // After: Codex's /api/display-settings isn't in this branch yet, so the TEST-ONLY contract mock answers when the Worker
 // returns 404 (labelled in the handoff; not evidence of saving).
 const ids=(await (await h.fetch('/api/projects')).json()).items.map(p=>p.id),mock=createDisplaySettingsMock({projectIds:ids});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const shot=async(name,path,width,theme='dark',full=true)=>{
  const c=await browser.newContext({viewport:{width,height:width<1024?844:900},isMobile:width<1024,hasTouch:width<1024,deviceScaleFactor:width<1024?2:1});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  if(label!=='before')await mock.attach(c);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);
  const p=await c.newPage();await p.goto(origin+path,{waitUntil:'networkidle'});await p.waitForTimeout(700);
  await p.screenshot({path:`${out}/${name}-${theme}-${width}.png`,fullPage:full});await c.close();};
 for(const [w,t] of [[360,'dark'],[390,'dark'],[390,'light'],[430,'dark'],[1440,'dark'],[1440,'light']])await shot('home','/',w,t);
 await shot('projects','/projects',390);
 await shot('grants',`/projects?id=${s.pat.id}&pt=grants`,390);await shot('grants',`/projects?id=${s.pat.id}&pt=grants`,1440);
 await shot('mail',`/projects?id=${s.pat.id}&pt=materials`,390);
 await shot('notes',`/projects?id=${s.pat.id}&pt=records`,390);
 await shot('calendar','/calendar',390,'dark',false);await shot('calendar','/calendar',1440,'dark',false);await shot('calendar','/calendar',390,'light',false);
 await shot('lam',`/projects?id=${s.lam.id}&pt=learning`,390);
 console.log('captured',out);
}finally{await browser?.close();await h.close();}
