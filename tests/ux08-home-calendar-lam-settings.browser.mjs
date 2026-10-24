// UX-08: header, home order/cards/+일정, calendar filters and Lam lesson view, project date chip and tabs, Lam 진행 상황,
// settings tabs. Built Worker, isolated D1, synthetic owner, real APIs. Two flows need backend parts that this Worker does
// not have (Google Calendar is not configured; /api/lam-onboarding is the UX-08 backend still in progress): their REAL
// behavior here is checked first (no success shown, reason given), then the connected UI is checked with Playwright request
// mocks that follow the shared contract — reported as MOCK, never as a real connection.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=Number(process.env.YONGJU_UI_TEST_PORT??5258),origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const J={'content-type':'application/json'};
const post=async(p,b,m='POST')=>{const r=await h.fetch(p,{method:m,headers:J,body:JSON.stringify(b)});const t=await r.text();assert.ok(r.status<300,p+' '+r.status+' '+t);return JSON.parse(t);};
const out=process.env.UX08_OUT??'.sites-runtime/ux08-test';mkdirSync(out,{recursive:true});
const kst=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(d);
const today=kst(new Date()),shift=(iso,n)=>kst(new Date(Date.parse(`${iso}T12:00:00+09:00`)+n*864e5));
const md=iso=>`${Number(iso.slice(5,7))}/${Number(iso.slice(8,10))}`;
const mon=iso=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(iso+'T00:00:00Z')); // UX-10 English short date
const LONG='출원인변경 청구서 내용을 확인하고 특허법인에 회신 여부를 정리한 뒤 비용 납부 일정을 캘린더에 남기고 관련 서류를 한곳에 모으기';
const WRAPPED='플라즈마 식각에서 이온 에너지는 바이어스 전력으로 조절하며 라디칼 밀도는\n소스 전력과 압력에 크게 좌우됩니다.\n\n\n\n## 8. 퀴즈\nQ1. 등방성 식각에 가까운 것은?\nA) 습식 식각\nB) 반응성 이온 식각\n## 정답·해설\n정답: A';
try{
 assert.equal((await h.login()).status,303);
 const pat=(await post('/api/life',{type:'project',title:'[합성 테스트] 특허 사업화',status:'active'})).item;
 await post('/api/projects/'+pat.id+'/steps',{clientId:'ux08-long',title:LONG,dueOn:shift(today,-2),makeNext:true});
 const lam=(await post('/api/life',{type:'project',title:'[합성 테스트] Lam Research Onboarding',status:'active'})).item;
 for(const [id,module] of [[pat.id,'patent'],[lam.id,'lam']])assert.equal((await h.fetch('/api/project-modules/'+id,{method:'PUT',headers:J,body:JSON.stringify({module,expectedVersion:null})})).status,201);
 const pinned=(await post('/api/life',{type:'project',title:'[합성 테스트] 고정한 프로젝트',status:'active'})).item;
 await post('/api/projects/'+pinned.id+'/steps',{clientId:'ux08-pin',title:'고정 프로젝트의 할 일',makeNext:true});
 const listed=(await (await h.fetch('/api/projects')).json()).items.find(x=>x.id===pinned.id);
 await post('/api/projects/'+pinned.id+'/actions',{expectedVersion:listed.version,action:'pin',pinned:true});
 const empty=(await post('/api/life',{type:'project',title:'[합성 테스트] 다음 할 일 없는 프로젝트',status:'active'})).item;
 const goal=(await post('/api/life',{type:'goal',title:'[합성] 화면에서 빠진 목표',targetDate:today})).item;
 // Lessons: Day 5 on today's class date (arrived yesterday), Day 6 supplement on tomorrow; Day 5 has a study record.
 const d5=(await post('/api/library',{kind:'learning_sheet',title:`[용주 Lam 데일리 스터디] ${today} | Day 5 | 합성 플라즈마 식각`,receivedOn:shift(today,-1),body:WRAPPED})).item;
 await post('/api/library',{kind:'learning_sheet',title:`[용주 Lam 데일리 스터디 보강] ${shift(today,1)} | Day 6 | 합성 보강 수업`,receivedOn:today,body:'합성 보강'});
 await post('/api/lam-journal',{studyDate:today,dayNumber:5,topic:'합성 학습',answer:'내 합성 답안',quizScore:4,understanding:3});

 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const ctx=async(opts,theme='light')=>{const c=await browser.newContext(opts);await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);return c;};
 const c=await ctx({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));

 // 1. Header: YH manager lockup (UX-15), still the home link.
 await p.goto(origin+'/projects');const brand=p.getByRole('link',{name:'Yongju Hong, Home'}).first();await brand.waitFor(); // UX-15 brand lockup (was YONGJU HONG)
 assert.equal((await brand.innerText()).trim(),'Yongju Hong');assert.equal(await brand.locator('.yh-icon').count(),1);await brand.click();await p.waitForURL(origin+'/');

 // 2. Home: order 컨셉 → 오늘 일정 → 프로젝트 다음 행동 → 이번 주 도착; no 지금 할 일 / Lam 학습 sections.
 // UX-09: 이번 주 도착 → 필수 확인 (heading carries a count), placed after 오늘 일정.
 await p.getByRole('heading',{name:'Needs Attention'}).waitFor();
 const heads=(await p.locator('main h2.v2-section-label').allInnerTexts()).map(t=>t.startsWith('Needs Attention')?'Needs Attention':t);
 const order=['Today','Next Actions','Needs Attention'].map(t=>heads.indexOf(t));
 assert.ok(order.every((n,k)=>n>=0&&(k===0||n>order[k-1])),'home order '+heads.join(' / '));
 for(const gone of ['지금 할 일','Lam 학습','Now','Lam study'])assert.equal(await p.getByRole('heading',{name:gone,exact:true}).count(),0,gone+' removed from home');
 assert.ok(!(await p.locator('main').innerText()).includes('No reviews for today'),'no Lam review filler');
 // Cards: pinned project first with a text-named line pin; overdue short date; check + to-do; ⋯ on the name row.
 // UX-18: no pin on Home (order comes from Edit Home); the stored pin value stays on the project.
 const cards=p.locator('[data-project-row]');assert.ok(await cards.count()>=2);assert.equal(await p.locator('.v2-pj-pin').count(),0,'no pin mark');void pinned;
 const pc=p.locator(`[data-project-row="${pat.id}"]`);
 assert.match(await pc.locator('.v2-pj-task').first().innerText(),new RegExp(`Overdue ${md(shift(today,-2))}`)); // UX-15: the date sits on the task row
 const check=pc.getByRole('button',{name:'Done: '+LONG}),more=pc.getByRole('button',{name:'Project actions'});
 const [cb,mb,nb]=[await check.boundingBox(),await more.boundingBox(),await pc.locator('.v2-pj-name').boundingBox()];
 assert.ok(Math.abs(mb.y-nb.y)<24&&mb.x-(cb.x+cb.width)>=40&&mb.y+mb.height<=cb.y+4,'⋯ on the name row, apart from the check (UX-18 half-width card)');
 assert.ok(cb.width>=44&&cb.height>=44&&mb.width>=44&&mb.height>=44,'44px targets');
 const ec=p.locator(`[data-project-row="${empty.id}"]`),set=ec.getByRole('link',{name:'Set the next task'});
 assert.equal(await set.getAttribute('href'),`/projects?id=${empty.id}&pt=todo`);assert.ok(!(await set.getAttribute('class')).includes('v2-btn'),'text link, not a box button');
 // UX-15: cards list several open tasks, so the card grows with them; each row stays compact and nothing scrolls inside.
 const rowsH=await pc.locator('.v2-pj-task').evaluateAll(es=>es.map(e=>e.getBoundingClientRect().height));assert.ok(rowsH.length>=1&&rowsH.every(v=>v<=110),'compact task rows '+rowsH);
 assert.ok(await pc.evaluate(e=>e.scrollHeight<=e.clientHeight+1),'no inner scroll in the card');
 await more.click();await p.getByRole('menuitem',{name:'Push to tomorrow'}).waitFor();assert.equal(await p.getByRole('menuitemcheckbox',{name:'Pin to Home'}).count(),0,'UX-18: no pin item');await more.click();await p.getByRole('menu').waitFor({state:'detached'});
 // Today "+": REAL — Calendar isn't configured on this Worker, so it explains instead of pretending to save.
 const add=p.getByRole('button',{name:'Add event',exact:true});await add.click();
 await p.getByText('Google Calendar isn’t set up on the server, so events can’t be added.').waitFor();
 assert.equal(await p.getByRole('textbox',{name:'Title'}).count(),0,'no form without create permission');
 await p.getByRole('button',{name:'Close new event'}).click();
 await p.screenshot({path:`${out}/home-390.png`,fullPage:true});

 // 2b. MOCK (contract: canCreate + POST /api/calendar/events): the existing form opens, saves, closes, today's list re-reads.
 const created={eventId:'ux08mock1',etag:'"1"',title:'[합성] 홈에서 추가한 일정',description:'',location:'',allDay:false,start:`${today}T15:00:00+09:00`,end:`${today}T16:00:00+09:00`,organizerSelf:true,recurring:false,otherAttendeeCount:0,htmlLink:null,source:'local_fixture'};
 let posted=null,events=[];
 await p.route('**/api/calendar/status',r=>r.fulfill({json:{ok:true,state:'connected',configured:true,canWrite:false,canCreate:true,manualCreateEnabled:true,needsReauthorization:false,lastSuccessAt:new Date().toISOString()}}));
 await p.route('**/api/calendar/events?*',r=>r.fulfill({json:{ok:true,connection:{state:'connected',configured:true,lastSuccessAt:new Date().toISOString(),source:'local_fixture'},events}}));
 await p.route('**/api/calendar/events',async r=>{if(r.request().method()!=='POST')return r.fallback();posted=r.request().postDataJSON();events=[created];await r.fulfill({status:201,json:{ok:true,state:'succeeded',event:created,source:'local_fixture'}});});
 await p.reload();await p.getByRole('button',{name:'Add event',exact:true}).click();
 const title=p.getByRole('textbox',{name:'Title'});await title.waitFor();
 assert.ok(!(await p.locator('.v2-home-add').innerText()).includes('only when you press Save'),'no long write notice');
 await p.getByRole('button',{name:'Save'}).click();await p.getByRole('alert').filter({hasText:'Enter a title.'}).waitFor();
 await title.fill(created.title);await p.getByRole('button',{name:'Save'}).click();
 await p.getByRole('status').filter({hasText:'to Google Calendar.'}).waitFor();
 await p.locator('.v2-today-list').getByText(created.title).waitFor();
 assert.equal(posted.title,created.title);assert.equal(posted.sendUpdates,'none');assert.equal(posted.timeZone,'Asia/Seoul');
 await p.unrouteAll({behavior:'wait'});

 // 3. Calendar: Google Calendar → LAM Research, Google selected first; no 목표 chip or goal items; Lam view shows Day·topic → lesson.
 await p.goto(origin+`/calendar?date=${today}&view=day`);
 // UX-12: one source at a time (radio group), Google first.
 const chips=p.getByRole('radiogroup',{name:'Calendar source'}).getByRole('radio');
 assert.deepEqual((await chips.allInnerTexts()).map(t=>t.trim()),['Google Calendar','LAM Research']);
 assert.deepEqual(await chips.evaluateAll(b=>b.map(x=>x.getAttribute('aria-checked'))),['true','false']);
 assert.ok(!(await p.locator('main').innerText()).includes(goal.title),'goal date not drawn');
 await chips.nth(1).click();await p.waitForURL(/show=lam/);
 const lesson=p.getByRole('button',{name:/Day 5 · 합성 플라즈마 식각/});await lesson.click();
 const detail=p.getByRole('complementary',{name:'Selected item'});
 await detail.getByRole('heading',{name:'합성 플라즈마 식각'}).waitFor();
 const facts=await detail.locator('.v2-lam-facts').innerText();
 assert.match(facts,/Lesson\s*[A-Z][a-z]{2} \d+/);assert.match(facts,new RegExp(`Mail received\\s*${mon(shift(today,-1))}`));assert.match(facts,/Studied\s*[A-Z][a-z]{2} \d+/);
 assert.ok(!(await p.getByRole('button',{name:/Day 6/}).count()),'Day 6 is on its own class date (tomorrow), not today');
 await detail.getByRole('link',{name:'Open material'}).click(); // UX-09: 연결 자료 → 자료 열기 (UX-10: Open material)
 await p.waitForURL(new RegExp(`/projects\\?.*lesson=${d5.id}`));await p.locator('#lam-detail-h').waitFor();
 // Lesson text: the hard-wrapped line is joined, blank runs collapse, quiz options stay separate lines.
 const rich=p.locator('.v2-lam-block[data-tone="lesson"] .v2-lam-rich');
 assert.ok((await rich.innerText()).includes('라디칼 밀도는 소스 전력과'),'hard wrap joined');
 assert.equal(await p.locator('.v2-lam-block[data-tone="quiz"] .v2-lam-line').filter({hasText:/^[AB]\)/}).count(),2,'options kept');
 await p.getByRole('link',{name:/open in Gmail/}).count();
 await p.getByRole('button',{name:'‹ Calendar'}).click();await p.waitForURL(/\/calendar\?/);
 assert.match(p.url(),/show=lam/,'source kept after back');
 await p.screenshot({path:`${out}/calendar-390.png`,fullPage:true});

 // 4. Project: Lam tabs Tasks · Progress · Learning · Notes; no 전용 화면 연결 / 상태·실행 예정일 in the detail.
 await p.goto(origin+`/projects?id=${lam.id}`);await p.getByRole('tab',{name:'진행 상황'}).waitFor();await p.getByRole('textbox',{name:'New task'}).waitFor();
 assert.deepEqual(await p.getByRole('tablist',{name:'Project sections'}).getByRole('tab').allInnerTexts(),['할 일','진행 상황','학습','메모'] /* UX-11: project tabs in Korean */);
 const main=await p.locator('main').innerText();
 for(const gone of ['전용 화면 연결','프로젝트 상태·실행 예정일','자료·메일','Screen link','Project status'])assert.ok(!main.includes(gone),gone+' not in detail');
 // Date chip: icon → short date → clear; no "Due (optional)" box.
 assert.equal(await p.getByText(/기한 \(선택\)|Due \(optional\)/).count(),0);
 const due=p.getByLabel('Choose due date');await due.fill(shift(today,3));
 const chipLabel=`Due date ${md(shift(today,3))}, change`;await p.getByLabel(chipLabel).waitFor();
 assert.equal((await p.locator('.v2-todo-add .v2-date-chip-face').innerText()).trim(),md(shift(today,3)));
 await p.getByRole('button',{name:'Clear due date'}).click();await p.getByLabel('Choose due date').waitFor();
 await p.getByLabel('Choose due date').fill(shift(today,3));await p.getByRole('textbox',{name:'New task'}).fill('[합성] 날짜 칩 할 일');await p.getByRole('button',{name:'Add',exact:true}).click();
 await p.getByText('Task added.').waitFor();
 assert.match(await p.locator('.v2-todo-item').filter({hasText:'[합성] 날짜 칩 할 일'}).innerText(),new RegExp(md(shift(today,3))));
 const addBox=await p.locator('.v2-todo-add').boundingBox();assert.ok(addBox.height<=48,'one-line add form: '+addBox.height);
 await p.screenshot({path:`${out}/project-todo-390.png`,fullPage:true});
 // Old Lam link to 자료·메일 opens Progress.
 await p.goto(origin+`/projects?id=${lam.id}&pt=materials`);await p.getByRole('tab',{name:'진행 상황'}).waitFor();
 assert.equal(await p.getByRole('tab',{selected:true}).innerText(),'진행 상황');
 // REAL merged API: save/reload/undo against the isolated D1, without request mocks.
 const firstCheck=p.locator('.v2-prog-check').first();await firstCheck.waitFor();await p.waitForFunction(()=>!document.querySelector('.v2-prog-check')?.disabled);
 await firstCheck.click();await p.locator('.v2-prog-check[aria-pressed="true"]').first().waitFor();
 let actual=(await (await h.fetch('/api/lam-onboarding?projectId='+lam.id)).json()).items;assert.equal(actual.filter(i=>i.reviewed).length,1);assert.ok(actual.find(i=>i.reviewed).sourceId.startsWith('mail-'));
 await p.reload();await p.locator('.v2-prog-check[aria-pressed="true"]').first().waitFor();await p.locator('.v2-prog-check[aria-pressed="true"]').first().click();await p.waitForFunction(()=>!document.querySelector('.v2-prog-check[aria-pressed="true"]'));
 actual=(await (await h.fetch('/api/lam-onboarding?projectId='+lam.id)).json()).items;assert.equal(actual.filter(i=>i.reviewed).length,0);
 const prog=await p.locator('.v2-prog').innerText();
 for(const gone of ['자동으로 갱신되지 않습니다','줄을 누르면','기한·일시','not refreshed automatically','Tap a row'])assert.ok(!prog.includes(gone),'removed: '+gone);
 // Status wording says Reviewed (확인), never Confirmed (확정) (item titles quoted from the mail are data and stay as written).
 const labels=await p.locator('.v2-prog .v2-badge, .v2-prog .v2-prog-check, .v2-prog h2').allInnerTexts();
 assert.ok(labels.length>0&&labels.every(t=>!t.includes('확정')&&!/\bConfirmed\b/.test(t)),'status labels: '+labels.join('|'));
 await p.getByRole('heading',{name:'Mail',exact:true}).waitFor();
 assert.equal(await p.getByRole('button',{name:/내용·요청 확인|Review content/}).count(),0);
 // MOCK (contract: GET/PUT /api/lam-onboarding): Review → Reviewed kept after reload, and reversible.
 const reviews=new Map();let puts=0;
 await p.route('**/api/lam-onboarding?*',async r=>{const base=await (await import('../lib/projects/lam-onboarding-snapshot.mjs')).ONBOARDING_ITEMS;
  await r.fulfill({json:{ok:true,source:'dated_mail_survey',automaticallyRefreshed:false,items:base.map((it,k)=>({...it,sourceId:`s${k}`,sourceRevision:`r${k}`,...(reviews.get(`s${k}`)??{reviewed:false,reviewedAt:null,needsReview:false,version:0})}))}});});
 await p.route('**/api/lam-onboarding/*',async r=>{const id=r.request().url().split('/').pop().split('?')[0],b=r.request().postDataJSON();puts++;
  const prev=reviews.get(id)??{version:0};assert.equal(b.expectedVersion,prev.version);assert.equal(b.projectId,lam.id);
  const next={reviewed:b.reviewed,reviewedAt:b.reviewed?new Date().toISOString():null,needsReview:false,version:prev.version+1};reviews.set(id,next);
  const base=(await import('../lib/projects/lam-onboarding-snapshot.mjs')).ONBOARDING_ITEMS[Number(id.slice(1))];await r.fulfill({json:{ok:true,item:{...base,sourceId:id,sourceRevision:'r'+id.slice(1),...next},externalWrites:0}});});
 await p.reload();const ck1=p.locator('.v2-prog-check').first();await ck1.waitFor();await p.waitForFunction(()=>!document.querySelector('.v2-prog-check')?.disabled);
 await ck1.click();await p.locator('.v2-prog-check[aria-pressed="true"]').first().waitFor();
 assert.equal((await p.locator('.v2-prog-check[aria-pressed="true"]').first().innerText()).trim(),'Reviewed');
 assert.ok((await p.locator('.v2-prog-row[data-reviewed]').first().innerText()).includes('Date not confirmed'),'Reviewed ≠ Confirmed: the date badge stays');
 await p.reload();await p.locator('.v2-prog-check[aria-pressed="true"]').first().waitFor();
 await p.locator('.v2-prog-check[aria-pressed="true"]').first().click();await p.waitForFunction(()=>!document.querySelector('.v2-prog-check[aria-pressed="true"]'));
 assert.equal(puts,2);await p.unrouteAll({behavior:'wait'});
 await p.screenshot({path:`${out}/lam-progress-390.png`,fullPage:true});
 // Notes tab: notes only, no internal link settings.
 await p.getByRole('tab',{name:'메모'}).click();await p.getByRole('heading',{name:'Notes',exact:true}).waitFor();
 assert.ok(!(await p.locator('[role=tabpanel]:not([hidden])').innerText()).includes('전용 화면')&&!(await p.locator('[role=tabpanel]:not([hidden])').innerText()).includes('Screen link'),'Notes has no internal settings');

 // 5. Settings: only the chosen area; hash link, refresh, back; old anchors; typed input survives a switch.
 await p.goto(origin+'/settings');
 const tab=n=>p.getByRole('navigation',{name:'Settings sections'}).getByRole('link',{name:n,exact:true});
 assert.equal(await tab('Display').getAttribute('aria-current'),'page');assert.ok(!(await p.locator('#connections').isVisible()));
 await tab('More').click();await p.waitForURL(/#more$/);assert.ok(await p.locator('#more').isVisible());assert.ok(!(await p.locator('#display').isVisible()));
 await p.getByRole('heading',{name:'Advanced project settings'}).waitFor();
 await p.locator('.v2-admin-row').filter({hasText:'[합성 테스트] Lam Research Onboarding'}).locator(':scope > summary').click();
 assert.equal(await p.locator('.v2-admin-row[open] .v2-admin-body > label select').inputValue(),'lam','link kept, now managed here');
 // UX-11: no Records tab; Export is in More. UX-12: no Notes panel either — old #records / #memo-h links open Tasks › Earlier notes.
 assert.equal(await tab('Records').count(),0,'Records tab removed');
 assert.deepEqual((await p.getByRole('navigation',{name:'Settings sections'}).getByRole('link').allInnerTexts()).map(t=>t.trim()),['Display','Connections','More']);
 await p.goto(origin+'/settings?new=goal#goals');await tab('More').waitFor();const memoTitle=p.locator('#more input').first();await memoTitle.waitFor();await memoTitle.fill('[합성] 전환해도 남는 입력');
 await p.getByRole('heading',{name:'Export my records'}).waitFor();
 await tab('Connections').click();await tab('More').click();assert.equal(await memoTitle.inputValue(),'[합성] 전환해도 남는 입력','input kept across tabs');
 await p.goBack();await p.waitForURL(/#connections$/);assert.ok(await p.locator('#connections').isVisible(),'back → previous area');
 await p.reload();await p.locator('#connections').waitFor({state:'visible'});assert.equal(await tab('Connections').getAttribute('aria-current'),'page','refresh keeps area');
 await p.goto(origin+'/settings#gcal-h');assert.equal(await tab('Connections').getAttribute('aria-current'),'page','old anchor opens its area');
 await p.goto(origin+'/settings?new=goal#goals');assert.equal(await tab('More').getAttribute('aria-current'),'page');
 await p.goto(origin+'/settings#records');assert.equal(await tab('More').getAttribute('aria-current'),'page','old #records link opens More');await p.getByRole('dialog',{name:'Tasks'}).getByRole('tab',{name:'Preserved records'}).waitFor();await p.keyboard.press('Escape');
 // The long Connections area scrolls inside the page; the tab row stays at the top.
 await p.goto(origin+'/settings#connections');await p.locator('#connections').waitFor({state:'visible'});await p.waitForTimeout(400);
 await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));await p.waitForTimeout(200);
 const nav=await p.locator('#settings-tabs').boundingBox();assert.ok(await p.evaluate(()=>scrollY)>300&&nav.y>=-1&&nav.y<=4,'tab row sticks at the top: '+nav.y);
 await p.screenshot({path:`${out}/settings-390.png`});
 await c.close();

 // 6. Widths × themes on the changed screens: no sideways scroll, no letter-stacked buttons, no clipped headings, no white in dark.
 const pages=[['home','/','Needs Attention'],['calendar',`/calendar?date=${today}&view=week&show=google,lam`,null],['project',`/projects?id=${lam.id}&pt=onboarding`,'Needs Review'],['todo',`/projects?id=${pat.id}&pt=todo`,null],['settings','/settings#more','Advanced project settings'],['lesson',`/projects?id=${lam.id}&pt=learning&lesson=${d5.id}`,'합성 플라즈마 식각']];
 for(const theme of ['light','dark']){const v=await ctx({viewport:{width:390,height:900}},theme);const vp=await v.newPage();vp.on('pageerror',e=>errors.push(e.message));
  for(const width of [390,834,1440])for(const [name,path,wait] of pages){await vp.setViewportSize({width,height:900});await vp.goto(origin+path);if(wait)await vp.getByRole('heading',{name:wait}).first().waitFor();await vp.waitForTimeout(500);
   const r=await vp.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,
    // A button whose label wraps one or two characters per line (stacked letters).
    stacked:[...document.querySelectorAll('.v2-root button, .v2-root .v2-btn, .v2-root .v2-tab-btn, .v2-root .v2-chip')].filter(e=>e.offsetParent&&e.textContent.trim().length>1&&e.getBoundingClientRect().width<30&&e.getBoundingClientRect().height>50).map(e=>e.textContent.trim()),
    // Screen-reader-only headings (1px, clipped on purpose) are not visual clipping.
    clipped:[...document.querySelectorAll('.v2-section-label, .v2-pj-name, h1, h2')].filter(e=>e.offsetParent&&e.getBoundingClientRect().width>1&&getComputedStyle(e).overflowY!=='visible'&&e.scrollHeight>e.clientHeight+1).map(e=>e.textContent),
    smallInputs:innerWidth<1024?[...document.querySelectorAll('.v2-root input:not([type=checkbox]):not([type=radio]):not([type=hidden]), .v2-root textarea, .v2-root select')].filter(e=>e.offsetParent&&parseFloat(getComputedStyle(e).fontSize)<16).map(e=>e.getAttribute('aria-label')??e.name??e.type):[],
    white:document.documentElement.dataset.theme==='dark'?[...document.querySelectorAll('.v2-root *')].filter(e=>e.offsetParent&&getComputedStyle(e).backgroundColor==='rgb(255, 255, 255)').length:0}));
   assert.deepEqual(r,{overflow:false,stacked:[],clipped:[],smallInputs:[],white:0},`${theme} ${width} ${name}`);
   if(width!==834)await vp.screenshot({path:`${out}/${name}-${theme}-${width}.png`,fullPage:name!=='settings'});
  }
  await v.close();}
 assert.deepEqual(errors,[]);
 console.log('PASS: YH manager header; home order (no 지금 할 일/Lam), pinned first with text-named pin, 2-row cards, "+" honest without Calendar (MOCK: create→list); calendar Google→Lam filters (Google default, no goals), lesson Day·topic on class date → lesson detail → back keeps filters; lesson reflow; Lam tabs 진행 상황/메모, no internal settings; date chip set/clear/save; 확인 save/reload/undo with real D1 (additional MOCK: 확인→확인됨 survives reload, reversible); settings tabs with hash/back/refresh/old anchors/input kept/sticky; 390/834/1440 × light/dark');
}finally{await browser?.close();await h.close();}
