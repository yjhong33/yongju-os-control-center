import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
// Habit switcher (owner 2026-12-09: "습관 제목에서도 눌러서 다른 습관 바로 볼 수 있게"): the title block opens the challenge's
// habits with their rates; picking one shows it in place, on the same tab, and 뒤로 still returns where the page was opened from.
const origin='http://127.0.0.1:5622',out='.sites-runtime/item-habit-switch';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5622,bindings:{ONBOARDING_GATE:'off'}});let b;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
const shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});assert.ok(r.ok,path);return r.json();};
try{
 await h.login();await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 const labels=['운동','기상 직후 물','손톱 물어뜯지 않기'];
 const made=await api('/api/life/30days/projects','POST',{title:'Daily project',start:shift(-20),end:shift(9),items:labels.map(label=>({label})),clientMutationId:crypto.randomUUID()});
 const pid=made.challenge.id,items=made.items,owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(items[0].id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE project_id=?').bind(shift(-20)+'T00:00:00+09:00',pid).run();
 const keep=[12,20,6];for(let k=0;k<3;k++)for(let n=1;n<=keep[k];n++)await h.db().prepare('INSERT INTO personal_os_day_checks (user_id,item_id,date,checked_at) VALUES (?,?,?,?)').bind(owner.user_id,items[k].id,shift(-n),shift(-n)+'T09:00:00+09:00').run();
 b=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE||undefined});const cookie=h.session().split(';')[0],ci=cookie.indexOf('=');
 for(const [width,large,en] of [[390,false,false],[320,true,false],[430,false,true]]){
  const c=await b.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});await c.addCookies([{name:cookie.slice(0,ci),value:cookie.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(({large,en})=>{localStorage.setItem('yj-prefs',JSON.stringify({english:en,textSize:large?'large':'default'}));sessionStorage.setItem('culio-hard-later','1');},{large,en});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));const T=(e,k)=>en?e:k;
  await p.goto(origin+`/projects/30days?id=${pid}`);await p.waitForTimeout(800);
  await p.goto(origin+`/projects/30days?id=${pid}&item=${items[0].id}`);await p.locator('.ii-title').waitFor();
  await p.getByRole('tab',{name:T('Patterns','패턴'),exact:true}).click();
  // The icon is part of the tap target, the ⋯ menu is not.
  const icon=await p.locator('.ii-head-icon').boundingBox();await p.mouse.click(icon.x+icon.width/2,icon.y+icon.height/2);
  const sheet=p.getByRole('dialog',{name:T('Other habits','다른 습관 보기')});await sheet.waitFor();
  const rows=sheet.locator('.ii-switch li button');assert.equal(await rows.count(),3);
  assert.equal(await sheet.locator('[aria-current="page"] .ii-switch-label').innerText(),'운동');
  assert.deepEqual(await sheet.locator('.ii-switch-rate').allInnerTexts(),['60%','100%','30%'],'whole-round rate per habit');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await p.screenshot({path:`${out}/${width}${large?'-L':''}${en?'-en':''}-sheet.png`});
  await rows.nth(1).click();await p.waitForURL(u=>u.searchParams.get('item')===items[1].id);
  await p.waitForFunction(()=>document.querySelector('.ii-title')?.textContent.includes('기상 직후 물'));
  assert.equal(await p.getByRole('tab',{name:T('Patterns','패턴'),exact:true}).getAttribute('aria-selected'),'true','the tab being read carries over');
  assert.equal(await p.locator('.ii-pattern-cal').count(),1);
  await p.screenshot({path:`${out}/${width}${large?'-L':''}${en?'-en':''}-switched.png`});
  const more=p.locator('.ii-head .v2-item-more');await more.click();assert.equal(await p.getByRole('dialog',{name:T('Other habits','다른 습관 보기')}).count(),0,'⋯ keeps its own menu');await p.keyboard.press('Escape');
  await p.goBack();await p.waitForURL(u=>!u.searchParams.get('item'));
  assert.deepEqual(errors,[]);await c.close();
 }
 console.log('PASS habit switcher: title block opens the habits with rates, switches in place on the same tab, ⋯ separate, back leaves the habit pages');
}finally{await b?.close();await h.close();}
