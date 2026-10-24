// Light redesign evidence (2026-10-25): full-page captures of every screen in light and dark at 390 and 1440, on the built
// Worker with an isolated D1, synthetic data and a synthetic Google Calendar (no real account). Used for the before /
// after comparison and the dark-unchanged check.
// Usage: node tests/light-redesign-capture.browser.mjs <label>   → docs/evidence/light-redesign/<label>/
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seedUx19} from './ux19-seed.mjs';
import {scope,emailScope} from '../lib/calendar/transport.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const label=process.argv[2]??'probe',only=process.argv[3]??'',port=Number(process.env.YONGJU_UI_TEST_PORT??5410),origin=`http://127.0.0.1:${port}`,out=`docs/evidence/light-redesign/${label}`;mkdirSync(out,{recursive:true});
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const shift=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const remote=new Map();
const h=await oidcWorkerFixture({origin,port,bindings:{TRIAL_EXTERNAL_MODE:'read_only',GOOGLE_CALENDAR_CLIENT_ID:'calendar-fixture',GOOGLE_CALENDAR_CLIENT_SECRET:'synthetic-only',GOOGLE_CALENDAR_REDIRECT_URI:origin+'/api/calendar/callback',CALENDAR_TOKEN_KEY:Buffer.alloc(32,9).toString('base64url')},outbound:async(url,options)=>{
 if(url==='https://oauth2.googleapis.com/token'&&new URLSearchParams(options.body).get('client_id')==='calendar-fixture')return Response.json({access_token:'synthetic-calendar',refresh_token:'synthetic-refresh',scope:scope+' '+emailScope});
 if(url==='https://www.googleapis.com/oauth2/v2/userinfo')return Response.json({email:'owner@gmail.com',verified_email:true});
 if(url.startsWith('https://www.googleapis.com/calendar/v3/calendars/')){const u=new URL(url),id=u.pathname.split('/')[6];
  if(options.method==='POST'){const e=JSON.parse(options.body);remote.set(e.id,{...e,etag:'"1"',organizer:{self:true}});return Response.json(remote.get(e.id));}
  return id?(remote.has(id)?Response.json(remote.get(id)):Response.json({error:'gone'},{status:410})):Response.json({items:[...remote.values()]});}
 return null;
}});
const event=async(id,title,day,from,to)=>{const allDay=!from;const r=await h.fetch('/api/calendar/events',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({intent:'manual_create',opId:'seed-'+id,eventId:id,title,allDay,
 start:allDay?day:`${day}T${from}:00+09:00`,end:allDay?shift(day,1):`${day}T${to}:00+09:00`,timeZone:'Asia/Seoul',sendUpdates:'none'})});assert.equal(r.status,201,await r.text());};
let browser;
try{
 assert.equal((await h.login()).status,303);
 const s=await seedUx19(h);
 const begin=await h.fetch('/api/calendar/connect'),state=new URL(begin.headers.get('location')).searchParams.get('state');
 assert.equal((await h.fetch('/api/calendar/callback?code=synthetic&state='+state,{headers:{cookie:h.session()+'; yj_calendar_state='+state}})).status,303);
 await event('auditaaa1','[합성] 진형/충만/송아 대전',today);await event('auditaaa2','[합성] 와인 구매',today);
 await event('auditaaa3','[합성] Team sync',today,'09:30','10:00');await event('auditaaa4','[합성] 특허법인 통화',today,'14:00','15:00');
 await event('auditaaa5','[합성] Lam onboarding',shift(today,2),'10:00','12:00');await event('auditaaa6','[합성] 저녁 약속',shift(today,-3),'19:00','21:00');
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const screens=[
  ['home','/'],['home-tasks','/',async p=>{await p.getByRole('button',{name:'New task'}).first().click();await p.locator('#tasks-title').waitFor();}],
  ['home-menu','/',async p=>{await p.locator('.v2-pj-card .v2-pj-more').first().click();await p.getByRole('menu').waitFor();}],
  ['calendar-month','/calendar?view=month'],['calendar-week','/calendar?view=week'],['calendar-day','/calendar?view=day'],
  ['projects','/projects'],['project-detail',`/projects?id=${s.pat.id}`],['settings','/settings'],['archive','/archive'],['search','/search?q=%ED%95%A9%EC%84%B1'],
  ['weekly','/weekly'],['lam-journal','/lam-journal'],
 ];
 const report={};
 for(const theme of ['light','dark'])for(const w of [390,1440]){
  const c=await browser.newContext({viewport:{width:w,height:w<1024?844:900},isMobile:w<1024,hasTouch:w<1024,deviceScaleFactor:w<1024?2:1});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);
  const p=await c.newPage();
  for(const [name,path,act] of screens){
   if(only&&!only.split(',').includes(name))continue;
   await p.goto(origin+path,{waitUntil:'networkidle'});await p.locator('.yh-launch').waitFor({state:'detached'}).catch(()=>{});
   await p.addStyleTag({content:'*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}.v2-marquee-track{animation:none!important}'});
   await p.waitForTimeout(500);if(act)await act(p);await p.waitForTimeout(250);
   report[`${theme}-${w}-${name}`]=await p.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,h:document.documentElement.scrollHeight}));
   await p.screenshot({path:`${out}/${theme}-${w}-${name}.png`,fullPage:!act});
  }
  await c.close();
 }
 writeFileSync(`${out}/report.json`,JSON.stringify(report,null,1));
 console.log(`light-redesign-capture ${label}: ${Object.keys(report).length} captures`);
}finally{await browser?.close();await h.close?.();}
