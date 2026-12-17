// UI polish audit (2026-11-30, user: "build the rules from everything I asked so these small, irritating slips never come
// back, and so you find and fix them yourself even when I don't look"). The machine-checkable half of
// .claude/skills/ui-review (rules P1–P4 in rules.md). On the built Worker with seeded data, Korean UI, 390px, Light and
// Dark, across the main screens and the menus/sheets/dialogs people open most:
//   P1 palette  — no visible colour left from an older palette: neutral greys or warm browns on backgrounds, text or
//                 borders (the dusk palette is violet-tinted; 2026-11-29 the bottom sheet was still #292826).
//   P2 language — in Korean, no visible English words except names (Google, Gmail, 30 Days, Day N, W49…).
//   P3 inline fields — a borderless field typed in place (the week theme) draws no box when focused, nor does the title a
//                 sheet or dialog focuses on opening (2026-11-30).
//   P4 stability — opening Home, My page and 30 Days does not push content around (layout shift ≤ 0.05).
// Fails with the list of offenders; screenshots in OUT.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {HOME_ARC_PATH} from '../lib/ui/gauge-arc.mjs';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const out=process.env.OUT??'.sites-runtime/ui-polish';mkdirSync(out,{recursive:true});
const port=5531,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port,bindings:{ONBOARDING_GATE:'off'}});let b;
const kst=n=>new Date(Date.now()+9*3600e3+n*864e5).toISOString().slice(0,10);

