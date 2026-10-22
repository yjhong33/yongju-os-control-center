// UX-10: Midnight design system, English UI, carousel + page dots, popover menu, confirm dialog, floating bar, weather
// capsule. Built Worker + isolated D1 with synthetic data (tests/ux09-seed.mjs); nothing reaches Google, Gmail or Notion.
// Missing-English check: app-owned labels (buttons, tabs, links, headings, badges, field labels, placeholders) must be English.
// Korean is allowed only where the same text exists in data the app received (API responses, the stored snapshot files,
// the dev-history JSON) — user data, mail and source text stay as written and never fail this check.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seed,today} from './ux09-seed.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=5291,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const out='.sites-runtime/ux10-design';mkdirSync(out,{recursive:true});
const HANGUL=/[가-힣]/,RUN=/[가-힣][가-힣\s·,.()0-9-]*[가-힣]|[가-힣]/g;
const DATA_FILES=['lib/projects/patent-snapshot.mjs','lib/projects/lam-onboarding-snapshot.mjs','lib/projects/dev-history.generated.json','app/components/v2/project/dev-history.tsx','tests/ux09-seed.mjs'];
const norm=t=>t.replace(/\s+/g,' ').trim();
try{
 await h.login();const {pat,lam}=await seed(h);
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const ck=h.session().split(';')[0],i=ck.indexOf('='),externalRequests=[];
 const ctx=async(opts,theme)=>{const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,...opts});await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);c.on('request',r=>{const u=new URL(r.url());if(u.origin!==origin)externalRequests.push(u.origin);});if(theme)await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);return c;};
 const errors=[];

 // 1. Midnight is the default; English document; the gradient layer and token surfaces exist.
 const c=await ctx({});const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 const apiBodies=[];p.on('response',async r=>{if(r.url().includes('/api/')&&/json/.test(r.headers()['content-type']??''))apiBodies.push(await r.text().catch(()=>''));});
 await p.goto(origin+'/');await p.getByRole('heading',{name:/Needs Attention/}).waitFor();
 const doc=await p.evaluate(()=>({lang:document.documentElement.lang,theme:document.documentElement.dataset.theme,bg:getComputedStyle(document.body).backgroundColor,
  glow:getComputedStyle(document.querySelector('.v2-root')).backgroundImage})); // UX-12: the gradient is part of the root background, no fixed layer
 assert.equal(doc.lang,'en');assert.equal(doc.theme,'dark','Midnight by default');assert.equal(doc.bg,'rgb(14, 15, 17)','graphite base (UX-11)');assert.match(doc.glow,/gradient/,'background gradient layer');

 // 2. Home carousel: one card per slide, the next one peeks; capsule = current page; dots follow scroll and move pages.
 const car=p.locator('[aria-roledescription="carousel"]').first();await car.waitFor();
 const slides=car.locator('[aria-roledescription="slide"]');const n=await slides.count();assert.ok(n>=2,'seeded projects give ≥2 slides: '+n);
 const dots=car.getByRole('button',{name:/^Page \d+ of \d+$/});assert.equal(await dots.count(),n);
 const mark=async k=>dots.nth(k).locator('.v2-dot-mark').evaluate(e=>e.getBoundingClientRect().width);
 assert.equal(await dots.nth(0).getAttribute('aria-current'),'true');assert.ok(await mark(0)>=18&&await mark(1)<=8,'capsule vs dot');
 const db=await dots.nth(1).boundingBox();assert.ok(db.width>=44&&db.height>=44,'dot target 44px');
 const peek=await car.evaluate(e=>{const t=e.querySelector('.v2-carousel-track'),s=t.children;return s[1].getBoundingClientRect().left<t.getBoundingClientRect().right;});assert.ok(peek,'next card peeks');
 await dots.nth(1).click();await p.waitForFunction(()=>document.querySelectorAll('.v2-dot-btn')[1]?.getAttribute('aria-current')==='true');
 await p.waitForFunction(()=>document.querySelector('.v2-carousel-track').scrollLeft>0,null,{timeout:3000}); // dot moved the track
 await p.waitForTimeout(500);assert.equal(await dots.nth(1).getAttribute('aria-current'),'true','index stays on page 2 once the scroll settles');
 assert.match(await car.locator('[aria-live="polite"]').innerText(),new RegExp(`Page 2 of ${n}`));
 await car.locator('.v2-carousel-track').evaluate(e=>e.scrollTo({left:0}));await p.waitForFunction(()=>document.querySelectorAll('.v2-dot-btn')[0]?.getAttribute('aria-current')==='true');
 const tiles=await car.locator('.v2-tile').evaluateAll(es=>es.map(e=>getComputedStyle(e).backgroundImage));assert.ok(tiles.length>=2&&tiles.every(b=>/gradient/.test(b)),'colour icon tiles');

 // 3. Popover menu (menu button pattern): keyboard open, arrows, End, Escape returns focus; outside tap closes; on screen.
 const card=p.locator(`[data-project-row="${pat.id}"]`),trigger=card.getByRole('button',{name:'Project actions'});
 await trigger.scrollIntoViewIfNeeded();assert.equal(await trigger.getAttribute('aria-haspopup'),'menu');assert.equal(await trigger.getAttribute('aria-expanded'),'false');
 await trigger.focus();await p.keyboard.press('Enter');const menu=p.getByRole('menu',{name:'Project actions'});await menu.waitFor();
 await p.waitForFunction(()=>document.activeElement?.getAttribute('role')?.startsWith('menuitem'));
 assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Push to tomorrow','first item focused');
 await p.keyboard.press('ArrowDown');assert.match(await p.evaluate(()=>document.activeElement.textContent),/Pin to Home/);
 await p.keyboard.press('End');assert.match(await p.evaluate(()=>document.activeElement.textContent),/Complete whole project/);
 await p.keyboard.press('ArrowDown');assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Push to tomorrow','wraps around');
 const box=await menu.boundingBox();assert.ok(box.x>=11&&box.x+box.width<=390-11&&box.y>=11&&box.y+box.height<=844-11,'menu inside the 12px margin '+JSON.stringify(box));
 assert.equal(await trigger.getAttribute('aria-expanded'),'true');
 await p.keyboard.press('Escape');await menu.waitFor({state:'detached'});assert.ok(await trigger.evaluate(e=>e===document.activeElement),'Escape returns focus');
 await trigger.click();await menu.waitFor();await p.mouse.click(5,300);await menu.waitFor({state:'detached'});
 await p.screenshot({path:`${out}/home-midnight-390.png`});

 // 4. Confirm dialog: "Complete whole project…" asks first (Cancel focused); Escape cancels and nothing changes.
 const before=(await (await h.fetch('/api/projects/'+pat.id)).json()).item;
 await trigger.click();await p.getByRole('menuitem',{name:/Complete whole project/}).click();
 const dlg=p.getByRole('dialog',{name:'Complete the whole project?'});await dlg.waitFor();
 assert.equal(await p.evaluate(()=>document.activeElement?.textContent),'Cancel','Cancel focused first');
 await p.screenshot({path:`${out}/dialog-midnight-390.png`});
 await p.keyboard.press('Escape');await dlg.waitFor({state:'hidden'});
 const after=(await (await h.fetch('/api/projects/'+pat.id)).json()).item;assert.equal(after.status,before.status);assert.equal(after.version,before.version,'cancel writes nothing');
 assert.ok(await trigger.evaluate(e=>e===document.activeElement),'focus returns after the dialog');

 // 5. Floating bar + weather capsule + Needs Attention on the first screen, at phone widths.
 for(const [w,hh] of [[360,640],[390,664],[430,740]]){await p.setViewportSize({width:w,height:hh});await p.goto(origin+'/');await p.getByRole('heading',{name:/Needs Attention/}).waitFor();await p.waitForTimeout(300);
  const m=await p.evaluate(()=>{const bar=document.querySelector('nav.v2-tabs'),b=bar.getBoundingClientRect(),s=getComputedStyle(bar),act=bar.querySelector('[aria-current="page"]');
   const pill=document.querySelector('.v2-weather-pill').getBoundingClientRect(),link=document.querySelector('.v2-weather-src')?.getBoundingClientRect();
   const head=[...document.querySelectorAll('h2')].find(e=>e.textContent.startsWith('Needs Attention')).getBoundingClientRect(),first=document.querySelector('#must-list .v2-row')?.getBoundingClientRect();
   return {gap:innerHeight-b.bottom,side:b.left,radius:parseFloat(s.borderTopLeftRadius),active:getComputedStyle(act).backgroundColor,activeRadius:parseFloat(getComputedStyle(act).borderTopLeftRadius),
    pillH:pill.height,pillCenter:pill.top+pill.height/2,linkCenter:link?link.top+link.height/2:null,pillClip:document.querySelector('.v2-weather-pill').scrollWidth>document.querySelector('.v2-weather-pill').clientWidth+1,
    head:head.bottom,first:first?.bottom??Infinity,barTop:b.top,overflow:document.documentElement.scrollWidth>innerWidth};});
  assert.ok(Math.abs(m.gap-8)<=1&&m.side>=11,`${w}: floating bar ${m.gap}/${m.side}`);assert.ok(m.radius>=24&&m.activeRadius>=20,'rounded bar, capsule tab');assert.notEqual(m.active,'rgba(0, 0, 0, 0)','active tab filled');
  assert.ok(m.pillH>=30&&m.pillH<=34&&!m.pillClip,`${w}: weather capsule ${m.pillH}`);if(m.linkCenter!==null)assert.ok(Math.abs(m.pillCenter-m.linkCenter)<=1.5,`${w}: capsule and link share a centre line (${m.pillCenter}/${m.linkCenter})`);
  assert.ok(m.head<=m.barTop&&m.first<=m.barTop,`${w}×${hh}: Needs Attention above the bar`);assert.equal(m.overflow,false);
  await p.screenshot({path:`${out}/home-first-midnight-${w}.png`});}

 // 6. Widths × themes on the main screens: no sideways scroll, no white surfaces in Midnight, English app labels.
 const corpus=[...DATA_FILES.map(f=>readFileSync(f,'utf8'))];
 const pages=[['home','/'],['calendar',`/calendar?date=${today}&view=week&show=google,lam`],['projects','/projects'],['tasks',`/projects?id=${pat.id}&pt=todo`],['schedule',`/projects?id=${pat.id}&pt=schedule`],['patent',`/projects?id=${pat.id}&pt=patent`],['mail',`/projects?id=${pat.id}&pt=materials&mail=t-a`],['grants',`/projects?id=${pat.id}&pt=grants`],['lam',`/projects?id=${lam.id}&pt=onboarding`],['learning',`/projects?id=${lam.id}&pt=learning`],['settings','/settings'],['connections','/settings#connections'],['records','/settings#records'],['more','/settings#more'],['archive','/archive'],['search','/search']];
 const missing=new Set();
 for(const theme of ['dark','light']){const v=await ctx({},theme);const vp=await v.newPage();vp.on('pageerror',e=>errors.push(e.message));
  vp.on('response',async r=>{if(r.url().includes('/api/')&&/json/.test(r.headers()['content-type']??''))corpus.push(await r.text().catch(()=>''));});
  for(const width of [360,390,430,1440])for(const [name,path] of pages){await vp.setViewportSize({width,height:844});await vp.goto(origin+path);await vp.waitForLoadState('networkidle');await vp.waitForTimeout(250);
   const r=await vp.evaluate(()=>{const vis=e=>e.offsetParent!==null||getComputedStyle(e).position==='fixed';
    const own=[...document.querySelectorAll('.v2-root button, .v2-root a, .v2-root [role=tab], .v2-root [role=menuitem], .v2-root h1, .v2-root h2, .v2-root h3, .v2-root .v2-section-label, .v2-root .v2-badge, .v2-root label > span, .v2-root summary, .v2-root dt, .v2-root th')]
     .filter(vis).filter(e=>!e.closest('[lang="ko"]'));
    const texts=own.flatMap(e=>[e.getAttribute('aria-label')??'',e.getAttribute('title')??'',[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ')]);
    const ph=[...document.querySelectorAll('.v2-root [placeholder]')].map(e=>e.getAttribute('placeholder'));
    return {overflow:document.documentElement.scrollWidth>innerWidth+1,texts:[...texts,...ph].filter(t=>/[가-힣]/.test(t)),
     white:document.documentElement.dataset.theme==='dark'?[...document.querySelectorAll('.v2-root *')].filter(e=>e.offsetParent&&getComputedStyle(e).backgroundColor==='rgb(255, 255, 255)').length:0};});
   assert.equal(r.overflow,false,`overflow ${theme} ${width} ${name}`);assert.equal(r.white,0,`white surface in Midnight ${width} ${name}`);
   const data=norm(corpus.join('\n'));
   for(const t of r.texts)for(const run of norm(t).match(RUN)??[])if(!data.includes(run))missing.add(`${name}: “${run}” in “${norm(t).slice(0,80)}”`);
   if(width!==430&&['home','calendar','projects','patent','mail','settings','connections'].includes(name))await vp.screenshot({path:`${out}/${name}-${theme==='dark'?'midnight':'light'}-${width}.png`,fullPage:width!==1440&&name!=='home'});}
  await v.close();}
 assert.deepEqual([...missing],[],'Korean app-owned text (not found in any data the app received):\n'+[...missing].join('\n'));
 // Self-check: the same rule flags an app-style Korean label that no data contains. (Short common words that also occur in
 // data can slip through this page-level check; tests/ui-english.test.mjs scans the source for those.)
 {const probe='화면표시검사용라벨';const data=norm(corpus.join('\n'));assert.ok((probe.match(RUN)??[]).some(r=>!data.includes(r)),'the missing-English rule can fail');}
 assert.ok(HANGUL.test(corpus.join('')),'the check really saw Korean data');
 assert.deepEqual(errors,[],'page errors');assert.deepEqual([...new Set(externalRequests)],[],'no third-party image, font or tracking requests across all screens');
 console.log('PASS: Midnight default (lang=en, graphite #0E0F11, gradient layer); carousel slides/peek, capsule+dots follow scroll and move pages, 44px dot targets, live "Page n of m"; colour icon tiles; popover menu keyboard (Enter/arrows/End/wrap/Escape focus return), outside tap, 12px margin; confirm dialog (Cancel first, Escape writes nothing, focus return); floating bar 8px gap + capsule tab; weather capsule centred with its link, not clipped; Needs Attention above the bar at 360/390/430; 16 screens × 360/390/430/1440 × Midnight/Light: no overflow, no white in Midnight, no Korean app labels (Korean data kept)');
}finally{await browser?.close();await h.close();}
