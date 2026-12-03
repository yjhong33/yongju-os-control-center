import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5585',out='.sites-runtime/habit-date-selection';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5585,bindings:{ONBOARDING_GATE:'off'}});let browser;
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});assert.ok(r.ok,`${path}: ${r.status}`);return r.json();};
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date()),shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10),yesterday=shift(-1);
try{
 await h.login();const made=await api('/api/life/30days/projects','POST',{title:'날짜 선택 검증',start:shift(-10),end:shift(19),items:[{label:'물 마시기'},{label:'독서'}],clientMutationId:crypto.randomUUID()}),id=made.challenge.id,item=made.items[0].id;
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE project_id=?').bind(shift(-10)+'T00:00:00+09:00',id).run();
 await h.db().prepare('UPDATE personal_os_day_item_schedules SET effective_from=? WHERE item_id IN (SELECT id FROM personal_os_day_items WHERE project_id=?)').bind(shift(-10),id).run();
 await api(`/api/life/30days/items/${item}/checks/${yesterday}`,'PUT',{done:true,clientMutationId:crypto.randomUUID()});
 for(const [date,body]of[[today,'오늘의 기록'],[yesterday,'어제의 기록']])await api(`/api/life/30days/projects/${id}/reflections/${date}`,'PUT',{body,clientMutationId:crypto.randomUUID()});
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),cookie=h.session().split(';')[0],eq=cookie.indexOf('=');await c.addCookies([{name:cookie.slice(0,eq),value:cookie.slice(eq+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+`/projects/30days?id=${id}&tab=log`);
 const day=date=>p.locator(`.v2-30d-calendar-day[data-date="${date}"]`),field=p.locator('#thirty-day-reflection'),check=p.locator('.v2-30d-check').filter({hasText:'물 마시기'});
 await day(today).waitFor();await p.waitForFunction(()=>document.querySelector('#thirty-day-reflection')?.value==='오늘의 기록');assert.equal(await day(today).getAttribute('aria-pressed'),'true');
 let delay=true,failDay=null;await p.route(`**/api/life/30days/projects/${id}/day?**`,async route=>{if(failDay&&new URL(route.request().url()).searchParams.get('date')===failDay){await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:{code:'storage_unavailable',message:'test read failure'}})});return;}if(delay&&new URL(route.request().url()).searchParams.get('date')===yesterday)await new Promise(r=>setTimeout(r,650));await route.continue();});
 await day(yesterday).click();assert.equal(await day(yesterday).getAttribute('aria-pressed'),'true');assert.equal(await day(today).getAttribute('aria-pressed'),'false');assert.equal(await check.isDisabled(),true,'old-day controls cannot write while the new day loads');
 await day(today).click();await p.waitForTimeout(900);assert.equal(await day(today).getAttribute('aria-pressed'),'true');assert.equal(await field.inputValue(),'오늘의 기록');assert.equal(new URL(p.url()).searchParams.get('date'),null,'the last tap wins over an older delayed response');
 delay=false;await day(yesterday).click();await p.waitForFunction(()=>document.querySelector('#thirty-day-reflection')?.value==='어제의 기록');assert.equal(await check.getAttribute('aria-pressed'),'true');assert.equal(await day(today).getAttribute('aria-pressed'),'false');assert.equal(await p.locator('.v2-30d-calendar-day[data-selected]').count(),1);
 const todayStyle=await day(today).evaluate(el=>({border:getComputedStyle(el).borderTopColor,shadow:getComputedStyle(el).boxShadow}));assert.equal(todayStyle.border,'rgba(0, 0, 0, 0)');assert.equal(todayStyle.shadow,'none');
 await p.reload();await day(yesterday).waitFor();await p.waitForFunction(()=>document.querySelector('#thirty-day-reflection')?.value==='어제의 기록');assert.equal(await day(yesterday).getAttribute('aria-pressed'),'true','URL-selected day survives reload');
 await day(today).click();await p.waitForFunction(()=>document.querySelector('#thirty-day-reflection')?.value==='오늘의 기록');await check.click();await day(yesterday).click();await p.waitForTimeout(1600);assert.equal(await day(yesterday).getAttribute('aria-pressed'),'true');assert.equal(await field.inputValue(),'어제의 기록','a check save/refresh from today cannot replace the selected yesterday');
 const saved=await api(`/api/life/30days/projects/${id}/day?date=${today}`);assert.equal(saved.items.find(i=>i.id===item).done,true);assert.equal(saved.reflection.body,'오늘의 기록');assert.deepEqual(errors,[]);
 await day(yesterday).evaluate(el=>el.scrollIntoView({block:'center'}));await p.screenshot({path:out+'/selected-yesterday.png'});failDay=today;await day(today).click();await p.waitForTimeout(700);assert.equal(await day(today).getAttribute('aria-pressed'),'true');assert.equal(await field.inputValue(),'오늘의 기록','a failed refresh preserves the chosen cached day');failDay=null;console.log('PASS habit date selection: single visual selection, distinct records, delayed/rapid taps, reload, and late save refresh isolation');await c.close();
}catch(e){for(const c of browser?.contexts()??[])for(const p of c.pages())await p.screenshot({path:out+'/failure.png',fullPage:true}).catch(()=>{});throw e;}finally{await browser?.close();await h.close();}