// P1: a colour is "off palette" when it is a visible neutral grey (no tint) or a dark warm grey/brown, between near-black
// and near-white. Warm accents (gold, apricot) are saturated and light creams are bright, so they pass. The whole page is
// scanned, not only the first screen (2026-11-30: a brown segment below the fold in Settings got through).
function scanPalette(){
 // Dark is charcoal since 2026-11-30: near-neutral greys are its palette there; Light stays violet-tinted, so a neutral
 // grey in Light (and a warm brown in either) is still a leftover.
 const dark=document.documentElement.dataset.theme==='dark';
 const off=v=>{const m=v&&v.match(/[\d.]+/g);if(!m)return false;const k=/^color\(srgb/.test(v)?255:1;const [r,g,bb]=m.slice(0,3).map(x=>Number(x)*k),a=m[3]===undefined?1:Number(m[3]);if(a<.35)return false;const mx=Math.max(r,g,bb),mn=Math.min(r,g,bb);if(mx<=30||mn>=236)return false;return (!dark&&mx-mn<8)||(bb<r&&mx-mn<30&&mx<200);};
 // Owner 2026-12-03 explicitly chose muted mineral project colours. Permit only the
 // exact approved project-cell mix, never arbitrary warm surfaces elsewhere.
 const mineralPast=(el,v)=>{
  if(!el.matches('.v2-30d-home-progress i[data-state="past"]'))return false;
  const card=el.closest('.v2-30d-pj[data-pc]');if(!card)return false;
  const expected={blue:'#9fbdd4',green:'#9bcbbb',amber:'#d1bc98',violet:'#b6a5d7',rose:'#d8acbf'};
  if(getComputedStyle(el).getPropertyValue('--pc').trim().toLowerCase()!==expected[card.dataset.pc])return false;
  const probe=document.createElement('span');probe.style.cssText='display:none;background:color-mix(in srgb,var(--pc) 55%,var(--v2-line))';el.parentElement.append(probe);const match=getComputedStyle(probe).backgroundColor===v;probe.remove();return match;
 };
 const found=new Set();
 for(const el of document.querySelectorAll('.v2-root *, .v2-sheet-layer *, dialog, dialog *, .v2-pop, .v2-pop *')){
  const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none'||Number(cs.opacity)===0)continue;
  const ownText=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
  for(const [k,v] of [['background',cs.backgroundColor],['text',ownText?cs.color:''],['border',cs.borderTopStyle!=='none'&&parseFloat(cs.borderTopWidth)>0?cs.borderTopColor:'']])
   if(off(v)&&!(k==='background'&&mineralPast(el,v)))found.add(`${k} ${v} on ${el.tagName.toLowerCase()}.${String(el.className).split(' ').filter(Boolean).slice(0,2).join('.')}`);
 }
 return [...found];
}
// P5: continuous scenery and bare header symbols (owner's Oura direction, 2026-12-01).
function scanLandscape(expectedArc){
 const root=document.querySelector('.v2-root[data-design="landscape"]');if(!root)return [];
 const bad=[];
 if(document.documentElement.dataset.theme!=='dark')bad.push('non-dark appearance became active');
 const line=root.querySelector('.hh-line');
 if(line&&(line.scrollWidth>line.clientWidth+1||line.offsetHeight>parseFloat(getComputedStyle(line).lineHeight)+1))bad.push('greeting wrapped or clipped');
 const chapter=document.querySelector('dialog[open]:has(.insight-chapter-detail)');if(chapter){const r=chapter.getBoundingClientRect(),grip=chapter.querySelector('.v2-pos-sheet-grip').getBoundingClientRect();if(r.top>48||grip.top-r.top>16)bad.push('insight popup/header grip no longer begins near the top safe area');}
 const wavePoint=root.querySelector('.insight-teaser[data-topic="trend"] .insight-wave-endpoint');if(wavePoint&&wavePoint.closest('.insight-wave-immersive')?.getAttribute('data-motion-state')==='done'){const p=wavePoint.getBoundingClientRect(),c=wavePoint.closest('.insight-teaser').getBoundingClientRect();if(p.width>0&&p.height>0&&c.width>0&&c.height>0&&(p.right+20>c.right||p.top-20<c.top||p.bottom+20>c.bottom))bad.push('pattern endpoint or its compact halo is clipped by its card');}
 const ribbons=root.querySelector('.habit-ribbons-plot');if(ribbons&&ribbons.getBoundingClientRect().height>0){for(const band of ribbons.querySelectorAll('.habit-ribbon')){const rate=Number(band.dataset.habitRate),path=band.querySelector('.habit-ribbon-surface');if(path&&path.getBBox().x+path.getBBox().width>Number(band.dataset.endX)+.1)bad.push('habit trail paints beyond its earned progress');if((!band.hasAttribute('data-habit-rate')||rate===0)&&path)bad.push('unknown/zero habit received invented trail fill');}}
 for(const source of root.querySelectorAll('.v2-mentor-by'))if(/[A-Za-z]/.test(source.textContent)&&source.getAttribute('lang')!=='en')bad.push('scholarly attribution lacks its own language tag');
 const todoTitle=root.querySelector('.v2-home-todo-title-link > span');
 if(todoTitle&&todoTitle.scrollWidth>todoTitle.clientWidth+1)bad.push('short todo title is clipped');
 const theme=root.querySelector('.home-hero-week');
 if(theme){const s=getComputedStyle(theme);if(s.backgroundColor!=='rgba(0, 0, 0, 0)'||parseFloat(s.borderTopWidth)>0||s.boxShadow!=='none')bad.push('weekly thought regained a large framed capsule');}
 if(root.querySelector('.v2-home-todo-meta,.v2-home-todo-dots'))bad.push('removed todo metadata/footer returned');
 const themeText=root.querySelector('.hh-week-title > span'),weekLabel=root.querySelector('.hh-week-label');
 if(themeText&&weekLabel){const a=themeText.getBoundingClientRect(),b=weekLabel.getBoundingClientRect();if(Math.abs(a.top+a.height/2-b.top-b.height/2)>3)bad.push('weekly label and concept no longer share a row');}
 if(root.querySelector('.hm-context'))bad.push('removed gauge context line returned');
 const noteField=root.querySelector('.v2-home-todo-note-field');
 if(noteField&&getComputedStyle(noteField).backgroundColor!=='rgba(0, 0, 0, 0)')bad.push('reflection textarea regained a colored box');
 const gauge=root.querySelector('.home-momentum');
 if(gauge&&gauge.querySelectorAll('.hm-tick').length!==4)bad.push('20/40/60/80 gauge marks missing');
 for(const el of root.querySelectorAll('.v2-mobile-top .v2-icon-link')){
  const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;
  const s=getComputedStyle(el);
  if(s.backgroundColor!=='rgba(0, 0, 0, 0)'||s.backgroundImage!=='none'||parseFloat(s.borderTopWidth)>0||s.boxShadow!=='none')bad.push('header icon regained a container');
  if(s.backdropFilter&&s.backdropFilter!=='none')bad.push('header hit area blurs the backdrop');
  if(r.width<44||r.height<44)bad.push('header target below 44px');
 }
 // P6: short Home headings may never fold under their own icon or actions.
 for(const title of root.querySelectorAll('.v2-home-sec-head h2')){
  for(const n of title.childNodes)if(n.nodeType===3&&n.textContent.trim()){
   const range=document.createRange();range.selectNodeContents(n);
   if(range.getClientRects().length>1)bad.push('short Home heading wrapped: '+n.textContent.trim());
  }
 }
 const cards=[...root.querySelectorAll('.v2-pj-stack .v2-pj-card')].filter(c=>c.querySelector('.v2-goal-cells,.v2-30d-home-progress'));
 const gaps=cards.map(c=>c.querySelector('.v2-goal-cells,.v2-30d-home-progress').getBoundingClientRect().top-c.querySelector('.v2-pj-top').getBoundingClientRect().bottom);
 if(gaps.length>1&&Math.max(...gaps)-Math.min(...gaps)>1.1)bad.push('inconsistent project header-to-grid gaps');
 for(const badge of root.querySelectorAll('.v2-period-badge'))if(/\d+d$/.test(badge.textContent))bad.push('lowercase day duration');
 if(document.documentElement.hasAttribute('data-dock-min'))for(const tab of root.querySelectorAll('.v2-tab')){
  if(tab.getBoundingClientRect().width&&parseFloat(getComputedStyle(tab).fontSize)>0)bad.push('collapsed dock retains overlapping labels');
 }
 const growth=root.querySelector('.ii-growth-content');
 if(growth){
  if(root.querySelector('.ii-plan-pin,.ii-pin'))bad.push('removed rule-pinning returned');
  if(getComputedStyle(root,'::before').backdropFilter!=='none')bad.push('scene blur filters content or dock');
  if(root.querySelector('.ii-history-calendar,.ii-hero-tabs,.ii-hero-indicator'))bad.push('removed habit calendar tab returned');
  if(growth.querySelector('.ii-curve-line')&&getComputedStyle(growth.querySelector('.ii-curve-line')).strokeDasharray!=='none')bad.push('observed growth curve is dashed or truncated');
  if(growth.querySelectorAll('.ii-stages li').length!==5)bad.push('growth stages are not the five garden stages');
  if(growth.querySelector('.ii-ring-track')?.getAttribute('d')!==expectedArc)bad.push('habit gauge differs from Home curve');
  if(!getComputedStyle(root,'::before').backgroundImage.includes('rooted-tree.webp'))bad.push('habit growth lost its tree scene');
  if(/기간 내 최대|남은 실천을 모두 지킨 경우의 상한/.test(growth.textContent))bad.push('ambiguous forecast helper returned');
 }
 const hero=root.querySelector('.home-hero');
 if(hero&&getComputedStyle(hero,'::after').content!=='none')bad.push('Home regained a sheet seam');
 const chart=root.querySelector('.ii-growth-hero');
 if(chart&&getComputedStyle(chart).backgroundColor!=='rgba(0, 0, 0, 0)')bad.push('growth graph regained a card');
 return [...new Set(bad)];
}
// P2: visible English in the Korean UI. Names and universal tokens are allowed.
function scanEnglish(){
 const ok=/^(Google|Gmail|Notion|LAM|Day|W\d+|AM|PM|KST|OK|iPhone|Android|Safari|Chrome|Days?|Project|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|PDF|URL|AI|ChatGPT|Claude|Curlio|YONGJU|OS|CC|BY|Open|Meteo|Yongju|Hong)\.?$/;
 const found=new Set();const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 while((n=w.nextNode())){const t=n.textContent.trim();if(!t || /^(James Clear|Will Durant|Matt Cutts|Lally et al\., 2010|Gollwitzer & Sheeran, 2006)$/.test(t))continue;const el=n.parentElement;if(!el||el.closest('script,style,[aria-hidden="true"],.v2-sr-only,[lang="en"]:not(html),input,textarea'))continue;
  if(el.closest('.v2-preset-name')&&/^(Glacier|Lagoon|Dune|Iris|Aurora)$/.test(t))continue;
  const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||Number(cs.opacity)===0)continue;
  const words=t.match(/[A-Za-z][A-Za-z’']+/g)??[];if(words.some(x=>!ok.test(x)))found.add(t.slice(0,80));}
 return [...found];
}
// P3: focus each borderless, transparent field typed in place; it must not draw an outline or ring of its own.
async function scanInlineFields(p){
 const ids=await p.evaluate(()=>[...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=hidden]), textarea')].filter(e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height)return false;const c=getComputedStyle(e);return parseFloat(c.borderTopWidth)===0&&/rgba\(0, 0, 0, 0\)|transparent/.test(c.backgroundColor);}).map((e,i)=>{e.dataset.polishField=String(i);return i;}));
 const found=[];
 for(const i of ids){const f=p.locator(`[data-polish-field="${i}"]`);await f.focus();await p.waitForTimeout(150);
  const s=await f.evaluate(e=>{const c=getComputedStyle(e);return {outline:c.outlineStyle!=='none'&&parseFloat(c.outlineWidth)>0,ring:c.boxShadow!=='none',name:e.id||e.getAttribute('aria-label')||e.placeholder};});
  if(s.outline||s.ring)found.push(`${s.name}: ${s.outline?'outline':''}${s.ring?' ring':''}`);await f.blur();}
 return found;
}
// P4: layout shift while a screen opens (shifts without recent input, first 4 s).
// P3b: a sheet or dialog that moves focus to its title (not a field) draws no box around it (2026-11-30, "항목 바꾸기").
const focusBox=p=>p.evaluate(()=>{const e=document.activeElement;if(!e||e===document.body||e.matches('input,textarea,select,button,a,[role=button],[role=menuitem]'))return null;const c=getComputedStyle(e);
 return (c.outlineStyle!=='none'&&parseFloat(c.outlineWidth)>0)||c.boxShadow!=='none'?`${e.tagName.toLowerCase()} "${e.textContent.trim().slice(0,20)}"`:null;});
async function shiftOf(p,path){
 await p.goto(origin+path);await p.evaluate(()=>{window.__cls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value;}).observe({type:'layout-shift',buffered:true});});
 await p.waitForTimeout(4000);return p.evaluate(()=>window.__cls);
}

try{await h.login();
 b=await chromium.launch(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{});const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 // Seed: a 30 Days challenge started 10 days ago with a few checks, an event today, a project.
 await h.fetch('/api/calendar/local/events',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({opId:'polish-seed-0001',eventId:'polish0001',title:'송 푸켓',allDay:true,start:kst(0),end:kst(1)})});
 await h.fetch('/api/life',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'project',title:'앱 개발'})});
 const problems=[];let seededChallenge;
 for(const theme of ['light','dark']){
  const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);
  const p=await c.newPage();
  if(theme==='light'){await p.goto(origin+'/');await p.waitForTimeout(1500);seededChallenge=await p.evaluate(async start=>{
    await fetch('/api/life/personal-os/bootstrap',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({clientMutationId:crypto.randomUUID()})});
    const made=await fetch('/api/life/30days/projects',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({title:'아침 루틴',start,end:new Date(Date.parse(start)+29*864e5).toISOString().slice(0,10),items:[{label:'기상 직후 물 한 잔 마시기'},{label:'운동'},{label:'독서'}],clientMutationId:crypto.randomUUID()})});return(await made.json()).challenge.id;},kst(-9));assert.ok(seededChallenge);}
  const look=async tag=>{
   // Cold hydration may outlive a fixed pause under build/browser contention.
   // Assert that the real screen is ready; never scan or exempt the temporary launch cover.
   await p.locator('.yh-launch').waitFor({state:'hidden',timeout:30000});
   for(const x of await p.evaluate(scanLandscape,HOME_ARC_PATH))problems.push(`[${theme}] P5 ${tag}: ${x}`);for(const x of await p.evaluate(scanPalette))problems.push(`[${theme}] P1 ${tag}: ${x}`);if(theme==='dark')for(const x of await p.evaluate(scanEnglish))problems.push(`P2 ${tag}: "${x}"`);};
  for(const path of ['/','/calendar','/projects','/projects/30days','/attention','/profile','/settings','/weekly','/weekly?edit=1','/projects/30days?insight=notes','/projects/30days?insight=habits','/projects/30days?insight=hardday','/projects/30days?insight=type']){
   await p.goto(origin+path);await p.waitForTimeout(2200);
   // Hydration can open the sheet late under load. Inspect its settled geometry, not its entrance translation.
   if(path.includes('insight=')){const sheet=p.locator('dialog[open] .v2-pos-sheet-box');await sheet.waitFor();await sheet.evaluate(el=>Promise.all(el.getAnimations().filter(a=>a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));}
   await look(path);await p.screenshot({path:`${out}/${theme}${path.replace(/\W+/g,'-')||'-home'}.png`});
   if(theme==='light')for(const x of await scanInlineFields(p))problems.push(`P3 ${path}: ${x}`);
  }
  // The menus, sheets and dialogs opened most.
  await p.goto(origin+'/');await p.waitForTimeout(2200);
  const more=p.locator('.v2-home-event-more').first();
  // Wait for the explicitly seeded event, not an arbitrary hydration pause.
  await more.waitFor({state:'visible',timeout:15000});
  if(await more.count()){await more.click();await p.locator('.v2-pop').waitFor();await look('home event menu');await p.screenshot({path:`${out}/${theme}-event-menu.png`});
   await p.locator('.v2-pop-item').last().click();await p.locator('.v2-home-event-dialog').waitFor();await look('delete dialog');await p.screenshot({path:`${out}/${theme}-delete.png`});await p.keyboard.press('Escape');}
  else problems.push(`[${theme}] seed: the home event ⋯ menu was not found`);
  await p.goto(origin+'/calendar');await p.waitForTimeout(2200);await p.locator(`[data-date="${kst(0)}"]`).first().click();await p.waitForTimeout(600);
  const row=p.locator('.v2-cal-day-row').first();if(await row.count()){await row.click();await p.locator('.v2-sheet').waitFor();await p.waitForTimeout(400);await look('calendar sheet');{const f=await focusBox(p);if(f)problems.push(`[${theme}] P3 calendar sheet focus box on ${f}`);}await p.screenshot({path:`${out}/${theme}-cal-sheet.png`});}
  await p.goto(origin+`/projects/30days?id=${encodeURIComponent(seededChallenge)}&tab=log`);await p.waitForTimeout(2500);const dots=p.locator('.v2-item-more').first();
  if(await dots.count()){await dots.click();await p.waitForTimeout(500);await look('habit ⋮ menu');
   await p.locator('.v2-pop-item',{hasText:'수정'}).click();await p.locator('.v2-sheet').waitFor();await p.waitForTimeout(500);await look('habit edit sheet');
   {const f=await focusBox(p);if(f)problems.push(`[${theme}] P3 habit edit sheet focus box on ${f}`);}await p.screenshot({path:`${out}/${theme}-habit-edit.png`});await p.keyboard.press('Escape');}
  await p.goto(origin+`/projects/30days?id=${encodeURIComponent(seededChallenge)}&tab=log`);await p.locator('.v2-item-more').first().click();await p.getByRole('menuitem',{name:'현황 보기',exact:true}).click();
  await p.locator('.ii-stages').waitFor();await look('five-stage habit growth');await p.screenshot({path:`${out}/${theme}-growth.png`});
  if(theme==='light')for(const path of ['/','/profile','/projects/30days']){const v=await shiftOf(p,path);if(v>0.05)problems.push(`P4 ${path}: layout shift ${v.toFixed(3)} while opening`);}
  await c.close();
 }
 assert.deepEqual(problems,[],`UI polish audit:\n${problems.join('\n')}`);
 console.log('PASS UI polish: palette (dark-only with retired Light/Dark inputs), Korean copy, inline fields without boxes, no layout shift, bare icons, single-line weather-or-warm greetings and gauge marks — 10 screens + menu, dialog, sheet');
}finally{await b?.close();await h.close?.();}
process.exit(0);
