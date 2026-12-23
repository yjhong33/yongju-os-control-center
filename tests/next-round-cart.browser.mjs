import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
// 다음 라운드 보관함 as a basket (owner 2026-12-09: "장바구니처럼 습관목록이나 추천목록"): the tile opens the saved list with
// whole-round rates, then shelves to add from — kept well (≥80%), worth another try, and starter ideas by area.
const origin='http://127.0.0.1:5619',out='.sites-runtime/next-round-cart';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5619,bindings:{ONBOARDING_GATE:'off'}});let b;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
const shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});assert.ok(r.ok,path);return r.json();};
try{
 await h.login();await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 const labels=['기상 직후 물','손톱 물어뜯지 않기','퇴근 후 바로 눕지 않기','목표정하기 마인드맵','일일회고(1시간)'];
 const made=await api('/api/life/30days/projects','POST',{title:'보관함',start:shift(-20),end:shift(9),items:labels.map(label=>({label})),clientMutationId:crypto.randomUUID()});
 const pid=made.challenge.id,items=made.items,owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(items[0].id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE project_id=?').bind(shift(-20)+'T00:00:00+09:00',pid).run();
 const keep=[20,18,15,9,5];for(let k=0;k<5;k++)for(let n=1;n<=keep[k];n++)await h.db().prepare('INSERT INTO personal_os_day_checks (user_id,item_id,date,checked_at) VALUES (?,?,?,?)').bind(owner.user_id,items[k].id,shift(-n),shift(-n)+'T09:00:00+09:00').run();
 const draft={version:1,mutationId:crypto.randomUUID(),items:[{id:items[0].id,label:items[0].label},{id:crypto.randomUUID(),label:'코딩/영상 익숙해지기'}],title:'보관함 2기',length:30,start:shift(10)};
 b=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE||undefined});const cookie=h.session().split(';')[0],ci=cookie.indexOf('=');
 for(const [width,large,en] of [[390,false,false],[320,true,false],[430,false,true]]){
  const c=await b.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:'no-preference'});await c.addCookies([{name:cookie.slice(0,ci),value:cookie.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(({large,en,pid,draft})=>{if(sessionStorage.getItem('seeded'))return;sessionStorage.setItem('seeded','1');localStorage.setItem('yj-prefs',JSON.stringify({english:en,textSize:large?'large':'default'}));sessionStorage.setItem('culio-hard-later','1');localStorage.setItem(`curlio:next-round:v1:${pid}`,JSON.stringify(draft));},{large,en,pid,draft});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));const T=(e,k)=>en?e:k;
  await p.goto(origin+`/projects/30days?id=${pid}&tab=insights`);
  const later=p.getByRole('button',{name:T('Later','나중에'),exact:true});await p.waitForTimeout(1500);if(await later.count())await later.click();
  await p.locator('.round-draft-tile').click();const plan=p.locator('.next-round-plan');await plan.waitFor();
  const cart=plan.locator('.round-candidates li');assert.equal(await cart.count(),2);
  assert.equal(await cart.first().locator('.round-rate').innerText(),'100%','saved round habit shows its whole-round rate');
  assert.equal(await cart.nth(1).locator('.round-rate').count(),0,'a new habit has no rate');
  const keepShelf=plan.locator('[data-shelf="keep"] li'),retry=plan.locator('[data-shelf="retry"] li');
  assert.deepEqual(await keepShelf.locator('span:not(.round-rate):not(.round-ring)').allInnerTexts(),['손톱 물어뜯지 않기']);
  assert.deepEqual(await retry.locator('.round-rate').allInnerTexts(),['75%','45%','25%'],'retry shelf ranked by rate');
  assert.equal(await plan.locator('[data-shelf="ideas"] li').count(),6);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await p.screenshot({path:`${out}/${width}${large?'-L':''}${en?'-en':''}-top.png`});
  assert.equal(await plan.locator('.round-pocket').count(),12);assert.equal(await plan.locator('.round-pocket[data-filled]').count(),2,'the tray shows what is saved');
  await plan.getByRole('button',{name:T('Save 손톱 물어뜯지 않기','손톱 물어뜯지 않기 담기'),exact:true}).click();
  assert.equal(await plan.locator('.round-flyer').count(),1,'the icon flies into the basket');await p.waitForTimeout(260);await p.screenshot({path:`${out}/${width}${large?'-L':''}${en?'-en':''}-flight.png`});
  await p.waitForTimeout(700);assert.equal(await plan.locator('.round-flyer').count(),0,'the flight lands and clears');
  assert.equal(await plan.locator('.round-pocket[data-filled]').count(),3);assert.equal(await plan.locator('.round-pocket[data-pop],.round-badge[data-pop]').count(),1,'the pocket or the count pops on landing');
  assert.equal(await cart.count(),3);assert.equal(await plan.locator('[data-shelf="keep"]').count(),0,'an emptied shelf disappears');
  await plan.getByRole('button',{name:T('Mind','마음'),exact:true}).click();
  const idea=T('5-minute meditation','5분 명상');await plan.getByRole('button',{name:T(`Save ${idea}`,`${idea} 담기`),exact:true}).click();
  assert.equal(await cart.count(),4);assert.equal(await plan.locator('[data-shelf="ideas"] li').count(),5,'a saved idea leaves the shelf');await p.waitForTimeout(800);
  assert.equal(await plan.locator('.round-candidates input').last().inputValue(),idea);
  await plan.locator('[data-shelf="ideas"]').scrollIntoViewIfNeeded();await p.waitForTimeout(200);
  await p.screenshot({path:`${out}/${width}${large?'-L':''}${en?'-en':''}-shelves.png`});
  const hits=await plan.locator('.round-add-btn,.round-idea').evaluateAll(bs=>bs.map(b=>{const r=b.getBoundingClientRect();return r.height;}));assert.ok(hits.every(v=>v>=36));
  assert.deepEqual(errors,[]);await c.close();
 }
 console.log('PASS next-round cart: 12-pocket tray, fly-in and pop, rates on saved rows, keep/retry shelves by whole-round rate, ideas by area, add moves rows up, ko/en/Large');
}finally{await b?.close();await h.close();}
