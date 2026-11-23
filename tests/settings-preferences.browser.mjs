// Settings (2026-11-22): iOS grouped list whose rows really change the app — Badge on Attention tab, Text size, Reduce
// motion, Default calendar view, Open app to (cold open of "/" only, once per session), Home layout, pages with a back
// row and old anchors. Built Worker, isolated D1, synthetic owner; the Attention summary is a Playwright mock.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=5423,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;const out=process.env.OUT??'.sites-runtime/settings-preferences';mkdirSync(out,{recursive:true});
try{
 await h.login();
 await h.fetch('/api/life/personal-os/bootstrap',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({clientMutationId:crypto.randomUUID()})});
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 // Attention badge: a mocked summary with 7 unconfirmed.
 await c.route('**/api/gmail/attention/summary',r=>r.fulfill({json:{ok:true,state:'connected',badge:7,canDelete:false,byCategory:{},labels:[],sync:{lastSuccessAt:Date.now(),failureCode:null,moreAvailable:false}}}));
 const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(origin+'/settings');await p.getByRole('switch',{name:'Dark mode'}).waitFor();
 // badge visible, then off
 await p.locator('.v2-tab-badge').first().waitFor({timeout:15000});
 await p.getByRole('switch',{name:'Badge on Attention tab'}).click();
 assert.equal(await p.locator('.v2-tab-badge').count(),0,'badge hidden');
 // text size large → html data-text
 await p.getByRole('button',{name:'Large text'}).click();
 assert.equal(await p.evaluate(()=>document.documentElement.dataset.text),'large');
 // reduce motion
 await p.getByRole('switch',{name:'Reduce motion'}).click();
 assert.equal(await p.evaluate(()=>document.documentElement.dataset.motion),'reduce');
 // default view week, open app to calendar
 await p.getByLabel('Default view').selectOption('week');
 await p.getByLabel('Open app to').selectOption('30days');
 assert.equal(await p.locator('.v2-st-pick',{hasText:'Open app to'}).locator('.v2-st-value').innerText(),'30 Days');
 // persisted across reload, applied before paint
 await p.reload();await p.getByRole('switch',{name:'Dark mode'}).waitFor();
 assert.equal(await p.evaluate(()=>document.documentElement.dataset.text),'large','text size survives reload');
 assert.equal(await p.getByRole('switch',{name:'Badge on Attention tab'}).getAttribute('aria-checked'),'false');
 // calendar default view
 await p.goto(origin+'/calendar');await p.locator('[aria-pressed="true"]',{hasText:'Week'}).waitFor({timeout:15000});
 assert.match(p.url(),/view=week/);
 await p.goto(origin+'/calendar?view=day');await p.locator('[aria-pressed="true"]',{hasText:'Day'}).waitFor();
 // Home layout editor via ?edit=layout
 await p.goto(origin+'/?edit=layout');
 await p.locator('.v2-home-editor').waitFor();assert.equal(new URL(p.url()).search,'','?edit=layout is dropped');
 await p.screenshot({path:out+'/home-large.png',fullPage:false});
 // Start screen: new session (new page in a fresh context sharing storage) → '/' goes to 30 Days
 const state=await c.storageState();
 const c2=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,storageState:state});
 const p2=await c2.newPage();await p2.goto(origin+'/');await p2.waitForURL(/\/projects\/30days/,{timeout:20000});
 await p2.locator('.v2-30d-items').first().waitFor({timeout:20000});await p2.screenshot({path:out+'/start-30d-large.png'});
 // Home tab later shows Home
 await p2.goto(origin+'/');await p2.waitForTimeout(2500);assert.equal(new URL(p2.url()).pathname,'/','later Home stays Home');
 // Settings sub pages + back
 await p.goto(origin+'/settings');await p.getByRole('button',{name:/Advanced/}).click();await p.getByRole('heading',{name:'Advanced',exact:true}).waitFor();
 await p.getByRole('button',{name:'Settings'}).click();await p.getByRole('heading',{name:'Settings'}).waitFor();assert.equal(new URL(p.url()).hash,'');
 await p.goto(origin+'/settings#gcal-h');await p.getByRole('heading',{name:'Calendar',exact:true}).waitFor();
 await p.goto(origin+'/settings?new=goal#goals');await p.getByRole('heading',{name:'Areas and goals'}).first().waitFor();
 const sw=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.equal(sw,0);
 // Top bar "+" (2026-11-22): Task · Event · Daily reflection · This week's theme; no Sign out / Test data there.
 await p.goto(origin+'/settings');await p.getByRole('button',{name:'Add',exact:true}).click();
 assert.deepEqual((await p.getByRole('menuitem').allInnerTexts()).map(t=>t.trim()),['Task','Event','Daily reflection','This week’s theme']);
 await p.getByRole('menuitem',{name:'Event'}).click();await p.getByRole('heading',{name:'New event'}).waitFor({timeout:20000});assert.ok(!p.url().includes('new=event'),'?new=event is dropped');
 await p.goto(origin+'/');await p.locator('.v2-capture-btn').waitFor({timeout:30000});await p.getByRole('button',{name:'Add',exact:true}).click();await p.getByRole('menuitem',{name:'Daily reflection'}).click();
 await p.waitForFunction(()=>document.activeElement?.id==='thirty-day-reflection',null,{timeout:20000});
 // Search with no term offers places without a tab.
 await p.goto(origin+'/search');await p.getByRole('navigation',{name:'Go to'}).getByRole('link',{name:'30 Days'}).waitFor();
 // Tasks by when (2026-11-23): add with Today, then move it to Tomorrow from its date button.
 await h.fetch('/api/life',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'project',title:'[합성] 일정 프로젝트'})});
 await p.goto(origin+'/');await p.locator('.v2-capture-btn').click();const sheet=p.locator('dialog.v2-tasks');await sheet.locator('.v2-tasks-project select').selectOption({label:'[합성] 일정 프로젝트'});
 await sheet.locator('#tasks-new-title').fill('[합성] 오늘 할 일');await sheet.locator('.v2-tasks-add-meta').getByRole('button',{name:'Today'}).click();await sheet.getByRole('button',{name:'Add task'}).click();
 await sheet.locator('.v2-tasks-group[data-bucket="today"]').getByText('[합성] 오늘 할 일').waitFor();
 assert.equal(await sheet.locator('.v2-tasks-add-meta').getByRole('button',{name:'Today'}).getAttribute('aria-pressed'),'false','date choice resets after adding');
 await sheet.getByRole('button',{name:/^Today, change date/}).click();await sheet.locator('.v2-tasks-move').getByRole('button',{name:'Tomorrow'}).click();
 await sheet.locator('.v2-tasks-group[data-bucket="tomorrow"]').getByText('[합성] 오늘 할 일').waitFor();
 const bg=await sheet.locator('#tasks-new-title').evaluate(e=>getComputedStyle(e).backgroundColor);assert.equal(bg,'rgba(0, 0, 0, 0)','add field has no fill of its own');
 await p.keyboard.press('Escape');
 // 30 Days › 항목별 기록 (2026-11-23): Mon–Sun of the selected day, the selected day marked.
 await p.goto(origin+'/projects/30days');await p.locator('.v2-30d-history li').first().waitFor({timeout:30000});
 const heads=await p.locator('.v2-30d-section-head .v2-30d-dots-week > span').allInnerTexts();assert.equal(heads.length,7);assert.match(heads[0],/^Mon/);assert.match(heads[6],/^Sun/);
 assert.equal(await p.locator('.v2-30d-section-head .v2-30d-dots-week > span[data-selected]').count(),1,'selected day marked in the head');
 assert.equal(await p.locator('.v2-30d-history li').first().locator('.v2-30d-dot[data-selected]').count(),1,'and in each row');
 assert.deepEqual(errs,[]);
 console.log('PASS settings: badge, text size, reduce motion, default view, open app to, home layout, pages and anchors; top bar + menu; search shortcuts; tasks by when; 30 Days week');
}finally{await browser?.close();await h.close();}

