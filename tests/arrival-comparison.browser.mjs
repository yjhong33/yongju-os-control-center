import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {recordComparison} from '../lib/personal-os/record-discovery.mjs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5619',out='.sites-runtime/arrival-comparison';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5619,bindings:{ONBOARDING_GATE:'off'}});let browser;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date()),shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,body)=>{const r=await h.fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});assert.ok(r.ok);return r.json();};
try{
 await h.login();await api('/api/life/personal-os/bootstrap',{clientMutationId:crypto.randomUUID()});
 const made=await api('/api/life/30days/projects',{title:'Daily project',start:shift(-21),end:shift(8),items:[{label:'기상 직후 물'},{label:'손톱 물어뜯지 않기'},{label:'운동'}],clientMutationId:crypto.randomUUID()}),pid=made.challenge.id,items=made.items;
 const owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(items[0].id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE project_id=?').bind(shift(-21)+'T00:00:00+09:00',pid).run();
 const checks=[];for(let i=0;i<3;i++)for(let n=0;n<[21,20,16][i];n++)checks.push(h.db().prepare('INSERT INTO personal_os_day_checks(user_id,item_id,date,checked_at) VALUES(?,?,?,?)').bind(owner.user_id,items[i].id,shift(n-21),shift(n-21)+'T09:00:00+09:00'));
 await h.db().batch(checks);
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const ck=h.session().split(';')[0],ci=ck.indexOf('=');

 const response=await (await h.fetch(`/api/life/30days/projects/${pid}/insights?period=all&include=record`)).json();
 for(const [width,en,large] of [[390,false,false],[320,false,true],[430,true,false]]){const c=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true});await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await c.addInitScript(p=>localStorage.setItem('yj-prefs',JSON.stringify(p)),{english:en,textSize:large?'large':'default'});const p=await c.newPage();await p.goto(origin+`/projects/30days?id=${pid}`);const card=p.locator('.record-discovery');await card.waitFor();await card.scrollIntoViewIfNeeded();const layout=await card.evaluate(el=>{const r=el.getBoundingClientRect(),pick=el.querySelector('.discovery-picker').getBoundingClientRect(),s=getComputedStyle(el);return {left:r.left,right:r.right,width:innerWidth,radius:parseFloat(s.borderRadius),border:s.borderTopWidth,pickerTop:pick.top-r.top,pickerRight:r.right-pick.right,hit:pick.height};});assert.ok(layout.left>=6&&layout.right<=layout.width-6&&layout.radius>=20&&parseFloat(layout.border)>0,JSON.stringify(layout));assert.ok(layout.pickerTop<20&&layout.pickerRight<24&&layout.hit>=44);
 const picker=card.getByRole('combobox',{name:en?'Choose a habit to compare':'비교할 습관 선택',exact:true});for(const item of [items[1],items[2]]){await picker.selectOption(item.id);assert.match(await card.locator('.discovery-picker').innerText(),new RegExp(item.label));assert.equal(new URL(await card.locator('.discovery-open').getAttribute('href'),origin).searchParams.get('item'),item.id);const expected=recordComparison({items:response.record.items,today,startDate:shift(-21),endDate:shift(8),itemId:item.id});assert.deepEqual(await card.locator('.discovery-rail strong small').allTextContents(),[`${expected.before.done}/${expected.before.total}`,`${expected.after.done}/${expected.after.total}`]);await p.waitForTimeout(1100);assert.equal(await card.locator('.discovery-axis[data-motion-state=done]').count(),2);}
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await p.screenshot({path:out+`/${width}-${en?'en':'ko'}${large?'-large':''}.png`});await c.close();console.log('PASS comparison',width,en?'en':'ko',large?'Large':'normal','inset card, upper-right selector, truthful selected rates/link and automatic replay on change');}
}finally{await browser?.close();await h.close();}
