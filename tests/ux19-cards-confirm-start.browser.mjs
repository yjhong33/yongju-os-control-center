// UX-19: Next Actions card spacing, Needs Attention Confirm (real POST /api/library/:id/confirm and GET /api/library?view=attention
// from Codex's MAIL-CONFIRM backend 7dbca7c, integrated here, on the built Worker with migration 0025 applied to the isolated D1),
// and the YH-only start screen / installed-app icons.
// Built Worker + isolated D1 + synthetic owner + installed Chrome (emulation, not a real Android device). The only injected
// faults are confirm POSTs answered 503 (storage_unavailable / schema_required) or held open by Playwright routing to show the
// failure, blocked and saving states; every
// confirmation that is reported as saved went through the real route into D1 and is read back from D1.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seedUx19} from './ux19-seed.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=Number(process.env.YONGJU_UI_TEST_PORT??5392),origin=`http://127.0.0.1:${port}`,out='docs/evidence/ux-19/after';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port});let browser;
try{
 assert.equal((await h.login()).status,303);
 const s=await seedUx19(h),db=h.db();
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const ctx=async(width,theme='dark')=>{const c=await browser.newContext({viewport:{width,height:width<1024?900:1000},isMobile:width<1024,hasTouch:width<1024,deviceScaleFactor:2});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);return c;};
 const home=async p=>{await p.goto(origin+'/',{waitUntil:'networkidle'});await p.locator('#pj-h').waitFor();await p.locator('.yh-launch').waitFor({state:'detached'});};
 const touch=async(p,scope)=>p.evaluate(sel=>[...document.querySelectorAll(`${sel} a[href], ${sel} button`)].filter(e=>e.offsetParent).filter(e=>{const r=e.getBoundingClientRect(),st=getComputedStyle(e);
  const inline=e.tagName==='A'&&st.display==='inline'&&e.closest('p,li span,.v2-meta');return !inline&&(r.width<44||r.height<44);}).map(e=>`${e.className} ${e.textContent}`),scope);

 // 1. Next Actions: title → next action is the same 15–21px on every card (1, 2 and 3-line names, a two-line task, no task),
 //    nothing overlaps, cards stay two columns on phones, every control keeps a 44px target.
 for(const [w,theme] of [[360,'dark'],[390,'dark'],[430,'dark'],[1440,'dark'],[390,'light']]){const c=await ctx(w,theme),p=await c.newPage();await home(p);
  const cards=await p.evaluate(()=>[...document.querySelectorAll('.v2-pj-stack > .v2-pj-card')].map(card=>{const r=e=>e.getBoundingClientRect();
   const name=r(card.querySelector('.v2-pj-name-text')),act=card.querySelector('.v2-pj-task .v2-pj-action, .v2-pj-step .v2-pj-action, .v2-pj-set'),a=r(act);
   const top=act.matches('.v2-pj-set')?r(act.querySelector('svg')).top:a.top,check=card.querySelector('.v2-todo-check'),more=card.querySelector('.v2-pj-more');
   return {name:card.querySelector('.v2-pj-name-text').textContent,x:Math.round(r(card).left),y:Math.round(r(card).top),h:r(card).height,gap:top-name.bottom,lines:Math.round(name.height/20),
    nameBox:r(card.querySelector('.v2-pj-name')).height,check:check?Math.min(r(check).width,r(check).height):null,moreBottom:more?r(more).bottom:null,checkTop:check?r(check).top:null,
    clipped:card.querySelector('.v2-pj-name-text').scrollHeight>card.querySelector('.v2-pj-name-text').clientHeight+1,inside:a.bottom<=r(card).bottom+1};}));
  assert.equal(cards.length,4,'four cards');
  if(w<1024)assert.equal(new Set(cards.map(c=>c.x)).size,2,`${w}: two columns`);
  for(const c of cards){assert.ok(c.gap>=5&&c.gap<=11,`${w} ${theme} ${c.name}: title → action ${c.gap.toFixed(1)}px`);assert.ok(!c.clipped&&c.inside,`${w} ${c.name}: not clipped`);
   assert.ok(c.nameBox>=44,`${w} ${c.name}: name target ${c.nameBox}`);if(c.check!==null){assert.ok(c.check>=44,'44px check');assert.ok(c.moreBottom<=c.checkTop+4,`${w} ${c.name}: ⋯ above the check`);}}
  const gaps=cards.map(c=>c.gap);assert.ok(Math.max(...gaps)-Math.min(...gaps)<=3,`${w}: same spacing on every card ${gaps}`);
  // A one-line title leaves no empty band: the card is exactly as tall as its content (name line + gap + action rows + padding).
  const one=cards.find(c=>c.lines===1&&/특허/.test(c.name));if(one)assert.ok(one.h<=108,`${w}: one-line card height ${one.h}`);
  assert.deepEqual(await touch(p,'.v2-pj-stack'),[],`${w}: 44px targets in cards`);
  if(theme==='dark')await p.locator('.v2-pj-stack').screenshot({path:`${out}/cards-${w}.png`});else await p.screenshot({path:`${out}/home-light-${w}.png`,fullPage:true});
  if(w===390&&theme==='dark'){await p.addStyleTag({content:'.v2-root{font-size:21px}'});await p.waitForTimeout(100);
   const big=await p.evaluate(()=>[...document.querySelectorAll('.v2-pj-stack > .v2-pj-card')].map(card=>{const n=card.querySelector('.v2-pj-name-text').getBoundingClientRect(),a=card.querySelector('.v2-pj-task, .v2-pj-step, .v2-pj-set').getBoundingClientRect();return a.top-n.bottom;}));
   assert.ok(big.every(g=>g>=0),'large text: no overlap '+big);await p.locator('.v2-pj-stack').screenshot({path:`${out}/cards-large-text-390.png`});}
  await c.close();}

 // 2. Needs Attention Confirm.
 const row=async id=>(await db.prepare('SELECT confirmed_at AS c, read_at AS r, archived_at AS a FROM library_items WHERE id=?').bind(id).first());
 const c=await ctx(390),p=await c.newPage();await home(p);
 const count=p.locator('[data-must-count]'),rows=p.locator('#must-list .v2-arrival');
 assert.equal((await count.innerText()).trim(),'5 to confirm · 5 total','count covers the rows behind Show more');assert.equal(await rows.count(),3);
 assert.equal(await p.getByRole('link',{name:'Archive'}).getAttribute('href'),'/archive');
 const first=rows.nth(0),firstId=s.mails[0];
 assert.equal(await first.locator('.v2-dot').getAttribute('data-read'),null);
 const orig=first.getByRole('link',{name:/Open the original of/});assert.match(await orig.getAttribute('href'),/^https:\/\/mail\.google\.com\/mail\/.*#inbox\/ux19a$/);assert.equal(await orig.getAttribute('target'),'_blank');
 assert.deepEqual(await touch(p,'.v2-role-attention'),[],'44px targets in Needs Attention (Original is an inline link in the meta line)');
 const widths=await p.evaluate(()=>[...document.querySelectorAll('#must-list .v2-arrival')].map(r=>({row:r.getBoundingClientRect().width,title:r.querySelector('.v2-arrival-main').getBoundingClientRect().width})));
 assert.ok(widths.every(x=>x.title>=x.row*0.55),'title keeps most of the row '+JSON.stringify(widths));
 await p.locator('.v2-role-attention').screenshot({path:`${out}/attention-open-390.png`});
 // Opening the material (title) does not confirm it.
 await first.locator('.v2-arrival-title').click();await p.waitForURL(/\/library\//);await p.waitForLoadState('networkidle');
 assert.equal((await row(firstId)).c,null,'opening the title never confirms');await home(p);
 assert.equal((await count.innerText()).trim(),'5 to confirm · 5 total');
 // Failure: one PATCH answered 503 → stays unconfirmed, short error, Retry.
 let fail=true;await p.route('**/api/library/*/confirm',async r=>{if(fail){fail=false;return r.fulfill({status:503,contentType:'application/json',body:'{"ok":false,"code":"storage_unavailable"}'});}return r.fallback();});
 await first.getByRole('button',{name:/^Confirm /}).click();
 await first.getByRole('alert').waitFor();assert.match(await first.getByRole('alert').innerText(),/Couldn’t save the confirmation/);
 const retry=first.getByRole('button',{name:/^Retry confirming/});assert.equal((await retry.innerText()).trim(),'Retry');
 assert.equal(await first.locator('.v2-dot').getAttribute('data-read'),null);assert.equal((await count.innerText()).trim(),'5 to confirm · 5 total');assert.equal((await row(firstId)).c,null);
 await p.locator('.v2-role-attention').screenshot({path:`${out}/attention-failed-390.png`});
 // Saving: the real PATCH is held until checked; the button is locked (a second tap sends nothing).
 let release,patches=0;const gate=new Promise(r=>{release=r;});
 await p.unrouteAll({behavior:'wait'});await p.route('**/api/library/*/confirm',async r=>{patches++;await gate;return r.fallback();});
 const readBefore=(await row(firstId)).r;await retry.click();const saving=first.locator('.v2-arrival-btn');await p.waitForFunction(()=>document.querySelector('#must-list .v2-arrival .v2-arrival-btn')?.disabled===true);
 assert.equal((await saving.innerText()).trim(),'Saving…');assert.equal(await saving.getAttribute('aria-busy'),'true');
 await saving.click({force:true}).catch(()=>{});await p.waitForTimeout(150);assert.equal(patches,1,'no duplicate save while saving');
 await p.locator('.v2-role-attention').screenshot({path:`${out}/attention-saving-390.png`});
 release();await first.getByText('Confirmed').waitFor();
 assert.equal(await first.locator('.v2-dot').getAttribute('data-read'),'1','dot changes shape (filled → ring)');
 assert.equal(await first.getByRole('button').count(),0,'no Confirm button after success');
 await p.waitForFunction(()=>document.querySelector('[data-must-count]').textContent.trim()==='4 to confirm · 5 total');
 const saved=await row(firstId);assert.ok(saved.c,'confirmed_at saved in D1');assert.equal(saved.a,null,'confirming does not archive');assert.equal(saved.r,readBefore,'Gmail/viewed read_at untouched by Confirm');
 assert.equal(await rows.count(),3,'confirmed mail stays in the list');
 await p.locator('.v2-role-attention').screenshot({path:`${out}/attention-confirmed-390.png`});
 // Reload: the state comes back from the server.
 await p.unrouteAll({behavior:'wait'});await home(p);
 assert.equal((await count.innerText()).trim(),'4 to confirm · 5 total');assert.equal(await rows.nth(0).locator('.v2-arrival-done').count(),1,'still confirmed after reload');
 // A row behind Show more: confirm it there; the count follows.
 await p.getByRole('button',{name:'Show 2 more'}).click();assert.equal(await rows.count(),5);
 const last=rows.nth(4);assert.equal(await last.getByRole('link',{name:/Open the original/}).count(),0,'no original link for a material without one');
 await last.getByRole('button',{name:/^Confirm /}).click();await last.getByText('Confirmed').waitFor();
 await p.waitForFunction(()=>document.querySelector('[data-must-count]').textContent.trim()==='3 to confirm · 5 total');
 assert.equal(await p.getByRole('button',{name:'Show less'}).getAttribute('aria-expanded'),'true','Show more still works after the refresh');
 await p.locator('.v2-role-attention').screenshot({path:`${out}/attention-expanded-390.png`});
 // Archive is separate: archiving an unconfirmed mail removes it from this week's list without confirming it.
 const arch=s.mails[3];assert.equal((await h.fetch(`/api/library/${arch}`,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({archived:true})})).status,200);
 assert.equal((await row(arch)).c,null,'archiving does not confirm');await home(p);assert.equal((await count.innerText()).trim(),'2 to confirm · 4 total');
 // schema_required (backend deployed before migration 0025): no fake success, Confirm disabled with the reason.
 await p.route('**/api/library/*/confirm',r=>r.fulfill({status:503,contentType:'application/json',body:'{"ok":false,"code":"schema_required"}'}));
 await home(p);const open1=rows.filter({has:p.getByRole('button',{name:/^Confirm /})}).first();await open1.getByRole('button',{name:/^Confirm /}).click();
 await p.getByText('Confirming isn’t available yet').waitFor();assert.ok(await open1.getByRole('button').isDisabled(),'blocked, not retried blindly');
 assert.equal((await count.innerText()).trim(),'2 to confirm · 4 total','count unchanged');await p.locator('.v2-role-attention').screenshot({path:`${out}/attention-schema-required-390.png`});
 await p.unrouteAll({behavior:'wait'});
 // More than one server page (100): the count is the server's whole cohort and Show more reads the next page.
 const nowIso=new Date().toISOString(),owner=(await db.prepare('SELECT user_id AS u FROM library_items WHERE id=?').bind(firstId).first()).u;await db.batch(Array.from({length:101},(_,i)=>db.prepare("INSERT INTO library_items(id,user_id,kind,title,source_service,source_ref,dedupe_key,received_on,topic,summary,body,goal_id,project_id,read_at,archived_at,created_at,updated_at) VALUES(?,?, 'other', ?, 'gmail', NULL, ?, ?, NULL, NULL, '[합성]', NULL, NULL, NULL, NULL, ?, ?)")
  .bind(`ux19-bulk-${i}`,owner,`[합성] 대량 자료 ${i}`,`ux19-bulk-${i}`,nowIso.slice(0,10),new Date(Date.now()-3600000-i*1000).toISOString(),nowIso)));
 await home(p);assert.equal((await count.innerText()).trim(),'103 to confirm · 105 total','server summary beyond the first page');
 await p.getByRole('button',{name:'Show 102 more'}).click();await p.waitForFunction(()=>document.querySelectorAll('#must-list .v2-arrival').length===105,null,{timeout:10000});
 // A confirmation beyond page 1 must not be deducted again when page 1's new summary arrives before page 2.
 let releaseTail;const tailGate=new Promise(resolve=>{releaseTail=resolve;});
 await p.route('**/api/library?view=attention&limit=100&offset=100',async route=>{await tailGate;await route.fallback();});
 try {
  const updated=p.waitForResponse(response=>new URL(response.url()).pathname==='/api/library'&&new URL(response.url()).search==='?view=attention'&&response.status()===200);
  await rows.nth(100).getByRole('button',{name:/^Confirm /}).click();
  const fresh=await (await updated).json();assert.equal(fresh.summary.unconfirmed,102);
  await p.waitForTimeout(250);
  assert.equal((await count.innerText()).trim(),'102 to confirm · 105 total','later-page confirmation counted once even while the later page is stale');
 } finally {releaseTail();}
 await p.unrouteAll({behavior:'wait'});
 await c.close();
 for(const w of [360,430,1440]){const c2=await ctx(w),p2=await c2.newPage();await home(p2);assert.deepEqual(await touch(p2,'.v2-role-attention'),[],`${w}: targets`);
  const o=await p2.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth);assert.ok(o,`${w}: no sideways scroll`);
  await p2.locator('.v2-role-attention').screenshot({path:`${out}/attention-${w}.png`});await c2.close();}

 // 3. Start screen: YH only (no Y icon), centred, on the page colour; manifest icons are the YH artwork (same files).
 const manifest=await (await h.fetch('/manifest.webmanifest')).json();assert.equal(manifest.background_color,'#0E0F11');
 for(const icon of manifest.icons){const r=await h.fetch(icon.src);assert.equal(r.status,200,icon.src);assert.match(r.headers.get('content-type')??'',/png/);
  assert.deepEqual(Buffer.from(await r.arrayBuffer()),readFileSync(new URL(`../public${icon.src}`,import.meta.url)),'served icon = repository Moment icon '+icon.src);}
 const shell=await (await h.fetch('/')).text();assert.ok(shell.includes('yh-launch')&&shell.includes('yh-mark'),'static shell starts with the start screen');
 assert.ok(!/yh-launch[\s\S]{0,400}yh-icon/.test(shell),'no Y icon in the static start screen');
 for(const theme of ['dark','light']){const c3=await ctx(390,theme),p3=await c3.newPage();let open;const g=new Promise(r=>{open=r;});
  await p3.route('**/api/life?view=home',async r=>{await g;await r.continue();});await p3.goto(origin+'/',{waitUntil:'domcontentloaded'});await p3.locator('.yh-launch').waitFor();
  const st=await p3.evaluate(()=>{const l=document.querySelector('.yh-launch'),m=l.querySelector('.yh-launch-lockup').getBoundingClientRect();return {icons:l.querySelectorAll('.yh-icon').length,bg:getComputedStyle(l).backgroundColor,cx:Math.abs((m.left+m.right)/2-innerWidth/2),cy:Math.abs((m.top+m.bottom)/2-innerHeight/2),w:m.width};});
  assert.equal(st.icons,0,'no Y icon');assert.ok(st.cx<=1&&st.cy<=1,'centred '+JSON.stringify(st));assert.equal(st.bg,theme==='dark'?'rgb(14, 15, 17)':'rgb(242, 242, 239)');
  await p3.screenshot({path:`${out}/start-${theme}-390.png`});open();await p3.locator('#pj-h').waitFor();await p3.locator('.yh-launch').waitFor({state:'detached'});
  await p3.getByRole('link',{name:'Projects'}).last().click();await p3.waitForURL(/\/projects/);await p3.getByRole('link',{name:'Home'}).last().click();await p3.locator('#pj-h').waitFor();
  assert.equal(await p3.locator('.yh-launch').count(),0,'shown once per cold start');await c3.close();}
 console.log('PASS: UX-19 card spacing (UX-20: 5–11px) on 1/2/3-line titles, two-line task and no task at 360/390/430/1440 (dark+light) and large text; Confirm (MAIL-CONFIRM POST) saving/locked/failed→Retry/schema_required blocked/success persisted in D1 confirmed_at with read_at untouched, reload, Show more, count = server list incl. hidden rows, opening never confirms, archive separate; Curlio start screen (no Y icon) and Moment manifest icons served (UX-20)');
}finally{await browser?.close();await h.close();}
