import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
// 패턴 캘린더 (owner 2026-12-09: "재밌는 데이터인데 더 한눈에… 캘린더도 재밌는데 월이 없네"): 요일별 · 주별 달성률 · 전체 기록 are
// one weekday-aligned calendar — weekday rates on top, weekly rates down the right, the month written on day one and each 1st.
const origin='http://127.0.0.1:5621',out='.sites-runtime/item-pattern-calendar';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5621,bindings:{ONBOARDING_GATE:'off'}});let b;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
const shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});assert.ok(r.ok,path);return r.json();};
try{
 await h.login();await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 const made=await api('/api/life/30days/projects','POST',{title:'패턴',start:shift(-27),end:shift(2),items:[{label:'기상 직후 물'}],clientMutationId:crypto.randomUUID()});
 const pid=made.challenge.id,item=made.items[0],owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(item.id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE project_id=?').bind(shift(-27)+'T00:00:00+09:00',pid).run();
 // Kept every day except Mondays and two scattered days: Monday must read as the weak column.
 for(let n=1;n<=27;n++){const d=shift(-n);if(new Date(d+'T00:00:00Z').getUTCDay()===1||n===5||n===16)continue;await h.db().prepare('INSERT INTO personal_os_day_checks (user_id,item_id,date,checked_at) VALUES (?,?,?,?)').bind(owner.user_id,item.id,d,d+'T09:00:00+09:00').run();}
 b=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE||undefined});const cookie=h.session().split(';')[0],ci=cookie.indexOf('=');
 for(const [width,large,en] of [[390,false,false],[320,true,false],[430,false,true]]){
  const c=await b.newContext({viewport:{width,height:900},isMobile:true,hasTouch:true,reducedMotion:'reduce'});await c.addCookies([{name:cookie.slice(0,ci),value:cookie.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(({large,en})=>{localStorage.setItem('yj-prefs',JSON.stringify({english:en,textSize:large?'large':'default'}));sessionStorage.setItem('culio-hard-later','1');},{large,en});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+`/projects/30days?id=${pid}&item=${item.id}`);await p.locator('.ii-title').waitFor();await p.getByRole('tab',{name:en?'Patterns':'패턴',exact:true}).click();
  const cal=p.locator('.ii-pattern-cal');await cal.waitFor();
  assert.equal(await p.locator('#ii-wd-h,#ii-weeks-h').count(),0,'요일별 and 주별 fold into the calendar');
  const names=await cal.locator('.ii-pcal-name').allInnerTexts();assert.equal(names.length,8);assert.equal(names[0],en?'Sun':'일','weeks start on Sunday');
  assert.equal(await cal.locator('.ii-pcal-rate').count(),7,'a rate over every weekday column');
  assert.equal(await cal.locator('.ii-pcal-rate[data-tone="worst"]').getAttribute('aria-label'),en?'Mon 0%':'월요일 0%');
  assert.equal(await cal.locator('.ii-pcal-rhythm').innerText(),en?'Only Mon lags':'월요일만 약해요','the outlier is named, not a list');
  const months=await cal.locator('button[data-month] small').allInnerTexts();
  assert.deepEqual(months,[...new Set([shift(-27),...Array.from({length:30},(_,n)=>shift(n-27)).filter(d=>d.endsWith('-01'))])].map(d=>en?['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(d.slice(5,7))-1]:`${Number(d.slice(5,7))}월`),'month on day one and each 1st');
  // Every day sits under its own weekday.
  const cols=await cal.evaluate(el=>{const heads=[...el.querySelectorAll('.ii-pcal-name')].slice(0,7).map(n=>{const r=n.getBoundingClientRect();return (r.left+r.right)/2;});return [...el.querySelectorAll('.ii-pcal-cell > button')].map(bt=>{const r=bt.getBoundingClientRect();return heads.findIndex(x=>Math.abs(x-(r.left+r.right)/2)<2);});});
  const dates=Array.from({length:30},(_,n)=>shift(n-27));assert.deepEqual(cols,dates.map(d=>new Date(d+'T00:00:00Z').getUTCDay()),'columns follow the weekday');
  assert.equal(await cal.locator('.ii-pcal-week[data-current]').count(),1,'the running week is marked');
  assert.ok(await cal.locator('.ii-pcal-week b').count()>=4,'a rate for every week with a record');
  const cell=await cal.locator('.ii-pcal-cell > button').first().boundingBox();assert.ok(cell.width>=24,'cells stay tappable');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await cal.scrollIntoViewIfNeeded();await p.screenshot({path:`${out}/${width}${large?'-L':''}${en?'-en':''}.png`});await cal.screenshot({path:`${out}/${width}${large?'-L':''}${en?'-en':''}-card.png`});
  assert.deepEqual(errors,[]);await c.close();
 }
 console.log('PASS pattern calendar: weekday columns with rates on top, weekly rates down the side, month captions, Monday weak, ko/en/Large');
}finally{await b?.close();await h.close();}
