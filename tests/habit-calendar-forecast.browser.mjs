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
  let avatar=null;if(!head.querySelector('.v2-home-avatar')){avatar=document.createElement('span');avatar.className='v2-home-avatar-wrap';avatar.innerHTML='<span class="v2-home-avatar"></span>';head.append(avatar);}
  const bad=[];for(const text of lines){line.textContent=text;const size=line.getBoundingClientRect(),height=parseFloat(getComputedStyle(line).lineHeight);if(size.height>height*2+1)bad.push(text);}
  line.textContent=old;avatar?.remove();return bad;
 },lines);
 assert.deepEqual(failures,[],`${locale} greetings fit two lines beside the profile photo`);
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
  const cal=p.getByRole('tab',{name:'월간 기록',exact:true}),growth=p.getByRole('tab',{name:'성장 단계',exact:true}),hero=p.locator('.ii-hero-carousel');await cal.waitFor();assert.equal(await cal.getAttribute('aria-selected'),'true');
  await p.locator('.ii-history-calendar').waitFor();
  const initialMonth=today.slice(0,7);assert.match(await hero.locator('.v2-30d-month-title').innerText(),new RegExp(Number(initialMonth.slice(5))+'월'));
  while(!await hero.getByRole('button',{name:'이전 달',exact:true}).isDisabled())await hero.getByRole('button',{name:'이전 달',exact:true}).click();
  const firstMonth=shift(-19).slice(0,7),monthDays=new Date(Date.UTC(Number(firstMonth.slice(0,4)),Number(firstMonth.slice(5)),0)).getUTCDate();
  assert.equal(await p.locator('.ii-history-calendar .v2-30d-calendar-day').count(),monthDays);
  const alignment=await p.locator('.ii-history-calendar').evaluate(el=>[...el.children].findIndex(node=>node.classList.contains('v2-30d-calendar-day')));
  assert.equal(alignment,(new Date(firstMonth+'-01T00:00:00Z').getUTCDay()+6)%7);
  assert.ok(await p.locator('.ii-history-calendar [data-outside]').count()>0,'outside-period dates remain visible and muted');
  assert.equal(await p.locator('.ii-history-calendar svg').count(),0,'plain date cells without checkmark decoration');
  const cell=p.locator('.ii-history-calendar button').first();assert.match(await cell.getAttribute('aria-label'),/완료/);await cell.click();await p.getByRole('dialog',{name:/기록/}).waitFor();await p.keyboard.press('Escape');
  const height=(await hero.boundingBox()).height;await growth.click();await p.locator('.ii-growth-content').waitFor();assert.ok(Math.abs((await hero.boundingBox()).height-height)<2,'carousel keeps its height');
  assert.equal(await p.getByText(/성공까지.*번/).count(),0);assert.match(await p.locator('.ii-curve-cap').innerText(),/기간 내 최대/);assert.match(await p.locator('#ii-finish-h').innerText(),/이번 기간/);
  assert.match(await p.locator('.ii-forecast-facts').innerText(),/24\/30 \(80%\)/);await p.waitForTimeout(2100);assert.equal(await p.locator('.ii-curve-ahead').evaluate(el=>getComputedStyle(el).opacity),'1');await p.screenshot({path:`${out}/growth-${width}-${theme}.png`,fullPage:true});
  await cal.click();await cal.press('ArrowRight');assert.equal(await growth.getAttribute('aria-selected'),'true');await growth.press('ArrowLeft');assert.equal(await cal.getAttribute('aria-selected'),'true');
  if(width===390&&theme==='dark'){
   const touch=await c.newCDPSession(p),rect=await p.locator('.ii-hero-viewport').boundingBox();await p.locator('.ii-hero-viewport').scrollIntoViewIfNeeded();const r=await p.locator('.ii-hero-viewport').boundingBox(),y=Math.min(700,r.y+100);
   const swipe=async(from,to)=>{await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:from,y}]});await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:(from+to)/2,y}]});await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:to,y}]});await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
   await swipe(300,100);await p.waitForTimeout(150);assert.equal(await growth.getAttribute('aria-selected'),'true');await swipe(100,300);await p.waitForTimeout(150);assert.equal(await cal.getAttribute('aria-selected'),'true');await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:200,y}]});await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:200,y:y+80}]});await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(100);assert.equal(await cal.getAttribute('aria-selected'),'true');await p.getByRole('button',{name:'성장 화면',exact:true}).click();assert.equal(await growth.getAttribute('aria-selected'),'true');await p.getByRole('button',{name:'기록 화면',exact:true}).click();console.log('touch swipes, vertical scroll and dot buttons passed');
  }
  await p.screenshot({path:`${out}/calendar-${width}-${theme}.png`,fullPage:true});
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await p.goto(origin+href(pid));const pulse=p.locator('.v2-30d-home-progress i[data-state="today"]').first();await pulse.waitFor();assert.equal(await pulse.evaluate(el=>getComputedStyle(el).animationName),'v2-today-breathe');assert.equal(await pulse.evaluate(el=>getComputedStyle(el).animationDuration),'2.4s');
  await p.emulateMedia({reducedMotion:'reduce'});assert.equal(await pulse.evaluate(el=>getComputedStyle(el).animationName),'none');await p.emulateMedia({reducedMotion:'no-preference'});await p.evaluate(()=>document.documentElement.dataset.motion='reduce');assert.equal(await pulse.evaluate(el=>getComputedStyle(el).animationName),'none');
  console.log(width,theme,'calendar, stable growth view, real forecast and reduced motion passed');await c.close();
 }
 const english=await b.newContext({viewport:{width:390,height:950}});await english.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await english.addInitScript(()=>localStorage.setItem('yj-prefs',JSON.stringify({english:true,weekFirst:'sun'})));const ep=await english.newPage();await ep.goto(origin);await ep.locator('.hh-line').filter({hasText:/[A-Za-z]/}).waitFor();assert.doesNotMatch(await ep.locator('.hh-line').innerText(),/[가-힣]/);await checkGreetingLayout(ep,'en');await ep.screenshot({path:`${out}/home-english.png`,fullPage:true});await ep.goto(origin+href(pid)+'&item='+items[0].id);await ep.getByRole('tab',{name:'Monthly record',exact:true}).waitFor();assert.equal(await ep.locator('.ii-history-weekdays span').first().innerText(),'Sun');await ep.getByRole('tab',{name:'Growth stage',exact:true}).click();await ep.getByRole('img',{name:/Habit index/}).waitFor();await english.close();console.log('English labels and Sunday-first calendar passed');
 const c=await b.newContext({viewport:{width:390,height:950},hasTouch:true,isMobile:true});await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);const p=await c.newPage();
 await p.goto(origin+href(edge.challenge.id)+'&item='+edge.items[0].id);await p.locator('.ii-finish-line').waitFor();assert.match(await p.locator('.ii-finish-line').innerText(),/79\.5%/);assert.match(await p.locator('.ii-forecast-facts').innerText(),/목표는 이번 기간 상한/);console.log('66 of 83 maximum stays 79.5%, not a false 80%');
 await p.goto(origin+href(long.challenge.id)+'&item='+long.items[0].id);await p.getByRole('button',{name:'다음 달',exact:true}).click();
 const nextMonth=new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7)),1)).toISOString().slice(0,7);
 assert.ok((await p.locator('.ii-history-calendar button').first().getAttribute('aria-label')).startsWith(nextMonth));
 await p.getByRole('button',{name:'이전 달',exact:true}).click();assert.ok((await p.locator('.ii-history-calendar button').first().getAttribute('aria-label')).startsWith(today.slice(0,7)));
 await p.goto(origin+href(pid)+'&item='+items[1].id);await p.getByRole('button',{name:'다음 기간 계획',exact:true}).click();const dialog=p.getByRole('dialog',{name:'다음 기간 계획',exact:true});await dialog.getByRole('heading',{name:/다음 30일/}).waitFor();
 const countBefore=(await api('/api/life/30days/projects')).challenges.length;assert.equal((await api('/api/life/30days/projects/'+pid)).challenge.end,shift(10));
 await dialog.getByRole('button',{name:/부터.*개로 시작/}).click();await p.waitForURL(url=>url.searchParams.get('id')!==pid&&!url.searchParams.has('item'));
 const next=await api('/api/life/30days/projects/'+new URL(p.url()).searchParams.get('id'));assert.equal(next.challenge.start,shift(11));assert.equal((await api('/api/life/30days/projects')).challenges.length,countBefore+1);assert.equal((await api('/api/life/30days/projects/'+pid)).challenge.end,shift(10));console.log('month navigation and explicit next-period creation preserve the original period');await c.close();
}finally{await b?.close();await h.close();}
