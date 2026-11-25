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
 // Settings reads in Korean by default since 2026-11-24; these checks use the English labels (English dominant on).
  await c.addInitScript(()=>{try{if(!localStorage.getItem('yj-prefs'))localStorage.setItem('yj-prefs','{"english":true}');}catch{}});
 await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 // Attention badge: a mocked summary with 7 unconfirmed.
 await c.route('**/api/gmail/attention/summary',r=>r.fulfill({json:{ok:true,state:'connected',badge:7,canDelete:false,byCategory:{},labels:[],sync:{lastSuccessAt:Date.now(),failureCode:null,moreAvailable:false}}}));
 const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(origin+'/settings');await p.getByRole('switch',{name:'Badge on Attention tab'}).waitFor();
 // Display rows live on 내 정보 since 2026-11-24, not in All settings.
 assert.equal(await p.getByRole('group',{name:'Appearance'}).count(),0,'no display rows in All settings');
 // badge visible, then off
 await p.locator('.v2-tab-badge').first().waitFor({timeout:15000});
 await p.getByRole('switch',{name:'Badge on Attention tab'}).click();
 assert.equal(await p.locator('.v2-tab-badge').count(),0,'badge hidden');
 await p.goto(origin+'/profile');await p.getByRole('group',{name:'Appearance'}).waitFor();
 assert.equal(await p.getByRole('group',{name:'Text size'}).getByRole('button').count(),2,'two text sizes');
 assert.ok(await p.getByRole('switch',{name:'Language (Korean)'}).isVisible());
 // text size large → html data-text
 await p.getByRole('button',{name:'Large text'}).click();
 assert.equal(await p.evaluate(()=>document.documentElement.dataset.text),'large');
 // reduce motion
 await p.getByRole('switch',{name:'Reduce motion'}).click();
 assert.equal(await p.evaluate(()=>document.documentElement.dataset.motion),'reduce');
 await p.goto(origin+'/settings');await p.getByLabel('Default view').waitFor();
 // default view week, open app to calendar
 await p.getByLabel('Default view').selectOption('week');
 await p.getByLabel('Open app to').selectOption('30days');
 assert.equal(await p.locator('.v2-st-pick',{hasText:'Open app to'}).locator('.v2-st-value').innerText(),'30 Days');
 // persisted across reload, applied before paint
 await p.reload();await p.getByRole('switch',{name:'Badge on Attention tab'}).waitFor();
 assert.equal(await p.evaluate(()=>document.documentElement.dataset.text),'large','text size survives reload');
 assert.equal(await p.getByRole('switch',{name:'Badge on Attention tab'}).getAttribute('aria-checked'),'false');
 // calendar default view
 // 주 시작 (2026-11-25): Sunday first moves Sunday to the front of the month header; Calendar has no top-bar "+".
 await p.goto(origin+'/settings');await p.getByRole('group',{name:'Week starts on'}).getByRole('button',{name:'Sunday'}).click();
 await p.goto(origin+'/calendar?view=month');await p.locator('.v2-cal-wd [role="columnheader"]').first().waitFor({timeout:15000});
 assert.equal(await p.locator('.v2-cal-wd [role="columnheader"]').first().innerText(),'Sun','Sunday first');
 assert.equal(await p.locator('.v2-mobile-top').getByRole('button',{name:'Add',exact:true}).count(),0,'no top-bar + on Calendar');
 await p.goto(origin+'/settings');await p.getByRole('group',{name:'Week starts on'}).getByRole('button',{name:'Monday'}).click();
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
 // Top bar "+": Event · Daily reflection · This week's theme (Task went with the Tasks sheet, 2026-11-23).
 await p.goto(origin+'/settings');await p.getByRole('button',{name:'Add',exact:true}).click();
 assert.deepEqual((await p.getByRole('menuitem').allInnerTexts()).map(t=>t.trim()),['Event','New project','Daily reflection','This week’s theme']);
 await p.getByRole('menuitem',{name:'Event'}).click();await p.getByRole('heading',{name:'New event'}).waitFor({timeout:20000});assert.ok(!p.url().includes('new=event'),'?new=event is dropped');
 await p.goto(origin+'/');await p.locator('.home-hero').waitFor({timeout:30000});await p.getByRole('button',{name:'Add',exact:true}).click();await p.getByRole('menuitem',{name:'Daily reflection'}).click();
 await p.waitForFunction(()=>document.activeElement?.id==='thirty-day-reflection',null,{timeout:20000});
 // Search with no term offers places without a tab.
 await p.goto(origin+'/search');await p.getByRole('navigation',{name:'Go to'}).getByRole('link',{name:'30 Days'}).waitFor();
 // Tasks sheet removed (2026-11-23): no Tasks button on Home; old note links still open Preserved records.
 await p.goto(origin+'/');await p.locator('.home-hero').waitFor({timeout:30000});assert.equal(await p.locator('.v2-capture-btn').count(),0,'no Tasks button');
 await p.goto(origin+'/#tasks-notes');await p.getByRole('heading',{name:'Preserved records'}).waitFor();await p.keyboard.press('Escape');
 // Edit Home: drag a section by its handle below the next one; the row follows the pointer and lands there.
 await p.goto(origin+'/?edit=layout');const sections=p.getByRole('list',{name:'Home sections'});await sections.waitFor();
 const before=await sections.locator('.v2-reorder-label').allInnerTexts();
 const grip=sections.locator('.v2-reorder-grip').first(),gb=await grip.boundingBox(),second=await sections.locator('.v2-reorder-row').nth(1).boundingBox();
 await p.mouse.move(gb.x+gb.width/2,gb.y+gb.height/2);await p.mouse.down();
 for(let k=1;k<=8;k++)await p.mouse.move(gb.x+gb.width/2,gb.y+gb.height/2+(second.height+12)*k/8);
 assert.equal(await sections.locator('.v2-reorder-row[data-active]').count(),1,'row lifted while dragging');
 assert.match(await sections.locator('.v2-reorder-row[data-active]').evaluate(e=>e.style.transform),/translateY/);
 await p.mouse.up();await p.waitForTimeout(300);
 const after=await sections.locator('.v2-reorder-label').allInnerTexts();
 assert.deepEqual(after,[before[1],before[0],...before.slice(2)],'dragged below the next section');
 assert.equal(await sections.locator('.v2-reorder-btns').count(),0,'no up/down buttons');
 // Touch (iOS, 2026-11-23): dragging the handle must move the row, not scroll the page.
 assert.equal(await sections.locator('.v2-reorder-grip').first().evaluate(e=>getComputedStyle(e).touchAction),'none','handle keeps touch-action none');
 const cdp=await p.context().newCDPSession(p);const tb=await sections.locator('.v2-reorder-grip').first().boundingBox(),y0=await p.evaluate(()=>scrollY),order0=await sections.locator('.v2-reorder-label').allInnerTexts();
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:tb.x+tb.width/2,y:tb.y+tb.height/2}]});
 for(let k=1;k<=8;k++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:tb.x+tb.width/2,y:tb.y+tb.height/2+k*9}]});await p.waitForTimeout(16);}
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(300);
 assert.equal(await p.evaluate(()=>scrollY),y0,'page did not scroll during a touch drag');
 assert.deepEqual(await sections.locator('.v2-reorder-label').allInnerTexts(),[order0[1],order0[0],...order0.slice(2)],'touch drag reorders');
 // 30 Days › 항목별 기록 (2026-11-23): Mon–Sun of the selected day, the selected day marked.
 await p.goto(origin+'/projects/30days');await p.locator('.v2-30d-history li').first().waitFor({timeout:30000});
 const heads=await p.locator('.v2-30d-section-head .v2-30d-dots-week > span').allInnerTexts();assert.equal(heads.length,7);assert.match(heads[0],/^Mon/);assert.match(heads[6],/^Sun/);
 assert.equal(await p.locator('.v2-30d-section-head .v2-30d-dots-week > span[data-selected]').count(),1,'selected day marked in the head');
 assert.equal(await p.locator('.v2-30d-history li').first().locator('.v2-30d-dot[data-selected]').count(),1,'and in each row');
 // Top-left back (2026-11-23): below-tab screens show it in place of the brand; Search opened from Home goes back there.
 await p.goto(origin+'/');await p.locator('.home-hero').waitFor();await p.locator('.v2-mobile-top .v2-top-back').count().then(n=>assert.equal(n,0,'no back on a tab'));
 await p.getByRole('link',{name:'Search'}).first().click();await p.waitForURL(/\/search/);
 await p.locator('.v2-mobile-top').getByRole('button',{name:'Back to Home'}).click();await p.waitForURL(u=>new URL(u).pathname==='/');
 await p.goto(origin+'/settings#advanced');await p.locator('.v2-mobile-top').getByRole('button',{name:'Back to Settings'}).click();await p.getByRole('switch',{name:'Badge on Attention tab'}).waitFor();
 await p.goto(origin+'/weekly');await p.locator('.v2-mobile-top').getByRole('button',{name:'Back to Home'}).waitFor();
 // Navigation review (2026-11-23, docs/design/navigation-map.md).
 // Calendar: a day view offers ‹ <Month> back to the month.
 await p.goto(origin+'/calendar?view=day');const calBack=p.locator('.v2-mobile-top .v2-top-back');await calBack.waitFor({timeout:20000});
 assert.match(await calBack.getAttribute('aria-label'),/^Back to (January|February|March|April|May|June|July|August|September|October|November|December)$/);
 await calBack.click();await p.locator('.v2-cal[data-view="month"]').waitFor();assert.equal(await p.locator('.v2-mobile-top .v2-top-back').count(),0,'month view is the root');
 // 30 Days: top-left back instead of the header arrow.
 await p.goto(origin+'/projects/30days');await p.locator('.v2-30d-items').first().waitFor({timeout:30000});assert.equal(await p.locator('.v2-mobile-top .v2-top-back').count(),1);
 // 30 Days › 인사이트 › 달성률 추이: swipe left moves 날짜별 → 요일별.
 await p.getByRole('tab',{name:'인사이트'}).click();const body=p.locator('.v2-30d-trend-body');await body.waitFor({timeout:20000});await body.scrollIntoViewIfNeeded();const bb=await body.boundingBox();
 await p.mouse.move(bb.x+bb.width*0.8,bb.y+bb.height/2);await p.mouse.down();await p.mouse.move(bb.x+bb.width*0.3,bb.y+bb.height/2,{steps:6});await p.mouse.up();
 assert.equal(await p.getByRole('tab',{name:'요일별'}).getAttribute('aria-selected'),'true','swipe moves to 요일별');
 assert.equal(await p.getByRole('tab',{name:'인사이트'}).getAttribute('aria-selected'),'true','the screen tab stays on 인사이트');
 // Projects › Reorder projects (bottom): drag the first card's row below the second and save.
 for(const t of ['가','나'])await h.fetch('/api/life',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'project',title:'[합성] 순서 '+t})});
 await p.goto(origin+'/projects');await p.getByRole('button',{name:'Reorder projects'}).click();const plist=p.getByRole('list',{name:'Projects'});await plist.waitFor();
 const pBefore=await plist.locator('.v2-reorder-label').allInnerTexts();const pg=await plist.locator('.v2-reorder-grip').first().boundingBox(),prow=await plist.locator('.v2-reorder-row').nth(1).boundingBox();
 await p.mouse.move(pg.x+pg.width/2,pg.y+pg.height/2);await p.mouse.down();for(let k=1;k<=8;k++)await p.mouse.move(pg.x+pg.width/2,pg.y+pg.height/2+(prow.height+12)*k/8);await p.mouse.up();await p.waitForTimeout(300);
 await p.getByRole('button',{name:'Save'}).click();await p.getByRole('button',{name:'Reorder projects'}).waitFor();
 const cards=await p.locator('.v2-project-grid > *:not(.v2-project-add)').evaluateAll(es=>es.map(e=>e.textContent));
 assert.ok(cards[0].includes(pBefore[1])&&cards[1].includes(pBefore[0]),'saved order shows on Projects: '+cards.slice(0,2).join(' | '));
 // Settings › Profile › Name (2026-11-23): the header name follows it; clearing it restores the default.
 await p.goto(origin+'/settings');const nameField=p.getByLabel('Name',{exact:true});await nameField.waitFor();
 assert.equal(await nameField.inputValue(),'Yongju Hong');
 await nameField.fill('용주');await nameField.press('Enter');
 await p.goto(origin+'/');await p.locator('#home-hero-greeting').filter({hasText:'용주'}).waitFor({timeout:30000});
 await p.waitForFunction(async()=>(await (await fetch('/api/profile')).json()).profile?.displayName==='용주',null,{timeout:10000});
 await p.locator('#todo-h').filter({hasText:'Kept today'}).waitFor();assert.ok(!/[가-힣]/.test(await p.locator('.v2-home-todo-meta').innerText()),'English to-do card');assert.equal(await p.locator('.v2-mobile-top .v2-brand-compact').isVisible(),false,'no app name on Home');
 await p.goto(origin+'/projects');const brandLink=p.getByRole('link',{name:'용주, Home'}).first();await brandLink.waitFor({timeout:30000});assert.equal((await brandLink.innerText()).trim(),'용주');
 await p.goto(origin+'/settings');await p.getByLabel('Name',{exact:true}).fill('');await p.getByLabel('Name',{exact:true}).blur();
 await p.goto(origin+'/projects');await p.getByRole('link',{name:'Yongju Hong, Home'}).first().waitFor();
 // Start guide (2026-11-24): after onboarding, Home shows three steps that tick themselves; closing hides it.
 await p.evaluate(()=>localStorage.setItem('curlio-guide',JSON.stringify({on:true,done:[]})));
 await p.goto(origin+'/');const guide=p.locator('.v2-guide');await guide.waitFor({timeout:30000});assert.equal(await guide.locator('.v2-guide-count').innerText(),'0/3');
 await p.goto(origin+'/calendar');await p.locator('.v2-cal').waitFor({timeout:20000});await p.goto(origin+'/projects');await p.getByRole('button',{name:'Reorder projects'}).waitFor({timeout:20000});
 await p.goto(origin+'/');await guide.waitFor();assert.equal(await guide.locator('.v2-guide-count').innerText(),'2/3','Calendar and Projects visits tick their steps');
 await guide.getByRole('button',{name:'Close the guide'}).click();assert.equal(await p.locator('.v2-guide').count(),0);
 await p.reload();await p.locator('.home-hero').waitFor();assert.equal(await p.locator('.v2-guide').count(),0,'stays closed');
 // Projects gallery (2026-11-24): the title row clears the top bar; two cards per row; "+" › New project opens the form.
 await p.goto(origin+'/projects');await p.locator('.v2-project-grid').waitFor();
 const geo=await p.evaluate(()=>{const top=document.querySelector('.v2-mobile-top').getBoundingClientRect(),head=document.querySelector('.v2-page-head').getBoundingClientRect(),cards=[...document.querySelectorAll('.v2-project-grid .v2-project-card')].slice(0,2).map(e=>e.getBoundingClientRect());return {gap:head.top-top.bottom,row:cards.length===2&&Math.abs(cards[0].top-cards[1].top)<2&&cards[1].left>cards[0].right,sw:document.documentElement.scrollWidth-innerWidth};});
 assert.ok(geo.gap>=0,'title does not overlap the top bar: '+geo.gap);assert.ok(geo.row,'two cards share a row');assert.equal(geo.sw,0);
 await p.getByRole('button',{name:'Add',exact:true}).click();await p.getByRole('menuitem',{name:'New project'}).click();await p.getByRole('heading',{name:'What are you making?'}).waitFor();
 // New project (2026-11-25): choose a goal project, then its first step asks for the name.
 await p.getByRole('button',{name:/Goal project/}).click();await p.locator('#npf-name').waitFor();
 // Projects gallery: long-press a card and drag it (touch); the order is saved. 30 Days shows its days as rows of ten.
 await p.goto(origin+'/projects');await p.locator('.v2-pj-cell').nth(2).waitFor();
 assert.equal(await p.locator('.v2-project-grid .v2-30d-home-progress').first().evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),10,'30 Days days in rows of ten');
 const pNames=async()=>p.locator('.v2-project-grid .v2-project-card-title').allInnerTexts();const g0=await pNames();
 const dc0=await p.locator('.v2-pj-cell').nth(0).boundingBox(),dc2=await p.locator('.v2-pj-cell').nth(2).boundingBox();
 const tcdp=await p.context().newCDPSession(p);const sy=await p.evaluate(()=>scrollY);
 await tcdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:dc0.x+dc0.width/2,y:dc0.y+dc0.height/2}]});await p.waitForTimeout(650);
 assert.equal(await p.locator('.v2-pj-cell[data-lifted]').count(),1,'held card lifts');
 for(let k=1;k<=10;k++){await tcdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:dc0.x+dc0.width/2+(dc2.x-dc0.x)*k/10,y:dc0.y+dc0.height/2+(dc2.y-dc0.y)*k/10}]});await p.waitForTimeout(20);}
 await tcdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(1200);
 assert.equal(new URL(p.url()).searchParams.has('id'),false,'a drag does not open the card');assert.equal(await p.evaluate(()=>scrollY),sy,'no scroll while dragging');
 const g1=await pNames();assert.deepEqual(g1,[g0[1],g0[2],g0[0],...g0.slice(3)],'moved to the third place');
 await p.reload();await p.locator('.v2-pj-cell').nth(2).waitFor();await p.waitForTimeout(800);assert.deepEqual(await pNames(),g1,'order saved');
 assert.deepEqual(errs,[]);
 console.log('PASS settings: badge, text size, reduce motion, default view, open app to, home layout, pages and anchors; top bar + menu; search shortcuts; Tasks removed; drag reorder; 30 Days week; top-left back; nav review, insights swipe, project reorder; profile name; start guide; projects gallery, long-press drag');
}finally{await browser?.close();await h.close();}

