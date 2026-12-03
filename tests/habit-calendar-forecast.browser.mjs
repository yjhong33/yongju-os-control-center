import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {GREETINGS} from '../lib/home/greetings.mjs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5553',out='.sites-runtime/habit-calendar-forecast';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5553,bindings:{ONBOARDING_GATE:'off'}});let b;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
const shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});const data=await r.json();assert.ok(r.ok,`${path}: ${r.status}`);return data;};
const href=id=>`/projects/30days?id=${encodeURIComponent(id)}`;
async function checkGreetingLayout(page,locale) {
 const lines=[...new Set(Object.values(GREETINGS[locale]).flat())];
 if(locale==='en'){await page.evaluate(()=>document.fonts.ready);assert.equal(await page.evaluate(()=>document.fonts.check('32px "Instrument Serif"')),true);assert.match(await page.locator('.hh-line').evaluate(el=>getComputedStyle(el).fontFamily),/Instrument Serif/);}
 const failures=await page.evaluate(lines=>{
  const head=document.querySelector('.home-hero-head'),line=document.querySelector('.hh-line'),old=line.textContent;
  const bad=[];for(const text of lines){line.textContent=text;const size=line.getBoundingClientRect(),height=parseFloat(getComputedStyle(line).lineHeight);if(size.height>height+1||line.scrollWidth>line.clientWidth+1)bad.push(text);}
  line.textContent=old;return bad;
 },lines);
 assert.deepEqual(failures,[],`${locale} greetings fit one centered line without clipping`);
}
try{
 await h.login();await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 const made=await api('/api/life/30days/projects','POST',{title:'남은 기간 검증',start:shift(-19),end:shift(10),items:[{label:'독서'},{label:'운동'},{label:'회고'}],clientMutationId:crypto.randomUUID()});
 const pid=made.challenge.id,items=made.items,owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(items[0].id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE user_id=? AND project_id=?').bind(shift(-19)+'T00:00:00+09:00',owner.user_id,pid).run();
 for(let i=0;i<19;i++)for(let j=0;j<items.length;j++)if(i<(j===0?13:j===1?3:10))await h.db().prepare('INSERT INTO personal_os_day_checks (user_id,item_id,date,checked_at) VALUES (?,?,?,?)').bind(owner.user_id,items[j].id,shift(i-19),shift(i-19)+'T09:00:00+09:00').run();
 const long=await api('/api/life/30days/projects','POST',{title:'90일 기록',start:shift(-19),end:shift(70),items:[{label:'장기 독서'},{label:'장기 운동'}],clientMutationId:crypto.randomUUID()});
 const edge=await api('/api/life/30days/projects','POST',{title:'반올림 경계',start:shift(-72),end:shift(10),items:[{label:'경계 독서'},{label:'경계 운동'}],clientMutationId:crypto.randomUUID()});
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE user_id=? AND project_id=?').bind(shift(-72)+'T00:00:00+09:00',owner.user_id,edge.challenge.id).run();
 await h.db().batch(Array.from({length:55},(_,i)=>h.db().prepare('INSERT INTO personal_os_day_checks (user_id,item_id,date,checked_at) VALUES (?,?,?,?)').bind(owner.user_id,edge.items[0].id,shift(i-72),shift(i-72)+'T09:00:00+09:00')));
 b=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE??'/usr/bin/chromium'});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 for(const width of [360,390,430,1440])for(const theme of ['light','dark']){
  const c=await b.newContext({viewport:{width,height:950},hasTouch:true,isMobile:width<500});await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await c.addInitScript(t=>{localStorage.setItem('yj-theme',t);localStorage.setItem('yj-prefs',JSON.stringify({weekFirst:'mon'}));},theme);
  const p=await c.newPage();await p.goto(origin);await p.locator('.hh-line').filter({hasText:/[가-힣]/}).waitFor();if(width===360)await checkGreetingLayout(p,'ko');await p.screenshot({path:`${out}/home-${width}-${theme}.png`,fullPage:true});await p.goto(origin+href(pid)+'&item='+items[0].id);
  await p.locator('.ii-growth-content').waitFor();assert.equal(await p.locator('.ii-history-calendar,.ii-hero-tabs,.ii-hero-indicator').count(),0);
  assert.equal(await p.getByText(/성공까지.*번/).count(),0);assert.match(await p.locator('.ii-curve-cap').innerText(),/남은 \d+회 다 지키면 \d+점/);assert.match(await p.locator('#ii-finish-h').innerText(),/이번 기간/);
  assert.match(await p.locator('.ii-finish-story').innerText(),/24\/30/);await p.waitForTimeout(2100);assert.equal(await p.locator('.ii-curve-ahead').evaluate(el=>getComputedStyle(el).opacity),'1');await p.screenshot({path:`${out}/growth-${width}-${theme}.png`,fullPage:true});
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await p.goto(origin+'/projects');const pulse=p.locator(`.v2-project-card[href*="${pid}"] .v2-30d-home-progress i[data-state="today"]`).first();await pulse.waitFor();assert.equal(await pulse.evaluate(el=>getComputedStyle(el).animationName),'v2-today-breathe');assert.equal(await pulse.evaluate(el=>getComputedStyle(el).animationDuration),'2.4s');
  await p.emulateMedia({reducedMotion:'reduce'});assert.equal(await pulse.evaluate(el=>getComputedStyle(el).animationName),'none');await p.emulateMedia({reducedMotion:'no-preference'});await p.evaluate(()=>document.documentElement.dataset.motion='reduce');assert.equal(await pulse.evaluate(el=>getComputedStyle(el).animationName),'none');
  console.log(width,theme,'direct growth view, no calendar tab, real forecast and reduced motion passed');await c.close();
 }
 const english=await b.newContext({viewport:{width:390,height:950}});await english.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await english.addInitScript(()=>localStorage.setItem('yj-prefs',JSON.stringify({english:true,weekFirst:'sun'})));const ep=await english.newPage();await ep.goto(origin);await ep.locator('.hh-line').filter({hasText:/[A-Za-z]/}).waitFor();assert.doesNotMatch(await ep.locator('.hh-line').innerText(),/[가-힣]/);await checkGreetingLayout(ep,'en');await ep.screenshot({path:`${out}/home-english.png`,fullPage:true});await ep.goto(origin+href(pid)+'&item='+items[0].id);await ep.getByRole('img',{name:/Habit index/}).waitFor();assert.equal(await ep.getByRole('tab',{name:'Monthly record',exact:true}).count(),0);await english.close();console.log('English growth opens directly without calendar');
 const c=await b.newContext({viewport:{width:390,height:950},hasTouch:true,isMobile:true});await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);const p=await c.newPage();
 await p.goto(origin+href(edge.challenge.id)+'&item='+edge.items[0].id);await p.locator('.ii-finish-line').waitFor();assert.match(await p.locator('.ii-finish-line').innerText(),/79\.5%/);assert.match(await p.locator('.ii-forecast-facts').innerText(),/목표는 이번 기간 상한/);console.log('66 of 83 maximum stays 79.5%, not a false 80%');
 await p.goto(origin+href(pid)+'&item='+items[1].id);await p.getByRole('button',{name:'다음 기간 계획',exact:true}).click();const dialog=p.getByRole('dialog',{name:'다음 기간 계획',exact:true});await dialog.getByRole('heading',{name:/다음 30일/}).waitFor();
 const countBefore=(await api('/api/life/30days/projects')).challenges.length;assert.equal((await api('/api/life/30days/projects/'+pid)).challenge.end,shift(10));
 await dialog.getByRole('button',{name:/부터.*개로 시작/}).click();await p.waitForURL(url=>url.searchParams.get('id')!==pid&&!url.searchParams.has('item'));
 const next=await api('/api/life/30days/projects/'+new URL(p.url()).searchParams.get('id'));assert.equal(next.challenge.start,shift(11));assert.equal((await api('/api/life/30days/projects')).challenges.length,countBefore+1);assert.equal((await api('/api/life/30days/projects/'+pid)).challenge.end,shift(10));console.log('explicit next-period creation preserves the original period');await c.close();
}finally{await b?.close();await h.close();}
