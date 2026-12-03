import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {weekStartOf} from '../lib/integrations/weekly-concept.mjs';
import {sentenceParts} from '../lib/ui/sentence-parts.mjs';
const origin='http://127.0.0.1:5577',out='.sites-runtime/home-first-screen';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5577,bindings:{ONBOARDING_GATE:'off'}});let b;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
const shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});const data=await r.json();assert.ok(r.ok,`${path}: ${r.status} ${JSON.stringify(data).slice(0,100)}`);return data;};
const portrait='<svg xmlns="http://www.w3.org/2000/svg" width="88" height="88"><rect width="88" height="88" fill="#547b74"/><circle cx="44" cy="33" r="15" fill="#eee2cc"/><path d="M14 88c0-40 60-40 60 0" fill="#cadbd1"/></svg>';
try{
 await h.login();await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 const active=await api('/api/life/30days/active'),pid=active.experiment.id;
 await api(`/api/life/projects/${pid}`,'PATCH',{periodStart:shift(-20),periodEnd:shift(9),clientMutationId:crypto.randomUUID()});
 for(const label of ['06:50 기상','운동','일일회고(1시간)','목표정하기 마인드맵','계획서 수정','책읽기'])await api(`/api/life/30days/projects/${pid}/items`,'POST',{label,clientMutationId:crypto.randomUUID()});
 const day=await api(`/api/life/30days/projects/${pid}/day?date=${today}`);for(const item of day.items.slice(0,2))await api(`/api/life/30days/items/${item.id}/checks/${today}`,'PUT',{done:true,clientMutationId:crypto.randomUUID()});
 const week=weekStartOf(today),title='2026 정리 / 결 만들기 / 혼자 시간';
 await api('/api/weekly-concepts','PUT',{weekStart:week,title,body:'',expectedVersion:0});
 b=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const cases=[{width:320,height:812},{width:360,height:800},{width:390,height:844},{width:430,height:932},{width:1440,height:1000}].flatMap(view=>['ko','en'].map(locale=>({...view,locale,large:false}))).concat(['ko','en'].map(locale=>({width:320,height:812,locale,large:true})));
 for(const {width,height,locale,large} of cases){
  const c=await b.newContext({viewport:{width,height},isMobile:width<500,hasTouch:true,reducedMotion:'reduce'});await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await c.addInitScript(({locale,large})=>localStorage.setItem('yj-prefs',JSON.stringify({english:locale==='en',textSize:large?'large':'default'})),{locale,large});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  const cd=await c.newCDPSession(p);if(width<500)await cd.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34,left:0,right:0}});
  await p.route('**/api/profile',async route=>{const r=await route.fetch(),data=await r.json();data.profile={...data.profile,avatarStyle:'photo',photoVersion:1};await route.fulfill({response:r,json:data});});await p.route('**/api/profile/photo?*',route=>route.fulfill({status:200,contentType:'image/svg+xml',body:portrait}));
  await p.goto(origin);await p.locator('.v2-home-todo-count').waitFor();await p.locator('.home-hero-profile img').waitFor();await p.locator('.hh-week-title').waitFor();await p.evaluate(()=>document.fonts.ready);
  // Chromium has native safe-area emulation but cannot emulate iOS installed display-mode. Activate only that existing Home inset branch.
  if(width<500)await p.addStyleTag({content:'html[data-theme] .v2-root[data-home][data-design="landscape"] .v2-main {padding-top:calc(env(safe-area-inset-top) + 22px)}'});
  assert.equal((await p.locator('.hm-value').innerText()).replace(/\s/g,''),'18%','real 2/11 completion stays connected to Home');
  const text=locale==='ko'?'21일이 지났어요. 습관은 평균 두 달쯤 걸린대요. 지금 아주 잘 가고 있어요.':'You’ve made room for this for 21 days. Small steps take time to settle in.';
  const parts=sentenceParts(text);await p.locator('.hh-mentor .v2-mentor-text').evaluate((el,parts)=>{el.replaceChildren(...parts.map(text=>{const s=document.createElement('span');s.className='v2-sentence';s.textContent=text;return s;}));const by=document.createElement('span');by.className='v2-mentor-by';by.textContent=' — Lally et al., 2010';el.append(by);},parts);
  await p.waitForTimeout(150);
  const measurements=await p.evaluate(()=>{
   const title=document.querySelector('.v2-home-todo-title-link'),span=title.querySelector('span'),h=title.closest('h2'),count=document.querySelector('.v2-home-todo-count'),nav=document.querySelector('.v2-home-todo-nav'),rows=[...document.querySelectorAll('.v2-home-todo-list .v2-home-todo-cell')].slice(0,6),dock=document.querySelector('.v2-tabs'),week=document.querySelector('.home-hero-week');
   const r=e=>{const b=e.getBoundingClientRect();return{x:b.x,y:b.y,right:b.right,bottom:b.bottom,width:b.width,height:b.height};};
   return{title:r(title),titleText:span.textContent,titleScroll:span.scrollWidth,titleWidth:span.clientWidth,heading:r(h),count:r(count),nav:r(nav),rows:rows.map(r),card:r(document.querySelector('.v2-home-todo-card')),dock:r(dock),theme:r(week),themePaint:getComputedStyle(week).backgroundColor,themeBorder:getComputedStyle(week).borderTopWidth,overflow:document.documentElement.scrollWidth>innerWidth};
  });
  console.log(width,locale,large?'large':'default','full title and open weekly theme; card/dock',Math.round(measurements.card.bottom),Math.round(measurements.dock.y));
  {
   assert.equal(measurements.titleText,locale==='ko'?'오늘 지킨 일':'To do');assert.ok(measurements.titleScroll<=measurements.titleWidth+1,'full short heading');assert.ok(measurements.title.right+3<=measurements.count.x,'counter does not overlap title');assert.ok(measurements.count.right+3<=measurements.nav.x,'arrows do not crowd count');assert.equal(measurements.overflow,false);assert.equal(measurements.themePaint,'rgba(0, 0, 0, 0)');assert.equal(parseFloat(measurements.themeBorder),0);
   assert.equal(await p.locator('.v2-home-todo-meta,.v2-home-todo-dots').count(),0,'requested metadata and footer removed');
   const centered=await p.locator('.hh-week-title > span').evaluate(el=>{const a=el.getBoundingClientRect(),b=el.closest('.hh-week-title').getBoundingClientRect();return Math.abs(a.left+a.width/2-b.left-b.width/2);});assert.ok(centered<2,'concept text remains centred within its own link');
   assert.equal(await p.locator('.home-hero').evaluate(el=>getComputedStyle(el).gap),'10px','restore the previous hero rhythm');

  }
  await p.screenshot({path:`${out}/home-${width}-${locale}${large?'-large':''}.png`,fullPage:false});
  {await p.getByRole('button',{name:locale==='ko'?'이전 날':'Previous day',exact:true}).click();await p.locator('.v2-home-todo[data-day="yesterday"]').waitFor();assert.equal(await p.locator('.v2-home-todo-title-link span').innerText(),locale==='ko'?'어제 지킨 일':'Yesterday');await p.getByRole('button',{name:locale==='ko'?'다음 날 (오늘 쪽으로)':'Next day (towards today)',exact:true}).click();await p.locator('.v2-home-todo[data-day="today"]').waitFor();}
  const stage=p.locator('.v2-home-todo-stage'),card=p.locator('.v2-home-todo-card');
  const baseline=(await card.boundingBox()).height,first=await p.locator('.v2-home-todo-cell').first().innerText();
  await stage.focus();await stage.press('ArrowRight');await p.waitForTimeout(100);const second=await p.locator('.v2-home-todo-cell').first().innerText();assert.notEqual(second,first);assert.ok(Math.abs((await card.boundingBox()).height-baseline)<1);
  await p.getByRole('button',{name:locale==='ko'?'회고 열기':'Open reflection',exact:true}).click();const field=p.locator('#home-todo-note');await field.waitFor();assert.ok(Math.abs((await card.boundingBox()).height-baseline)<1,'reflection uses the existing card height');
  const label=p.locator('.v2-home-todo-note-head');const titleCenter=await label.evaluate(el=>{const a=el.getBoundingClientRect(),b=el.closest('.v2-home-todo-note').getBoundingClientRect();const range=document.createRange();range.selectNodeContents(el);const text=range.getBoundingClientRect();return Math.abs(text.left+text.width/2-b.left-b.width/2);});assert.ok(titleCenter<2,'reflection title sits at the top center');
  await field.focus();assert.equal(await field.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');assert.equal(await field.evaluate(el=>getComputedStyle(el).boxShadow),'none');assert.equal(await field.evaluate(el=>getComputedStyle(el).resize),'none');
  const body=`${width}/${locale}/${large}\n`+Array(35).fill('나의 하루를 차분히 기록해요. One step at a time.').join('\n');const saved=p.waitForResponse(r=>r.url().includes('/reflection')&&r.request().method()==='PUT'&&r.ok());await field.click();await field.fill(body);assert.ok(Math.abs((await card.boundingBox()).height-baseline)<1,'long input never expands the card');assert.ok(await field.evaluate(el=>el.scrollHeight>el.clientHeight),'long notes scroll internally');await saved;await field.blur();assert.ok(Math.abs((await card.boundingBox()).height-baseline)<1,'save status does not change height');assert.equal((await api(`/api/life/30days/projects/${pid}/day?date=${today}`)).reflection.body,body);
  await p.screenshot({path:`${out}/reflection-${width}-${locale}${large?'-large':''}.png`,fullPage:false});
  await p.getByRole('button',{name:locale==='ko'?'할 일 목록 보기':'Back to habits',exact:true}).click();assert.equal(await p.locator('.v2-home-todo-cell').first().innerText(),second,'toggle returns to the preceding habit page');await stage.focus();await stage.press('ArrowLeft');assert.equal(await p.locator('.v2-home-todo-cell').first().innerText(),first);
  if(width===390&&locale==='ko'){
   await stage.scrollIntoViewIfNeeded();const r=await stage.boundingBox(),y=Math.min(700,r.y+40);const swipe=async(a,z)=>{await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:a,y}]});await cd.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:(a+z)/2,y}]});await cd.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:z,y}]});await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(120);};await swipe(300,70);assert.equal(await p.locator('.v2-home-todo-cell').first().innerText(),second,'touch paging survives without dots');await swipe(70,300);assert.equal(await p.locator('.v2-home-todo-cell').first().innerText(),first);
  }
  assert.deepEqual(errors,[]);await c.close();
 }
 // Actual empty-theme save, recoverable error, reload and entry to its existing weekly editor.
 const owner=await h.db().prepare('SELECT user_id FROM weekly_concepts WHERE week_start=?').bind(week).first();
 await h.db().prepare('DELETE FROM weekly_concepts WHERE user_id=? AND week_start=?').bind(owner.user_id,week).run();
 const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);const p=await c.newPage();
 await p.goto(origin);await p.locator('.hh-week-edit').click();const input=p.locator('#hh-week-input');await input.waitFor();const draft='작게, 꾸준히 한 걸음';await input.fill(draft);
 assert.ok(await input.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=16),'iOS input remains at least 16px to avoid focus zoom');assert.equal(await input.evaluate(el=>getComputedStyle(el).boxShadow),'none');assert.equal(await input.evaluate(el=>parseFloat(getComputedStyle(el).borderTopWidth)),0);
 await p.route('**/api/weekly-concepts',route=>route.request().method()==='PUT'?route.fulfill({status:503,contentType:'application/json',body:'{"ok":false,"code":"storage_unavailable"}'}):route.continue());
 await p.locator('.hh-week-form button').click();await p.locator('.hh-week-error').waitFor();assert.equal(await input.inputValue(),draft);assert.ok((await p.locator('.hh-week-error').boundingBox()).width>250,'error uses the entire open theme line');await p.screenshot({path:`${out}/empty-theme-error.png`});
 await p.unroute('**/api/weekly-concepts');await p.locator('.hh-week-form button').click();await p.locator('.hh-week-title').waitFor();assert.equal(await p.locator('.hh-week-title > span').innerText(),draft);
 await p.reload();await p.locator('.hh-week-title').waitFor();assert.equal(await p.locator('.hh-week-title > span').innerText(),draft);assert.equal((await api('/api/weekly-concepts?weekStart='+week)).item.title,draft);await p.locator('.hh-week-title').click();await p.waitForURL(url=>url.pathname==='/weekly');await c.close();console.log('weekly theme saves, preserves drafts on failure, reloads and opens concept history');
}finally{await b?.close();await h.close();}
