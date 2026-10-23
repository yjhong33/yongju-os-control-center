// UX-09 mobile density. Built Worker, isolated D1, synthetic owner (tests/ux09-seed.mjs). REAL = this Worker's actual
// API answer; MOCK = Playwright request mock in the shape of docs/contracts/ux-09-frontend.md, used only where the backend
// needs external auth (weather provider, Calendar create). Patent reviews and mail fields use real app APIs and isolated D1. Touch gestures are Chromium CDP touch events (emulation), not a real phone.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seed,today,shift,LONG_PROJECT,LONG_URL} from './ux09-seed.mjs';
import {metadataStatement} from '../lib/gmail/message-metadata.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=Number(process.env.YONGJU_UI_TEST_PORT??5262),origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const out=process.env.UX09_OUT??'.sites-runtime/ux09-test';mkdirSync(out,{recursive:true});
try{
 assert.equal((await h.login()).status,303);const {pat,lam,d5,owner}=await seed(h);
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const ctx=async(opts,theme='light')=>{const c=await browser.newContext(opts);await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);return c;};
 const c=await ctx({viewport:{width:390,height:664},isMobile:true,hasTouch:true});const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const cdp=await c.newCDPSession(p);
 const swipe=async(x1,y1,x2,y2)=>{const pt=(x,y)=>[{x,y,id:1}];await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pt(x1,y1)});
  for(let k=1;k<=6;k++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pt(x1+(x2-x1)*k/6,y1+(y2-y1)*k/6)});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(250);};

 // 1. Bottom navigation: English labels, slimmer bar, one safe-area padding, 44px+ targets, last content not hidden.
 await p.goto(origin+'/');const nav=p.getByRole('navigation',{name:'Main'}).last();await nav.getByRole('link',{name:'Home'}).waitFor();
 assert.deepEqual((await nav.getByRole('link').allInnerTexts()).map(t=>t.trim()),['Home','Calendar','Projects','Settings']);
 await p.getByRole('heading',{name:/Needs Attention/}).waitFor();await p.waitForFunction(()=>getComputedStyle(document.querySelector('nav.v2-tabs')).paddingBottom==='5px');
 const bar=await p.locator('nav.v2-tabs').evaluate(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return {h:r.height,pb:s.paddingBottom,gap:innerHeight-r.bottom,radius:parseFloat(s.borderTopLeftRadius),tabs:[...e.querySelectorAll('.v2-tab')].map(t=>t.getBoundingClientRect()).map(r=>[r.width,r.height])};});
 // UX-10 floating bar: 5+48+5 (+1px hairline each side), 8px above the bottom edge; the safe-area inset is added once, outside the bar.
 assert.ok(bar.h<=60,'bar height '+bar.h);assert.equal(bar.pb,'5px','single padding (safe area 0 in emulation)');assert.ok(Math.abs(bar.gap-8)<=1,'floats 8px above the edge: '+bar.gap);assert.ok(bar.radius>=24,'rounded bar '+bar.radius);assert.ok(bar.tabs.every(([w,hh])=>w>=44&&hh>=44),'44px tabs');
 const clear=await p.evaluate(()=>{scrollTo(0,document.body.scrollHeight);const last=[...document.querySelectorAll('.v2-content > *')].pop().getBoundingClientRect(),top=document.querySelector('nav.v2-tabs').getBoundingClientRect().top;return top-last.bottom;});
 assert.ok(clear>=0,'last content clears the bar by '+clear);

 // 2. Home first screen (390×664 ≈ iPhone Safari with toolbars). UX-15 order Today → Next actions → Needs Attention: the
 //    Today and Next actions headings are visible; Needs Attention follows further down (its list is checked below).
 for(const [w,hh] of [[360,640],[390,664],[430,740]]){await p.setViewportSize({width:w,height:hh});await p.goto(origin+'/');await p.getByRole('heading',{name:/Next Actions/}).waitFor();await p.waitForTimeout(400);
  const r=await p.evaluate(()=>{const head=document.getElementById('pj-h'),first=document.getElementById('agenda-h'),barTop=document.querySelector('nav.v2-tabs').getBoundingClientRect().top;return {head:head.getBoundingClientRect().bottom,first:first.getBoundingClientRect().bottom,barTop};});
  assert.ok(r.head<=r.barTop&&r.first<=r.barTop,`${w}×${hh}: Today/Next actions ${Math.round(r.head)}/${Math.round(r.first)} vs bar ${Math.round(r.barTop)}`);
  if(w===390)await p.screenshot({path:`${out}/home-first-390x664.png`});}
 assert.equal(await p.getByRole('heading',{name:/이번 주 도착|This week’s arrivals/}).count(),0);
 // UX-19 (MAIL-CONFIRM): the heading reads "N to confirm · M total"; both numbers are the server's attention summary.
 const [,open,total]=(await p.locator('#new-h .v2-sec-count').innerText()).match(/(\d+) to confirm · (\d+) total/).map(Number);assert.ok(total>3,'seeded arrivals '+total);
 const summary=(await (await h.fetch('/api/library?view=attention')).json()).summary;assert.deepEqual({open,total},{open:summary.unconfirmed,total:summary.total},'count = server summary');
 const more=p.getByRole('button',{name:`Show ${total-3} more`});assert.equal(await p.locator('#must-list .v2-row').count(),3);await more.click();
 assert.equal(await p.locator('#must-list .v2-row').count(),total);assert.equal(await p.locator('#must-list .v2-row .v2-arrival-btn').count(),open,'rows still to confirm = N');assert.equal(await p.getByRole('button',{name:'Show less'}).getAttribute('aria-expanded'),'true');
 // Weather MOCK (provider data): the line has no provider name; the CC BY credit is in the details.
 await p.route('**/api/weather',r=>r.fulfill({json:{ok:true,state:'fresh',location:{label:'화성시'},data:{temperature:18,feelsLike:17,precipitation:0,weatherCode:0,basisAt:new Date().toISOString(),source:'open_meteo',attribution:{name:'Open-Meteo',url:'https://open-meteo.com/',license:'CC BY 4.0'}}}}));
 await p.reload();const w=p.locator('.v2-weather');await w.locator('summary').waitFor();
 assert.ok(!(await w.locator('summary').innerText()).includes('Open-Meteo'),'no provider on the line');assert.ok(!(await w.locator('a.v2-weather-src').count()));
 await w.locator('summary').click();assert.equal(await w.getByRole('link',{name:'Open-Meteo'}).getAttribute('href'),'https://open-meteo.com/');await p.unrouteAll({behavior:'wait'});
 await p.setViewportSize({width:390,height:664});

 // 3. Calendar: LAM Research; a lesson's detail shows date → title → Linked material → Open material / Gmail; no material ≠ nothing on the day.
 await p.goto(origin+`/calendar?date=${today}&view=day&show=lam`);
 assert.deepEqual((await p.getByRole('radiogroup',{name:'Calendar source'}).getByRole('radio').allInnerTexts()).map(t=>t.trim()),['Google Calendar','LAM Research']); // UX-12 single source
 await p.getByRole('button',{name:/Day 5 · 합성 플라즈마 식각/}).click();const det=p.getByRole('complementary',{name:'Selected item'});
 await det.getByRole('heading',{name:'Linked material'}).waitFor();
 assert.equal(await det.getByRole('link',{name:'Open material'}).getAttribute('href'),`/projects?module=lam&pt=learning&lesson=${encodeURIComponent(d5.id)}&from=calendar`);
 assert.match(await det.getByRole('link',{name:/in Gmail \(new tab\)/}).getAttribute('href'),/^https:\/\/mail\.google\.com\//);
 const order=await det.evaluate(e=>[...e.querySelectorAll('.v2-cal-when, h2, .v2-cal-material h3, .v2-cal-actions a')].map(x=>x.textContent.trim().slice(0,8)));
 const mon=new Intl.DateTimeFormat('en-US',{month:'short',timeZone:'UTC'}).format(new Date(today+'T00:00:00Z'));
 assert.ok(order[0].includes(mon)&&order.indexOf('Linked m')<order.indexOf('Open mat'),'hierarchy '+order.join('|'));
 await p.getByRole('button',{name:/합성 복습 Day 9/}).click();await det.getByText(/Materials not linked/).first().waitFor();
 await p.goto(origin+`/calendar?date=${shift(today,1)}&view=day&show=lam`);await p.getByRole('button',{name:/합성 학습 Day 5/}).click();await det.getByRole('link',{name:'Open material'}).waitFor(); // review → Day 5 lesson
 await p.goto(origin+`/calendar?date=${shift(today,30)}&view=day&show=lam`);await p.getByText('No LAM Research lesson or study record on this day.').first().waitFor();
 // REAL: no Calendar on this Worker → the form opens with the reason and a disabled save; target calendar is named.
 await p.goto(origin+`/calendar?date=${today}&view=day`);await p.getByRole('button',{name:'Add event'}).click();
 const form=p.locator('form.v2-weekly-form');await form.getByText('Google · Primary').waitFor();
 await form.getByText(/Google Calendar isn’t set up on the server/).waitFor();assert.ok(await form.getByRole('button',{name:'Save'}).isDisabled());
 await form.getByLabel('Title').fill('[합성] 권한 없는 일정');assert.ok(await form.getByRole('button',{name:'Save'}).isDisabled(),'never looks saved without permission');
 await p.screenshot({path:`${out}/calendar-add-blocked-390.png`,fullPage:true});
 // MOCK create: saving → success after re-read; then a permission failure keeps the input.
 let fail=false;
 await p.route('**/api/calendar/status',r=>r.fulfill({json:{ok:true,state:'connected',configured:true,canWrite:false,canCreate:true,manualCreateEnabled:true,needsReauthorization:false,lastSuccessAt:new Date().toISOString()}}));
 await p.route('**/api/calendar/events?*',r=>r.fulfill({json:{ok:true,connection:{state:'connected',configured:true,lastSuccessAt:new Date().toISOString()},events:[]}}));
 await p.route('**/api/calendar/events',async r=>{if(r.request().method()!=='POST')return r.fallback();await new Promise(x=>setTimeout(x,300));
  if(fail)return r.fulfill({status:403,json:{ok:false,code:'calendar_permission_error'}});const b=r.request().postDataJSON();return r.fulfill({status:201,json:{ok:true,state:'succeeded',event:{eventId:b.eventId,etag:'"1"',title:b.title,description:'',location:'',allDay:b.allDay,start:b.start,end:b.end,organizerSelf:true,recurring:false,otherAttendeeCount:0,htmlLink:null,source:'local_fixture'}}});});
 await p.reload();await p.getByRole('button',{name:'Add event'}).click();await form.getByLabel('Title').fill('[합성] 앱에서 만든 일정');
 await form.getByRole('button',{name:'Save'}).click();await form.getByRole('button',{name:'Saving…'}).waitFor();await form.getByText('Saved to Google Calendar and confirmed.').waitFor();
 fail=true;await form.getByLabel('Title').fill('[합성] 실패할 일정');await form.getByLabel('All day').check();await form.getByRole('button',{name:'Save'}).click();
 await form.getByRole('alert').waitFor();assert.equal(await form.getByLabel('Title').inputValue(),'[합성] 실패할 일정','input kept on failure');await p.unrouteAll({behavior:'wait'});

 // 4. REAL authenticated API + isolated D1: review, reload, undo; only the storage failure is injected.
 await p.goto(origin+`/projects?id=${pat.id}&pt=schedule`);const need=p.getByRole('button',{name:/needs review\. Mark as reviewed/}).first();await need.waitFor();await p.waitForFunction(()=>!document.querySelector('.v2-sched-check')?.disabled);
 await need.click();const checked=p.getByRole('heading',{name:'Reviewed'});await checked.waitFor();await p.getByRole('status').filter({hasText:'moved it to Reviewed below'}).waitFor();
 let saved=(await(await h.fetch('/api/patent-schedule?projectId='+pat.id)).json()).items.find(x=>x.reviewed);assert.ok(saved);assert.equal(saved.certainty,'expected');assert.ok(saved.reviewedAt);
 assert.equal(await p.locator('[data-checked] .v2-badge').first().innerText(),'Reviewed');assert.match(await p.locator('[data-checked]').first().innerText(),/Expected from the notice · not confirmed/);assert.equal(await p.getByRole('heading',{name:'Needs Review'}).count(),0);
 await p.screenshot({path:`${out}/patent-schedule-checked-390.png`,fullPage:true});await p.reload();await checked.waitFor();await p.getByRole('button',{name:/^Undo review of /}).click();await p.getByRole('heading',{name:'Needs Review'}).waitFor();
 assert.equal((await(await h.fetch('/api/patent-schedule?projectId='+pat.id)).json()).items.find(x=>x.sourceId===saved.sourceId).reviewed,false);
 await p.route('**/api/patent-schedule/*',r=>r.fulfill({status:503,json:{ok:false,code:'storage_unavailable'}}));await p.getByRole('button',{name:/needs review\. Mark as reviewed/}).first().click();await p.getByRole('alert').filter({hasText:'It was put back as it was.'}).waitFor();assert.equal(await checked.count(),0);await p.unrouteAll({behavior:'wait'});
 // A changed snapshot requires re-review even when date certainty has become confirmed; undo remains available.
 const confirmed=(await(await h.fetch('/api/patent-schedule?projectId='+pat.id)).json()).items.find(x=>x.certainty==='confirmed');
 await h.db().prepare('INSERT INTO lam_source_reviews(user_id,project_id,source_id,source_revision,reviewed,reviewed_at,version,updated_at) VALUES(?,?,?,?,1,?,1,?)').bind(owner,pat.id,confirmed.sourceId,'older-revision','2026-10-01','2026-10-01').run();await p.reload();await p.getByText('Source changed · review again').waitFor();
 await p.getByRole('button',{name:confirmed.text+' — needs review. Mark as reviewed',exact:true}).click();await p.getByRole('button',{name:'Undo review of '+confirmed.text,exact:true}).waitFor();await p.getByRole('button',{name:'Undo review of '+confirmed.text,exact:true}).click();
 assert.equal((await(await h.fetch('/api/patent-schedule?projectId='+pat.id)).json()).items.find(x=>x.sourceId===confirmed.sourceId).reviewed,false);

 // 5. Disclosures: closed headers say what is inside; button + aria-expanded; keyboard; a link inside never folds it.
 await p.goto(origin+`/projects?id=${pat.id}&pt=patent`);const docs=p.getByRole('button',{name:/^Documents/});await docs.waitFor();
 assert.equal(await docs.getAttribute('aria-expanded'),'false');assert.match(await docs.innerText(),/\d+ · latest \d+\/\d+/);
 await docs.focus();const y0=(await docs.boundingBox()).y;await p.keyboard.press('Enter');assert.equal(await docs.getAttribute('aria-expanded'),'true');
 assert.ok(Math.abs((await docs.boundingBox()).y-y0)<2,'header stays put when opening');
 await p.locator(`#${await docs.getAttribute('aria-controls')} .v2-meta`).last().click();assert.equal(await docs.getAttribute('aria-expanded'),'true','click inside panel keeps it open');

 await p.screenshot({path:`${out}/patent-docs-390.png`,fullPage:true});
 // UX-18 Korean 지원 사업: the add form and past material are folded; a card opens in place.
 await p.goto(origin+`/projects?id=${pat.id}&pt=grants`);const addForm=p.locator('details').filter({has:p.locator('summary',{hasText:'공고 직접 추가'})});await addForm.waitFor();assert.equal(await addForm.getAttribute('open'),null,'long add form closed by default');
 const refs=p.locator('details').filter({has:p.locator('summary',{hasText:'지난 공고·참고 자료'})});await refs.locator('summary').click();
 const g=refs.locator('.v2-grant-head').filter({hasText:'예비창업패키지'}).first();await g.waitFor();assert.equal(await g.getAttribute('aria-expanded'),'false');
 assert.ok((await refs.locator('.v2-grant-head').count())>=2);await g.click();await refs.locator('.v2-grant-body .v2-grant-check').first().waitFor();

 // REAL source registration, no external fetch and no synthetic production data.
 await p.locator('summary',{hasText:'자동 추적 상세'}).click();assert.ok(await p.getByRole('button',{name:'새 공고 확인',exact:true}).isDisabled());await p.getByRole('button',{name:'기존 공식 출처 등록',exact:true}).click();await p.getByRole('status').filter({hasText:'기존 공식 출처를 변경 확인 대상으로 등록했어요'}).waitFor();assert.equal((await(await h.fetch('/api/project-programs?projectId='+pat.id)).json()).items.length,3);

 // 6. Mail: conversations, search, thread view via URL, no page widening, table scrolls in its box, back restores scroll.
 await p.goto(origin+`/projects?id=${pat.id}&pt=materials`);const list=p.locator('.v2-mail-list');await list.waitFor();
 assert.equal(await list.locator('.v2-mail-row').count(),3,'3 conversations from 4 mails');
 const ta=list.locator('.v2-mail-row').filter({hasText:'RE: [합성] 출원인변경'});assert.match(await ta.innerText(),/2 messages/);assert.match(await ta.innerText(),/Attachment/);
 for(const t of ['Sent','Received'])assert.equal(await list.getByText(t,{exact:true}).count(),0,'no guessed direction');
 assert.equal(await p.getByRole('button',{name:/^(메일 보기|View mail)$/}).count(),0,'old big buttons gone');
 await p.evaluate(()=>scrollTo(0,200));const yList=await p.evaluate(()=>scrollY);
 await list.locator('.v2-mail-row').filter({hasText:'긴 본문'}).click();await p.waitForURL(/mail=t-b/);
 const body=p.locator('.v2-mail-body');await body.waitFor();await p.waitForTimeout(300);
 const wide=await p.evaluate(()=>({doc:document.documentElement.scrollWidth,vw:innerWidth,table:(()=>{const t=document.querySelector('.v2-mail-body .v2-lam-table-wrap');return t?{sw:t.scrollWidth,cw:t.clientWidth}:null;})()}));
 assert.ok(wide.doc<=wide.vw,'page not wider than the screen: '+wide.doc);assert.ok(wide.table&&wide.table.sw>wide.table.cw,'only the wide table scrolls inside its box');
 assert.ok((await body.innerText()).includes(LONG_URL.slice(0,40)));await p.getByText('No attachments').waitFor();
 assert.match(await p.getByRole('link',{name:/Open in Gmail/}).first().getAttribute('href'),/mail\.google\.com/);await p.getByRole('link',{name:'Library copy'}).waitFor();
 await p.screenshot({path:`${out}/mail-thread-long-390.png`,fullPage:true});
 await p.goBack();await list.waitFor();await p.waitForTimeout(300);assert.ok(Math.abs(await p.evaluate(()=>scrollY)-yList)<4,'list scroll restored');assert.ok(!p.url().includes('mail='));
 await list.locator('.v2-mail-row').filter({hasText:'RE: [합성] 출원인변경'}).click();await p.locator('.v2-mail-msg').nth(1).locator('.v2-mail-body').waitFor();
 assert.equal(await p.locator('.v2-mail-msg').count(),2);assert.equal(await p.locator('.v2-mail-msg-head').first().getAttribute('aria-expanded'),'false','older mail folded');
 await p.locator('.v2-mail-msg-head').first().click();await p.getByText('[합성] 출원인변경_청구서_아주_긴_파일이름_2026.pdf').waitFor();
 await p.getByRole('button',{name:'‹ Mail list'}).click();await list.waitFor();
 // REAL stored metadata + real authenticated list API; provider header inputs are synthetic fixture data.
 for(const id of ['m-a1','m-a2','m-b1','m-c1'])await metadataStatement(h.db(),owner,id,{labelIds:id==='m-a2'?['SENT']:['INBOX'],payload:{headers:[{name:'From',value:id==='m-a2'?'owner@gmail.com':'합성 특허법인 <ip@example.com>'},{name:'To',value:id==='m-a2'?'ip@example.com':'owner@gmail.com'}]},snippet:'합성 provider preview'},'owner@gmail.com',Date.now()).run();
 await p.reload();await list.locator('.v2-mail-row').first().waitFor();assert.ok(await list.getByText('Sent',{exact:true}).count()>=1&&await list.getByText('Received',{exact:true}).count()>=1&&await list.getByText('합성 특허법인').count()>=1);
 await p.reload();await list.waitFor();await p.getByLabel('Search mail subjects').count().then(n=>n===0||assert.fail('search shows only with >3 conversations'));
 await p.screenshot({path:`${out}/mail-list-390.png`,fullPage:true});

 // Mid-session API denial keeps the current project/tab/mail path in the explicit login link.
 await p.route('**/api/life**',r=>r.fulfill({status:401,json:{ok:false,code:'unauthenticated'}}));
 const backPath=`/projects?id=${pat.id}&pt=materials&mail=t-a`;await p.goto(origin+backPath);await p.getByRole('link',{name:'Sign in again',exact:true}).waitFor();assert.equal(await p.getByRole('link',{name:'Sign in again',exact:true}).getAttribute('href'),'/auth/login?returnTo='+encodeURIComponent(backPath));await p.unrouteAll({behavior:'wait'});

 // 7. Tab swipe (CDP touch emulation): left = next, right = previous; vertical, edge and in-table gestures do nothing;
 // the active tab scrolls into the header; open sections and scroll survive a round trip.
 await p.goto(origin+`/projects?id=${pat.id}&pt=patent`);await p.getByRole('button',{name:/^Documents/}).click();
 // UX-12 order: … 메일 자료함 · 특허/자료 · 메모 — so from 특허/자료, right is 메일 자료함 and left is 메모.
 const sel=async()=>(await p.getByRole('tab',{selected:true}).innerText()).trim();assert.equal(await sel(),'특허/자료');
 await swipe(120,420,300,410);assert.equal(await sel(),'메일 자료함','swipe right → previous');
 await swipe(300,420,120,430);assert.equal(await sel(),'특허/자료','swipe left → next');
 assert.equal(await p.getByRole('button',{name:/^Documents/}).getAttribute('aria-expanded'),'true','open section kept');
 await swipe(200,500,230,250);assert.equal(await sel(),'특허/자료','vertical drag never switches');
 await swipe(10,420,250,420);assert.equal(await sel(),'특허/자료','edge (back gesture) ignored');
 for(let k=0;k<3;k++)await swipe(300,420,100,420);assert.equal(await sel(),'메모');
 const tabVis=await p.evaluate(()=>{const b=document.querySelector('.v2-project-tabs'),t=b.querySelector('[aria-selected="true"]').getBoundingClientRect(),r=b.getBoundingClientRect();return t.left>=r.left-1&&t.right<=r.right+1&&b.scrollLeft>0;});
 assert.ok(tabVis,'active tab scrolled into the header');
 await p.goto(origin+`/projects?id=${pat.id}&pt=materials`);await list.waitFor();await list.locator('.v2-mail-row').filter({hasText:'긴 본문'}).click();await p.locator('.v2-lam-table-wrap').waitFor();
 const tb=await p.locator('.v2-lam-table-wrap').boundingBox();await swipe(tb.x+tb.width-30,tb.y+tb.height/2,tb.x+30,tb.y+tb.height/2);assert.equal(await sel(),'메일 자료함','swipe inside a wide table scrolls the table only');

 // 8. Long titles: name wraps/clamps; chevron, badge, ⋯ and header icons stay inside.
 await p.goto(origin+'/projects');const card=p.locator('.v2-project-card').filter({hasText:'아주 긴 프로젝트'});await card.waitFor();
 const cb=await card.evaluate(e=>{const r=e.getBoundingClientRect(),ch=e.querySelector('.v2-row-chevron').getBoundingClientRect(),t=e.querySelector('.v2-project-card-title');return {inside:ch.right<=r.right&&ch.width>0,lines:Math.round(t.getBoundingClientRect().height/24),full:t.getAttribute('title')};});
 assert.ok(cb.inside&&cb.lines<=3,'card '+JSON.stringify(cb));assert.equal(cb.full,LONG_PROJECT);
 await p.goto(origin+`/projects?id=${pat.id}`);await p.getByRole('heading',{name:LONG_PROJECT,level:1}).waitFor();
 // A heading longer than 3 lines is clamped with a "Full name" toggle that shows it in full (never silently cut).
 const full=p.getByRole('button',{name:'Full name'});if(await full.count()){await full.click();assert.equal(await p.locator('.v2-project-title h1').getAttribute('data-clamp'),null);assert.ok(await p.locator('.v2-project-title h1').evaluate(e=>e.scrollHeight<=e.clientHeight+1));await p.getByRole('button',{name:'Show less'}).click();}
 const icons=await p.locator('.v2-project-head .v2-icon-btn').evaluateAll(es=>es.map(e=>e.getBoundingClientRect()).every(r=>r.right<=innerWidth&&r.width>=44));assert.ok(icons,'header icons stay on screen');
 await p.goto(origin+'/');const hc=p.locator(`[data-project-row="${pat.id}"]`);await hc.waitFor();
 const hb=await hc.evaluate(e=>{const r=e.getBoundingClientRect(),m=e.querySelector('.v2-pj-more').getBoundingClientRect();return m.right<=r.right+1&&m.width>=44;});assert.ok(hb,'⋯ stays inside the home card');
 await c.close();

 // 9. Widths × themes and page zoom 125% (≈ larger text): no sideways scroll, no clipped headings, no white in dark.
 const pages=[['home','/'],['calendar',`/calendar?date=${today}&view=week&show=google,lam`],['schedule',`/projects?id=${pat.id}&pt=schedule`],['patent',`/projects?id=${pat.id}&pt=patent`],['grants',`/projects?id=${pat.id}&pt=grants`],['mail',`/projects?id=${pat.id}&pt=materials`],['thread',`/projects?id=${pat.id}&pt=materials&mail=t-b`],['lam',`/projects?id=${lam.id}&pt=onboarding`]];
 for(const theme of ['light','dark']){const v=await ctx({viewport:{width:390,height:844},isMobile:false},theme);const vp=await v.newPage();vp.on('pageerror',e=>errors.push(e.message));
  for(const [width,zoom] of [[360,1],[390,1],[430,1],[1440,1],[390,1.25]])for(const [name,path] of pages){await vp.setViewportSize({width,height:844});await vp.goto(origin+path);await vp.waitForLoadState('networkidle');if(zoom!==1)await vp.evaluate(z=>{document.documentElement.style.zoom=String(z);},zoom);await vp.waitForTimeout(350);
   const r=await vp.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,
    clipped:[...document.querySelectorAll('.v2-section-label, h1, h2, h3')].filter(e=>e.offsetParent&&e.getBoundingClientRect().width>1&&getComputedStyle(e).overflowY!=='visible'&&e.scrollHeight>e.clientHeight+1&&!e.closest('.v2-clamp-2, [data-clamp]')).map(e=>e.textContent.slice(0,30)),
    white:document.documentElement.dataset.theme==='dark'?[...document.querySelectorAll('.v2-root *')].filter(e=>e.offsetParent&&getComputedStyle(e).backgroundColor==='rgb(255, 255, 255)').length:0}));
   assert.deepEqual(r,{overflow:false,clipped:[],white:0},`${theme} ${width} zoom ${zoom} ${name}`);
   if(zoom===1&&(width===390||width===1440)&&['home','thread','patent','schedule','calendar'].includes(name))await vp.screenshot({path:`${out}/${name}-${theme}-${width}.png`,fullPage:true});
  }await v.close();}
 assert.deepEqual(errors,[]);
 console.log('PASS: English floating bottom nav (≤60px, 8px gap, single padding, 44px, content clear); Today + Next actions on first screen at 360/390/430 (UX-15 order) + 3/Show more; weather credit in details (MOCK data); calendar Lam 리터치 + date→title→연결 자료→자료 열기/Gmail, 자료 미연결 vs 일정 없음, add form REAL blocked + MOCK saving/success/failure keeps input; patent 확인 REAL save/reload/undo/re-review + injected failure revert; disclosures (aria-expanded, keyboard, no jump, inner click); mail conversations, URL thread, no widening (was 3873px), table-only scroll, back restores scroll, real stored metadata/direction through authenticated API; tab swipe next/prev, vertical/edge/table ignored, active tab visible, state kept; long titles; 360/390/430/1440 + zoom 125% × light/dark');
}finally{await browser?.close();await h.close();}
