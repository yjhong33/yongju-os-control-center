import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {weekStartOf} from '../lib/integrations/weekly-concept.mjs';
const origin='http://127.0.0.1:5589',out='.sites-runtime/home-weekly-concepts';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5589,bindings:{ONBOARDING_GATE:'off'}});let browser;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date()),week=weekStartOf(today),shift=n=>new Date(Date.parse(week+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)}),d=await r.json();assert.ok(r.ok,`${path}: ${r.status} ${JSON.stringify(d).slice(0,160)}`);return d;};
try{
 await h.login();await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 const project=(await api('/api/life','POST',{type:'project',title:'기록을 지키는 프로젝트'})).item;
 const original={weekStart:week,title:'2026정리 / 결 만들기',body:'이번 주에 남겨 둔 내용.',projectIds:[project.id],retrospective:'일요일의 돌아보기.'};
 await api('/api/weekly-concepts','PUT',{...original,expectedVersion:0});
 for(const [n,title] of [[-7,'천천히 나의 속도로'],[-14,'읽고, 쓰고, 쉬기']])await api('/api/weekly-concepts','PUT',{weekStart:shift(n),title,body:'지난 주의 생각.\n다음 문장도 그대로.',retrospective:'작은 변화가 있었어요.',expectedVersion:0});
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const cookie=h.session().split(';')[0],eq=cookie.indexOf('=');
 const cases=[320,390,430,1440].flatMap(width=>['ko','en'].map(locale=>({width,locale,large:false}))).concat(['ko','en'].map(locale=>({width:320,locale,large:true}))).filter(c=>!process.env.CONCEPT_CASE||`${c.width}-${c.locale}${c.large?'-large':''}`===process.env.CONCEPT_CASE);
 for(const {width,locale,large} of cases){
  const c=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:true});await c.addCookies([{name:cookie.slice(0,eq),value:cookie.slice(eq+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await c.addInitScript(({locale,large})=>{try{if(!localStorage.getItem('yj-prefs'))localStorage.setItem('yj-prefs',JSON.stringify({english:locale==='en',textSize:large?'large':'default'}));}catch{}},{locale,large});
  const p=await c.newPage(),errors=[],puts=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.method()==='PUT'&&new URL(r.url()).pathname==='/api/weekly-concepts')puts.push(r.postDataJSON());});
  await p.goto(origin);const title=p.locator('.hh-week-title'),edit=p.locator('button.hh-week-edit');await title.waitFor();assert.notEqual(await p.evaluate(()=>document.documentElement.dataset.mail),'off','both account editions share the default Mail visibility');assert.equal(await p.locator('.culio-help').count(),0,'account headers share the personal layout');assert.equal(await p.locator('.hm-context').count(),0);assert.equal(await p.locator('.hm-tick').count(),4);
  const before=await p.locator('.home-hero-week').evaluate(el=>{const r=el.getBoundingClientRect(),label=el.querySelector('.hh-week-label').getBoundingClientRect(),title=el.querySelector('.hh-week-title').getBoundingClientRect(),button=el.querySelector('.hh-week-edit').getBoundingClientRect(),gauge=document.querySelector('.home-momentum').getBoundingClientRect(),greeting=document.querySelector('.home-hero-head').getBoundingClientRect(),caption=document.querySelector('.hm-label').getBoundingClientRect();return{height:r.height,centerGap:Math.abs(label.top+label.height/2-title.top-title.height/2),labelRight:label.right,titleLeft:title.left,buttonWidth:button.width,buttonHeight:button.height,gaugeHeight:gauge.height,greetingGap:greeting.top-caption.bottom,overflow:document.documentElement.scrollWidth>innerWidth+1};});
  assert.ok(before.height<=51&&before.height>=44,JSON.stringify(before));assert.ok(before.centerGap<3);assert.ok(before.titleLeft>=before.labelRight+5);assert.ok(before.buttonWidth>=44&&before.buttonHeight>=44);assert.ok(before.gaugeHeight<208*(large?1.12:1));assert.ok(before.greetingGap>=0&&before.greetingGap<40);assert.equal(before.overflow,false);
  const savedTitle=await title.innerText();await edit.click();const input=p.locator('#hh-week-input');await input.waitFor();assert.equal(await input.inputValue(),savedTitle);assert.equal(await p.evaluate(()=>document.activeElement?.id),'hh-week-input');
  const paint=await input.evaluate(el=>{const s=getComputedStyle(el),form=getComputedStyle(el.form),r=el.closest('.home-hero-week').getBoundingClientRect();return{height:r.height,bg:s.backgroundColor,shadow:s.boxShadow,border:s.borderTopWidth,font:parseFloat(s.fontSize),formBg:form.backgroundColor};});assert.ok(Math.abs(paint.height-before.height)<1);assert.equal(paint.bg,'rgba(0, 0, 0, 0)');assert.equal(paint.formBg,'rgba(0, 0, 0, 0)');assert.equal(paint.shadow,'none');assert.equal(paint.border,'0px');assert.ok(paint.font>=16);
  await input.fill('취소할 문장');await input.press('Escape');await title.waitFor();assert.equal(await title.innerText(),savedTitle);assert.equal(await edit.evaluate(el=>document.activeElement===el),true);
  if(width===390&&locale==='ko'){
   await edit.click();await input.fill('한 걸음씩, 나의 속도로');await p.route('**/api/weekly-concepts',route=>route.request().method()==='PUT'?route.fulfill({status:503,contentType:'application/json',body:'{"ok":false,"code":"storage_unavailable"}'}):route.continue());await input.press('Enter');await p.locator('.hh-week-error').waitFor();assert.equal(await input.inputValue(),'한 걸음씩, 나의 속도로');await p.unroute('**/api/weekly-concepts');await input.press('Enter');await title.waitFor();assert.equal(await title.innerText(),'한 걸음씩, 나의 속도로');
   const updated=(await api('/api/weekly-concepts?weekStart='+week)).item;for(const field of ['body','projectIds','retrospective'])assert.deepEqual(updated[field],original[field]);await p.waitForTimeout(500);
   await edit.click();await input.fill('충돌해도 지킬 문장');await api('/api/weekly-concepts','PUT',{weekStart:week,title:'다른 기기에서 바꾼 컨셉',body:updated.body,projectIds:updated.projectIds,retrospective:updated.retrospective,expectedVersion:updated.version});await input.press('Enter');await p.locator('.hh-week-error').waitFor();assert.equal(await input.inputValue(),'충돌해도 지킬 문장');assert.equal((await api('/api/weekly-concepts?weekStart='+week)).item.title,'다른 기기에서 바꾼 컨셉');await p.locator('.hh-week-error button').click();await title.filter({hasText:'다른 기기에서 바꾼 컨셉'}).waitFor();
   await p.reload();await title.waitFor();assert.equal(await title.innerText(),'다른 기기에서 바꾼 컨셉');
  }
  await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await p.waitForTimeout(300);await p.screenshot({path:`${out}/home-${width}-${locale}${large?'-large':''}.png`});const beforeHistory=puts.length;await title.click();await p.waitForURL(u=>u.pathname==='/weekly');await p.locator('.weekly-history [data-week]').first().waitFor();assert.equal(await p.locator('.v2-weekly-form,input,textarea').count(),0,'history is a read-only journal without title/body editor');assert.equal(await p.locator('.weekly-history [data-week]').count(),2);assert.deepEqual(await p.locator('.weekly-history [data-week]').evaluateAll(es=>es.map(e=>e.dataset.week)),[shift(-7),shift(-14)]);
  const past=p.locator(`.weekly-history [data-week="${shift(-7)}"]`);await past.locator('summary').click();assert.match(await past.locator('.weekly-history-body').innerText(),/지난 주의 생각/);assert.match(await past.locator('.weekly-history-reflection').innerText(),/작은 변화/);assert.equal(puts.length,beforeHistory,'browsing and expanding history never writes records');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await p.screenshot({path:`${out}/history-${width}-${locale}${large?'-large':''}.png`});
  if(width===390&&locale==='ko'){
   await p.route('**/api/weekly-concepts?history=1',route=>route.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"items":[]}'}));await p.reload();await p.locator('.weekly-history .v2-empty').waitFor();assert.equal(await p.locator('.weekly-history [data-week]').count(),0);await p.unroute('**/api/weekly-concepts?history=1');await p.route('**/api/weekly-concepts?history=1',route=>route.fulfill({status:503,contentType:'application/json',body:'{\"ok\":false,\"code\":\"storage_unavailable\"}'}));await p.reload();const alert=p.getByRole('alert');await alert.waitFor();await p.unroute('**/api/weekly-concepts?history=1');await alert.getByRole('button').click();await p.locator('.weekly-history [data-week]').first().waitFor();assert.equal(await p.locator('.weekly-history [data-week]').count(),2,'history retries the read without writing');
  }
  // The journal now has a current-week entry and the global + opens the versioned editor.
  await p.goto(origin+'/weekly');const entry=p.locator('.weekly-current');await entry.waitFor();
  const aligned=await entry.evaluate(el=>{const text=el.querySelector('div').getBoundingClientRect(),action=el.querySelector('a').getBoundingClientRect();return action.left>=text.right+5&&Math.abs(action.top+action.height/2-text.top-text.height/2)<2;});assert.ok(aligned,'current-week action stays alongside its text');
  await entry.getByRole('link').click();await p.locator('.v2-weekly-form input').waitFor();
  const weeklyTitle=p.locator('.v2-weekly-form input').first();const stored=(await api('/api/weekly-concepts?weekStart='+week)).item;
  assert.equal(await weeklyTitle.inputValue(),stored.title);assert.equal(await p.locator('.v2-weekly-form textarea').first().inputValue(),stored.body);
  assert.equal(await p.locator('.v2-weekly-projects button[aria-pressed=true]').count(),1);
  await weeklyTitle.fill(locale==='ko'?'이번 주, 차분히 이어가기':'Keep a steady rhythm');
  await p.locator(".v2-weekly").evaluate(async el=>{await Promise.all(el.getAnimations({subtree:true}).filter(a=>a.playState==="running"&&a.effect.getComputedTiming().iterations===1).map(a=>a.finished.catch(()=>{})));});
  await p.screenshot({path:`${out}/editor-${width}-${locale}${large?'-large':''}.png`});
  await p.locator('.v2-weekly-form button[type=submit]').click();await p.locator('.weekly-current').waitFor();
  const after=(await api('/api/weekly-concepts?weekStart='+week)).item;
  assert.equal(after.title,locale==='ko'?'이번 주, 차분히 이어가기':'Keep a steady rhythm');
  for(const field of ['body','projectIds','retrospective'])assert.deepEqual(after[field],stored[field]);
  await p.reload();await p.locator('.weekly-current p').filter({hasText:after.title}).waitFor();
  if(width===390&&locale==='ko'){
   await p.goto(origin);await p.locator('.home-hero-week').waitFor();await p.locator('button[aria-haspopup=menu]').filter({has:p.locator('svg.lucide-plus')}).click();
   await p.getByRole('menuitem',{name:'이번 주 테마',exact:true}).click();await p.locator('.v2-weekly-form input').waitFor();assert.equal(new URL(p.url()).searchParams.get('edit'),'1');
   await p.route('**/api/weekly-concepts?weekStart=*',r=>r.fulfill({status:503,json:{ok:false,code:'storage_unavailable'}}));await p.reload();await p.getByRole('alert').waitFor();assert.equal(await p.locator('.v2-weekly-form').count(),0,'failed load cannot expose an empty writable draft');await p.unroute('**/api/weekly-concepts?weekStart=*');await p.getByRole('button',{name:'다시 시도',exact:true}).click();await weeklyTitle.waitFor();
   await weeklyTitle.fill('충돌 시 보존할 초안');const latest=(await api('/api/weekly-concepts?weekStart='+week)).item;
   await api('/api/weekly-concepts','PUT',{weekStart:week,title:'다른 창에서 수정한 테마',body:latest.body,projectIds:latest.projectIds,retrospective:latest.retrospective,expectedVersion:latest.version});
   await p.locator('.v2-weekly-form button[type=submit]').click();await p.locator('.v2-weekly-form [role=alert]').waitFor();assert.equal(await weeklyTitle.inputValue(),'충돌 시 보존할 초안');
   await p.getByRole('button',{name:'최신 내용 불러오기',exact:true}).click();await weeklyTitle.waitFor();assert.equal(await weeklyTitle.inputValue(),'다른 창에서 수정한 테마');
   // Remove only this fixture's current-week row to prove the missing-theme Add path.
   await h.db().prepare('DELETE FROM weekly_concept_projects WHERE week_start=?').bind(week).run();
   await h.db().prepare('DELETE FROM weekly_concepts WHERE week_start=?').bind(week).run();
   await p.goto(origin+'/weekly');await p.locator('.weekly-current').getByRole('link',{name:'추가',exact:true}).click();await weeklyTitle.waitFor();assert.equal(await weeklyTitle.inputValue(),'');
   await weeklyTitle.fill('새로운 한 주의 방향');await p.locator('.v2-weekly-form button[type=submit]').click();await p.locator('.weekly-current p').filter({hasText:'새로운 한 주의 방향'}).waitFor();
   assert.equal((await api('/api/weekly-concepts?weekStart='+week)).item.title,'새로운 한 주의 방향');
   // Restore the fixture links for subsequent viewport cases.
   const made=(await api('/api/weekly-concepts?weekStart='+week)).item;await api('/api/weekly-concepts','PUT',{...original,expectedVersion:made.version});
  }
  await p.evaluate(()=>{const prefs=JSON.parse(localStorage.getItem('yj-prefs')||'{}');localStorage.setItem('yj-prefs',JSON.stringify({...prefs,mail:false}));});await p.reload();await p.waitForFunction(()=>document.documentElement.dataset.mail==='off');
  assert.deepEqual(errors,[]);await c.close();console.log(width,locale,large?'large':'default','one-row concept, inline edit/Escape, read-only history and scenery passed');
 }
}catch(e){for(const c of browser?.contexts()??[])for(const p of c.pages())await p.screenshot({path:out+'/failure.png'}).catch(()=>{});throw e;}finally{await browser?.close();await h.close();}
