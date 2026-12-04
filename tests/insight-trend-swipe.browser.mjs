import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const out='.sites-runtime/insight-trend-swipe',origin='http://127.0.0.1:5591';
mkdirSync(out,{recursive:true});
// 패턴 리듬 popup (2026-12-04 owner): a sideways swipe anywhere on the card — chart, segment row, heading, legend or the
// space below — moves 날짜별 ↔ 요일별 ↔ 날씨별, never closes the popup, and a vertical drag never switches.
const h=await oidcWorkerFixture({origin,port:5591,bindings:{ONBOARDING_GATE:'off'}});let browser;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
const shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});const d=await r.json();assert.ok(r.ok,`${path}: ${r.status}`);return d;};
async function swipe(page,context,x1,y1,x2,y2){
 const touch=await context.newCDPSession(page);await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x1,y:y1}]});
 for(let n=1;n<=6;n++){await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x1+(x2-x1)*n/6,y:y1+(y2-y1)*n/6}]});await page.waitForTimeout(20);}
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await touch.detach();await page.waitForTimeout(400);
}
const sel=p=>p.evaluate(()=>{const d=document.querySelector('.v2-pos-sheet[open]');return d?(d.querySelector('.v2-30d-trend-seg [aria-selected="true"]')?.textContent??'noseg')+'|'+location.search:'CLOSED|'+location.search+'|'+document.querySelector('[role=tab][aria-selected=true]')?.textContent;});
try{
 await h.login();await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 const made=await api('/api/life/30days/projects','POST',{title:'나의 작은 변화',start:shift(-20),end:shift(9),items:[{label:'기상 직후 물'},{label:'책읽기'},{label:'운동'}],clientMutationId:crypto.randomUUID()});
 const pid=made.challenge.id,items=made.items,owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(items[0].id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE user_id=? AND project_id=?').bind(shift(-20)+'T00:00:00+09:00',owner.user_id,pid).run();
 const statements=[];for(let n=-20;n<0;n++)for(let i=0;i<3;i++){const done=i===0?n>=-7:i===1?true:n%2===0;if(done)statements.push(h.db().prepare('INSERT INTO personal_os_day_checks(user_id,item_id,date,checked_at) VALUES(?,?,?,?)').bind(owner.user_id,items[i].id,shift(n),shift(n)+'T09:00:00+09:00'));}await h.db().batch(statements);
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const width=+(process.env.W||390);
 const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true});await context.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(`${origin}/projects/30days?id=${pid}&tab=insights`);await p.waitForTimeout(1500);
 const teaser=p.locator('.insight-teaser[data-topic="trend"]');await teaser.waitFor();await teaser.evaluate(el=>el.scrollIntoView({block:'center'}));await teaser.click();
 await p.locator('.v2-pos-sheet[open] .v2-30d-trend-seg').waitFor();await p.waitForTimeout(1500);
 await p.screenshot({path:`${out}/trend-${width}.png`});
 const spots=[['body','.v2-pos-sheet[open] .v2-30d-trend-body'],['seg','.v2-pos-sheet[open] .v2-30d-trend-seg'],['head','.v2-pos-sheet[open] [data-insight="trend"] .v2-30d-section-head'],['legend','.v2-pos-sheet[open] .v2-30d-legend']];
 for(const [name,s] of spots){const r=await p.locator(s).first().boundingBox();const y=r.y+Math.min(r.height/2,120);const before=await sel(p);await swipe(p,context,width-60,y,60,y);const mid=await sel(p);await swipe(p,context,60,y,width-60,y);const after=await sel(p);assert.equal(before.split('|')[0],'날짜별',name);assert.equal(mid.split('|')[0],'요일별',`${name}: swipe left moves on`);assert.equal(after.split('|')[0],'날짜별',`${name}: swipe right comes back, popup stays open`);}
 {const r=await p.locator('.v2-pos-sheet[open] .v2-30d-legend').boundingBox();const y=r.y+140;const before=await sel(p);await swipe(p,context,width-60,y,60,y);await swipe(p,context,width-60,y,60,y);const mid=await sel(p);await p.screenshot({path:`${out}/trend-wx-${width}.png`});await swipe(p,context,60,y,width-60,y);assert.equal(mid.split('|')[0],'날씨별','space below the chart swipes too');assert.equal((await sel(p)).split('|')[0],'요일별');}
 {const r=await p.locator('.v2-pos-sheet[open] .v2-30d-trend-body').boundingBox();const y=r.y+60;await swipe(p,context,200,y,200,y-200);assert.equal((await sel(p)).split('|')[0],'요일별','a vertical drag never switches');}
 assert.deepEqual(errors,[]);console.log('insight trend swipe: ok');
}finally{await browser?.close();await h.close();}
