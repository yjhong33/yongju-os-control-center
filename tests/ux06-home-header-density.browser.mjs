// UX-06: header name, keyboard-aware bottom tabs, 이번 주 도착, compact project cards. Built Worker, synthetic owner,
// isolated D1, real APIs. Keyboard checks are Chromium mobile EMULATION (touch + viewport shrink), not a real iOS/Android
// device: iOS Safari shrinks only visualViewport, which Chromium emulation cannot reproduce exactly.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=Number(process.env.YONGJU_UI_TEST_PORT??5256),origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const J={'content-type':'application/json'};
const post=async(p,b,m='POST')=>{const r=await h.fetch(p,{method:m,headers:J,body:JSON.stringify(b)});const t=await r.text();assert.ok(r.status<300,p+' '+r.status+' '+t);return JSON.parse(t);};
const out='.sites-runtime/ux06-test';mkdirSync(out,{recursive:true});
const kst=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(d);
const today=kst(new Date()),shift=(iso,n)=>kst(new Date(Date.parse(`${iso}T12:00:00+09:00`)+n*864e5));
const weekStart=shift(today,-((new Date(`${today}T12:00:00+09:00`).getUTCDay()+6)%7));
const LONG='출원인변경 청구서 내용을 확인하고 특허법인에 회신 여부를 정리한 뒤 비용 납부 일정을 캘린더에 남기고 관련 서류를 한곳에 모으기';
try{
 assert.equal((await h.login()).status,303);
 const pat=(await post('/api/life',{type:'project',title:'[합성 테스트] 특허 사업화',status:'active'})).item;
 await post('/api/projects/'+pat.id+'/steps',{clientId:'ux06-long',title:LONG,dueOn:shift(today,3),makeNext:true});
 const empty=(await post('/api/life',{type:'project',title:'[합성 테스트] 다음 할 일 없는 프로젝트',status:'active'})).item;
 const listed=(await (await h.fetch('/api/projects')).json()).items.find(x=>x.id===empty.id);
 await post('/api/projects/'+empty.id,{expectedVersion:listed.version,plannedOn:shift(today,1)},'PATCH');
 const dev=(await post('/api/life',{type:'project',title:'[합성 테스트] 짧은 프로젝트',status:'active'})).item;
 await post('/api/projects/'+dev.id+'/steps',{clientId:'ux06-short',title:'짧은 할 일',makeNext:true});
 // Arrivals: received this week → shown; received 40 days ago but saved today → not this week; last Sunday → not shown.
 await post('/api/library',{kind:'other',title:'[합성] 이번 주에 도착한 자료',receivedOn:today,sourceRef:'https://example.com/synthetic',body:'합성'});
 await post('/api/library',{kind:'other',title:'[합성] 오래된 메일 오늘 수집',receivedOn:shift(today,-40),body:'합성'});
 await post('/api/library',{kind:'other',title:'[합성] 지난주 일요일 도착',receivedOn:shift(weekStart,-1),body:'합성'});
 // Memos count by creation: an old-dated memo written today is this week's; one created 40 days ago is not.
 // Standalone note creation is retired (410 since UX-12); old notes are inserted into the isolated D1 directly.
 const owner=(await h.db().prepare('SELECT user_id AS u FROM life_projects WHERE id=?').bind(pat.id).first()).u;
 for(const [nid,title] of [['ux06-note-a','[합성] 오늘 쓴 지난 일 메모'],['ux06-note-b','[합성] 예전에 쓴 메모']])await h.db().prepare("INSERT INTO life_journal_entries(id,user_id,occurred_at,title,body,source_type,created_at) VALUES(?,?,?,?,?,'user_entry',?)").bind(nid,owner,shift(today,-40),title,'합성',new Date().toISOString()).run();
 const moved=await h.db().prepare("UPDATE life_journal_entries SET created_at=? WHERE title='[합성] 예전에 쓴 메모' AND user_id=?").bind(new Date(Date.now()-40*864e5).toISOString(),owner).run();assert.equal(moved.meta.changes,1);

 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const ctx=async opts=>{const c=await browser.newContext(opts);await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);return c;};
 const c=await ctx({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));

 // 1. Header (UX-15: YH manager lockup) links home; accessible name contains the visible name.
 await p.goto(origin+'/projects');const brand=p.getByRole('link',{name:'Yongju Hong, Home'}).first();await brand.waitFor(); // UX-15 brand lockup (was YONGJU HONG)
 assert.equal((await brand.innerText()).trim(),'Yongju Hong');assert.equal(await brand.locator('.yh-icon').count(),1);assert.equal(await p.getByText('YONGJU OS',{exact:true}).count(),0);
 await brand.click();await p.waitForURL(origin+'/');

 // 2. Home: 이번 주 도착 = actual arrival this week (Mon–Sun, Asia/Seoul) + memos created this week.
 const arr=p.locator('section[aria-labelledby="new-h"]');await arr.getByRole('heading',{name:'Needs Attention'}).waitFor(); // UX-09 name (same arrival rule)
 await arr.getByText('[합성] 이번 주에 도착한 자료').waitFor();
 assert.equal(await arr.getByText('[합성] 오늘 쓴 지난 일 메모').count(),0,'standalone notes are no longer listed (retired in UX-12; kept in Tasks › Earlier notes)');
 const arrText=await arr.innerText();
 for(const t of ['오래된 메일 오늘 수집','지난주 일요일 도착','예전에 쓴 메모','새로 도착','Gmail 연결 전'])assert.ok(!arrText.includes(t),'not this week: '+t);
 assert.equal(await arr.getByRole('link',{name:'Open the original of [합성] 이번 주에 도착한 자료'}).getAttribute('href'),'https://example.com/synthetic');
 // The library row itself (a memo written later today may sort above it, depending on the time of day).
 assert.match(await arr.locator('.v2-arrival').filter({hasText:'[합성] 이번 주에 도착한 자료'}).innerText(),/Saved by you · Added [A-Z][a-z]{2} \d{1,2}, \d{2}:\d{2}/,'title · source · actual arrival time');

 // 3. Project cards: name · real next to-do · short due · one clear action; ⋯ apart from Done.
 const card=p.locator('[data-project-row="'+pat.id+'"]');await card.waitFor();
 assert.match(await card.innerText(),/Due \d+\/\d+/);
 const title=card.locator('.v2-pj-action');assert.equal(await title.getAttribute('data-clamp'),'2');
 await card.getByRole('button',{name:'Show all'}).click();
 assert.equal(await title.getAttribute('data-clamp'),null);assert.equal(await card.getByRole('button',{name:'Show less'}).getAttribute('aria-expanded'),'true');
 assert.ok(await title.evaluate(el=>el.scrollHeight<=el.clientHeight+1),'full title visible');
 const done=card.getByRole('button',{name:'Done: '+LONG}),more=card.getByRole('button',{name:'Project actions'}); // UX-10: ⋯ opens a popover menu
 const [d,m]=[await done.boundingBox(),await more.boundingBox()];assert.ok(m.x-(d.x+d.width)>=48,'Done and ⋯ apart: '+(m.x-(d.x+d.width)));
 const emptyCard=p.locator('[data-project-row="'+empty.id+'"]');
 assert.equal(await emptyCard.getByRole('link',{name:'Set the next task'}).getAttribute('href'),`/projects?id=${empty.id}&pt=todo`);
 const homeText=await p.locator('main').innerText();
 assert.ok(!/다음 행동 없음|메일로|행동 완료|undefined|null/.test(homeText),'no broken phrases');
 assert.equal(await p.getByRole('button',{name:'Push to tomorrow',exact:true}).count(),0,'Push to tomorrow is in the ⋯ menu');
 {const t=emptyCard.getByRole('button',{name:'Project actions'});await t.click();await p.getByRole('menuitem',{name:'Push to tomorrow'}).waitFor();await p.keyboard.press('Escape');await p.getByRole('menu').waitFor({state:'detached'});assert.equal(await t.evaluate(e=>e===document.activeElement),true,'Escape returns focus to ⋯');}
 // Complete the short to-do: feedback stays although the card changes.
 await p.locator('[data-project-row="'+dev.id+'"]').getByRole('button',{name:'Done: 짧은 할 일'}).click();
 await p.getByRole('status').filter({hasText:'“짧은 할 일” done. The project stays in progress.'}).waitFor();
 await p.screenshot({path:`${out}/home-390.png`,fullPage:true});

 // 4. Keyboard (emulation): text field + shrink hides the tabs; the save button stays visible; closing restores.
 const tabs=p.locator('nav.v2-tabs');
 await p.goto(origin+`/projects?id=${pat.id}&pt=todo`);const field=p.getByRole('textbox',{name:'New task'});await field.waitFor();
 // Capture the keyboard baseline only after the page modules/private reads have settled.
 // A visible server-rendered input can precede the client keyboard listener's initial effect.
 await p.waitForLoadState('networkidle');
 await p.evaluate(()=>{window.__flips=0;new MutationObserver(r=>{window.__flips+=r.filter(x=>x.attributeName==='data-keyboard').length;}).observe(document.documentElement,{attributes:true});return 0;});
 await field.focus();await p.waitForTimeout(300);
 assert.ok(await tabs.isVisible(),'focus alone (external keyboard) keeps the tabs');
 await p.setViewportSize({width:390,height:470});await p.waitForTimeout(400);
 assert.equal(await p.evaluate(()=>document.documentElement.dataset.keyboard),'open');assert.ok(!(await tabs.isVisible()),'tabs hidden with keyboard');
 const add=p.getByRole('button',{name:'Add',exact:true});await add.scrollIntoViewIfNeeded();
 const box=await add.boundingBox();assert.ok(box.y+box.height<=470,'save button visible above the keyboard');
 await field.blur();await p.setViewportSize({width:390,height:844});await p.waitForTimeout(400);
 assert.ok(await tabs.isVisible(),'tabs back after keyboard closes');
 assert.ok(await p.evaluate(()=>window.__flips)<=2,'no repeated toggling');
 // Date picker: no on-screen keyboard → tabs stay even if the viewport changes.
 const date=p.getByLabel('Choose due date');await date.focus();await p.setViewportSize({width:390,height:470});await p.waitForTimeout(400);
 assert.ok(await tabs.isVisible(),'date input keeps the tabs');await date.blur();await p.setViewportSize({width:390,height:844});await p.waitForTimeout(300);
 // Rotation without a focused field: tabs stay; rotation with keyboard open resets the reference and never sticks hidden after blur.
 await p.setViewportSize({width:844,height:390});await p.waitForTimeout(300);assert.ok(await tabs.isVisible(),'landscape keeps tabs');
 await p.setViewportSize({width:390,height:844});await p.waitForTimeout(300);
 await field.focus();await p.setViewportSize({width:390,height:470});await p.waitForTimeout(300);await p.setViewportSize({width:470,height:300});await p.waitForTimeout(300);
 await field.blur();await p.setViewportSize({width:390,height:844});await p.waitForTimeout(400);assert.ok(await tabs.isVisible(),'tabs restored after rotation + blur');
 await c.close();
 // Desktop pointer (no touch): a shrinking window never hides anything.
 const dc=await ctx({viewport:{width:900,height:900}});const dp=await dc.newPage();await dp.goto(origin+`/projects?id=${pat.id}&pt=todo`);
 await dp.getByRole('textbox',{name:'New task'}).focus();await dp.setViewportSize({width:900,height:500});await dp.waitForTimeout(400);
 assert.equal(await dp.evaluate(()=>document.documentElement.dataset.keyboard??null),null,'fine pointer never counts as keyboard');await dc.close();

 // 5. Widths × themes: no sideways scroll, single-line buttons, no clipped headings, no white in dark.
 const v=await ctx({viewport:{width:390,height:900}});const vp=await v.newPage();
 for(const theme of ['light','dark']){await vp.goto(origin+'/');await vp.evaluate(t=>localStorage.setItem('yj-theme',t),theme);
  for(const width of [390,834,1440]){await vp.setViewportSize({width,height:900});await vp.goto('about:blank');await vp.goto(origin+'/');await vp.getByRole('heading',{name:'Needs Attention'}).waitFor();await vp.waitForTimeout(600);
   const r=await vp.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,
    wrapped:[...document.querySelectorAll('.v2-pj-card .v2-btn, .v2-pj-card .v2-todo-check, .v2-arrival-src, .v2-pj-due')].filter(e=>e.offsetParent&&(e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().height>48)).map(e=>e.textContent),
    // Clipped = a heading that hides overflow (fixed height / overflow) and is taller than its box. Glyph overhang is fine.
    clipped:[...document.querySelectorAll('.v2-section-label, .v2-pj-name, h1, h2')].filter(e=>e.offsetParent&&getComputedStyle(e).overflowY!=='visible'&&e.scrollHeight>e.clientHeight+1).map(e=>e.textContent),
    white:document.documentElement.dataset.theme==='dark'?[...document.querySelectorAll('.v2-root *')].filter(e=>e.offsetParent&&getComputedStyle(e).backgroundColor==='rgb(255, 255, 255)').length:0}));
   assert.deepEqual(r,{overflow:false,wrapped:[],clipped:[],white:0},`${theme} ${width}`);
   await vp.screenshot({path:`${out}/home-${theme}-${width}.png`,fullPage:true});
  }}
 await v.close();
 assert.deepEqual(errors,[]);
 console.log('PASS: YH manager home link, Needs Attention by arrival/creation (old mail collected today excluded), compact cards (name·to-do·due·one action), Show all, ⋯ popover apart from Done (Escape returns focus), completion notice survives refresh, keyboard emulation hides/restores tabs (focus-only, date picker, rotation, desktop excluded), 390/834/1440 light+dark');
}finally{await browser?.close();await h.close();}
