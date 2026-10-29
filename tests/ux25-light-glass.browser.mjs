// UX-25 light "glass room" (2026-10-29): captures the main screens in light at 360/390/430/1440 and dark at 390/1440 on the
// built Worker with an isolated D1, synthetic data and a synthetic Google Calendar (no real account), then checks the
// light layout: no horizontal scroll, bottom bar targets, blur limited to a few surfaces, opaque reading panels, and
// opaque panels without blur under prefers-reduced-transparency.
// Usage: node tests/ux25-light-glass.browser.mjs <label> [screen,...]   → docs/evidence/ux-25-light-glass/<label>/
// The label "after" also runs the assertions; any other label only captures (used for the before set).
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seedUx19} from './ux19-seed.mjs';
import {scope,emailScope} from '../lib/calendar/transport.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const label=process.argv[2]??'probe',only=process.argv[3]??'',check=label==='after',port=Number(process.env.YONGJU_UI_TEST_PORT??5435),origin=`http://127.0.0.1:${port}`,out=`docs/evidence/ux-25-light-glass/${label}`;mkdirSync(out,{recursive:true});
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
// rgba alpha of a computed colour ("rgb(…)" = 1).
const alpha=c=>{const m=/rgba?\(([^)]+)\)/.exec(c);if(!m)return c==='transparent'?0:1;const p=m[1].split(/[\s,/]+/).filter(Boolean);return p.length>3?Number(p[3]):1;};
let browser;
try{
 assert.equal((await h.login()).status,303);
 const s=await seedUx19(h);
 const long=await h.fetch('/api/library',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind:'other',title:'[합성] 주간 브리핑 — 일정·할 일·메일 요약과 다음 주 준비 사항',receivedOn:today,
  body:'[합성] 이번 주 요약입니다. 긴 문단이 화면 너비에 맞게 줄바꿈되고 유리 패널 위에서도 편하게 읽혀야 합니다. 일정과 할 일, 메일 요약을 한 번에 확인합니다.\n\n| 항목 | 상태 | 메모 |\n|---|---|---|\n| 특허 출원 | 진행 중 | 비용 청구서 확인 필요 |\n| Online meeting | 예정 | 참석자 확인 요청 |\n| Lam onboarding | 준비 | 체크리스트 검토 |\n\n- 첫째 할 일\n- 둘째 할 일'})}).then(r=>r.json());
 const begin=await h.fetch('/api/calendar/connect'),state=new URL(begin.headers.get('location')).searchParams.get('state');
 assert.equal((await h.fetch('/api/calendar/callback?code=synthetic&state='+state,{headers:{cookie:h.session()+'; yj_calendar_state='+state}})).status,303);
 await event('paneaaa1','[합성] 진형/충만/송아 대전',today);await event('paneaaa2','[합성] Team sync',today,'09:30','10:00');
 await event('paneaaa3','[합성] 특허법인 통화',today,'14:00','15:00');await event('paneaaa4','[합성] Lam onboarding',shift(today,2),'10:00','12:00');
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const screens=[
  ['home','/'],['calendar-month','/calendar?view=month'],['calendar-week','/calendar?view=week'],['projects','/projects'],
  ['project-detail',`/projects?id=${s.pat.id}`],['library-detail',`/library/${long.item.id}`],['weekly','/weekly'],['lam-journal','/lam-journal'],
  ['settings','/settings'],['search','/search?q=%ED%95%A9%EC%84%B1'],['archive','/archive'],
 ];
 const runs=[['light',360],['light',390],['light',430],['light',1440],['dark',390],['dark',1440]];
 const report={};
 const open=async(theme,w,extra)=>{
  const c=await browser.newContext({viewport:{width:w,height:w<1024?844:900},isMobile:w<1024,hasTouch:w<1024,deviceScaleFactor:w<1024?2:1});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);
  const p=await c.newPage();
  if(extra)await extra(p);
  return {c,p};
 };
 const go=async(p,path)=>{
  await p.goto(origin+path,{waitUntil:'networkidle'});await p.locator('.yh-launch').waitFor({state:'detached'}).catch(()=>{});
  await p.addStyleTag({content:'*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}.v2-marquee-track{animation:none!important}'});
  await p.waitForTimeout(500);
 };
 // Surfaces the glass rules touch, with their computed fill, border and blur.
 const probe=p=>p.evaluate(()=>{
  const sel='.v2-panel,.v2-list,.v2-today-list,.v2-disc,.v2-focus,.v2-lam-block,.v2-mail-msg,.v2-tinted,.v2-pj-card,.v2-project-card,.v2-sidebar,.v2-tabs,.v2-tabs::before,.v2-project-tabs,.v2-settings-tabs,.v2-weekly-card,.v2-glass-read,.v2-rich';
  const els=[...document.querySelectorAll(sel.replace(',.v2-tabs::before',''))].filter(e=>e.getClientRects().length);
  const blurred=[...document.querySelectorAll('.v2-root *')].filter(e=>e.getClientRects().length).filter(e=>{const cs=getComputedStyle(e);return (cs.backdropFilter&&cs.backdropFilter!=='none')||(cs.webkitBackdropFilter&&cs.webkitBackdropFilter!=='none');});
  const before=getComputedStyle(document.querySelector('.v2-tabs'),'::before').backdropFilter;
  // A blurred box is a containing block for fixed descendants, so nothing fixed (toasts, notices) may sit inside one.
  const fixedInBlur=blurred.filter(b=>[...b.querySelectorAll('*')].some(d=>getComputedStyle(d).position==='fixed')).length;
  const textBlur=[...document.querySelectorAll('.v2-root :is(h1,h2,h3,p,span,a,button,li,svg)')].filter(e=>/blur/.test(getComputedStyle(e).filter)).length;
  return {
   overflow:document.documentElement.scrollWidth>innerWidth,h:document.documentElement.scrollHeight,
   rootBg:getComputedStyle(document.querySelector('.v2-root')).backgroundImage.slice(0,40),
   surfaces:els.map(e=>({c:e.className.toString().split(' ').slice(0,2).join('.'),bg:getComputedStyle(e).backgroundColor,bf:getComputedStyle(e).backdropFilter})),
   blurred:blurred.map(e=>e.className.toString().split(' ')[0]),tabsBefore:before,textBlur,fixedInBlur,
   tabTargets:[...document.querySelectorAll('.v2-tab')].filter(e=>e.getClientRects().length).map(e=>Math.round(e.getBoundingClientRect().height)),
  };
 });
 for(const [theme,w] of runs){
  const {c,p}=await open(theme,w);
  for(const [name,path] of screens){
   if(only&&!only.split(',').includes(name))continue;
   await go(p,path);
   const r=report[`${theme}-${w}-${name}`]=await probe(p);
   await p.screenshot({path:`${out}/${theme}-${w}-${name}.png`,fullPage:true});
   if(w<1024&&['home','library-detail','project-detail'].includes(name))await p.screenshot({path:`${out}/${theme}-${w}-${name}-first.png`});
   if(check&&theme==='light'){
    assert.equal(r.overflow,false,`${name} ${w}: horizontal scroll`);
    assert.match(r.rootBg,/gradient/,`${name} ${w}: room background`);
    assert.equal(r.textBlur,0,`${name} ${w}: text is blurred`);
    assert.equal(r.fixedInBlur,0,`${name} ${w}: fixed element inside a blurred panel`);
    // Blur stays on a handful of large surfaces (bar, sidebar, sticky tabs, top-level panels), never on every card.
    assert.ok(r.blurred.length<=10,`${name} ${w}: ${r.blurred.length} blurred elements ${r.blurred}`);
    if(w<1024)for(const t of r.tabTargets)assert.ok(t>=44,`${name} ${w}: tab ${t}px`);
    for(const sfc of r.surfaces.filter(x=>/v2-mail-msg|v2-lam-block|v2-glass-read/.test(x.c)))assert.ok(alpha(sfc.bg)>=.9,`${name} ${w}: reading panel ${sfc.c} ${sfc.bg}`);
   }
  }
  await c.close();
 }
 if(check){
  // Reduced transparency: every glass surface is opaque and nothing is blurred.
  const cdp=async p=>{const s=await p.context().newCDPSession(p);await s.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]});};
  const {c,p}=await open('light',390,cdp);
  for(const path of ['/',`/library/${long.item.id}`,`/projects?id=${s.pat.id}`]){
   await go(p,path);const r=await probe(p);
   assert.equal(r.blurred.length,0,`reduced transparency ${path}: blurred ${r.blurred}`);
   assert.equal(r.tabsBefore,'none');
   for(const sfc of r.surfaces.filter(x=>!/v2-weekly-card|v2-tinted|v2-project-tabs|v2-settings-tabs/.test(x.c)))assert.equal(alpha(sfc.bg),1,`reduced transparency ${path}: ${sfc.c} ${sfc.bg}`);
   report[`reduced-${path}`]=r;
  }
  await p.screenshot({path:`${out}/light-390-reduced-transparency.png`,fullPage:true});
  await c.close();
  // Theme switch: light → dark → light in one page keeps the layout and swaps the background.
  const t=await open('light',390);
  await go(t.p,'/');
  const bgLight=await t.p.evaluate(()=>getComputedStyle(document.querySelector('.v2-root')).backgroundColor);
  await t.p.evaluate(()=>{document.documentElement.dataset.theme='dark';});
  const bgDark=await t.p.evaluate(()=>getComputedStyle(document.querySelector('.v2-root')).backgroundColor);
  await t.p.evaluate(()=>{document.documentElement.dataset.theme='light';});
  assert.notEqual(bgLight,bgDark);
  assert.equal(await t.p.evaluate(()=>getComputedStyle(document.querySelector('.v2-root')).backgroundColor),bgLight);
  await t.c.close();
 }
 writeFileSync(`${out}/report.json`,JSON.stringify(report,null,1));
 console.log(`ux25-light-glass ${label}: ${Object.keys(report).length} captures${check?', checks passed':''}`);
}finally{await browser?.close();await h.close?.();}
