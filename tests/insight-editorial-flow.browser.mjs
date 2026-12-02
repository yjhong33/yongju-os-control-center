import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const out='.sites-runtime/insight-editorial',origin='http://127.0.0.1:5581';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5581,bindings:{ONBOARDING_GATE:'off'}});let browser;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
const shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});const d=await r.json();assert.ok(r.ok,`${path}: ${r.status}`);return d;};
async function swipe(page,context,x1,y1,x2,y2){
 const touch=await context.newCDPSession(page);await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x1,y:y1}]});
 for(let n=1;n<=4;n++){await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x1+(x2-x1)*n/4,y:y1+(y2-y1)*n/4}]});await page.waitForTimeout(25);}
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await touch.detach();await page.waitForTimeout(350);
}
async function swipeOn(page,context,locator,dir){
 await locator.evaluate(el=>el.scrollIntoView({block:'center'}));await page.waitForTimeout(150);const r=await locator.boundingBox(),y=Math.min(650,Math.max(90,r.y+r.height/2));
 await swipe(page,context,dir===1?270:90,y,dir===1?90:270,y);
}
try{
 await h.login();await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 // Friends start with an empty default challenge; seed a real fixture habit for draft/gesture checks.
 const active=await api('/api/life/30days/active'),homeDay=await api(`/api/life/30days/projects/${active.experiment.id}/day`);
 if(!homeDay.items.length)await api(`/api/life/30days/projects/${active.experiment.id}/items`,'POST',{label:'산책',clientMutationId:crypto.randomUUID()});
 const made=await api('/api/life/30days/projects','POST',{title:'나의 작은 변화',start:shift(-20),end:shift(9),items:[{label:'기상 직후 물'},{label:'책읽기'},{label:'운동'}],clientMutationId:crypto.randomUUID()});
 const pid=made.challenge.id,items=made.items,owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(items[0].id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE user_id=? AND project_id=?').bind(shift(-20)+'T00:00:00+09:00',owner.user_id,pid).run();
 const statements=[];for(let n=-20;n<0;n++)for(let i=0;i<3;i++){const done=i===0?n>=-7:i===1?n%3!==0:n%2===0;if(done)statements.push(h.db().prepare('INSERT INTO personal_os_day_checks(user_id,item_id,date,checked_at) VALUES(?,?,?,?)').bind(owner.user_id,items[i].id,shift(n),shift(n)+'T09:00:00+09:00'));}await h.db().batch(statements);
 await api(`/api/life/30days/items/${items[0].id}/checks/${today}`,'PUT',{done:true,clientMutationId:crypto.randomUUID()});
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const cases=[320,390,430,1440].flatMap(width=>['ko','en'].map(locale=>({width,locale,large:false}))).concat(['ko','en'].map(locale=>({width:320,locale,large:true}))).filter(c=>!process.env.EDITORIAL_CASE||`${c.width}-${c.locale}${c.large?'-large':''}`===process.env.EDITORIAL_CASE);
 for(const {width,locale,large} of cases){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:true,reducedMotion:locale==='en'?'reduce':'no-preference'});await context.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await context.addInitScript(({locale,large})=>localStorage.setItem('yj-prefs',JSON.stringify({english:locale==='en',textSize:large?'large':'default',mail:false})),{locale,large});
  const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin);await p.locator('.home-hero-sky').waitFor();assert.ok(await p.locator('.home-hero-sky').evaluate(el=>getComputedStyle(el).backgroundImage.includes('alpine-dusk.webp')));
  const entry=p.locator(`.v2-pj-card[data-project-row="${pid}"] .home-insight-entry`);await entry.waitFor();await entry.evaluate(el=>el.scrollIntoView({block:'center'}));await entry.click();
  const lead=p.locator('#thirty-panel-insights:not([hidden]) .record-discovery');await lead.waitFor();assert.match(await lead.innerText(),/기상 직후 물/);assert.match(await lead.innerText(),/100/);assert.deepEqual(await lead.locator('.discovery-rail strong small').allTextContents(),['0/7','7/7']);
  await lead.evaluate(el=>el.scrollIntoView({block:'start'}));await p.waitForTimeout(450);
  const composition=await lead.evaluate(el=>{const r=el.getBoundingClientRect(),cta=el.querySelector('.discovery-open').getBoundingClientRect();return{left:r.left,right:r.right,screen:innerWidth,ctaLeft:cta.left,ctaRight:cta.right,ctaHeight:cta.height,overflow:document.documentElement.scrollWidth>innerWidth+1,animation:getComputedStyle(el).animationName};});assert.equal(composition.overflow,false,JSON.stringify(composition));if(width<500){assert.ok(Math.abs(composition.left)<1.5&&Math.abs(composition.right-width)<1.5,JSON.stringify(composition));assert.ok(composition.ctaLeft>=16&&composition.ctaRight<=width-16);assert.ok(composition.ctaHeight>=43.5);}if(locale==='en')assert.equal(composition.animation,'none');
  const rates=p.locator('#thirty-panel-insights .insight-records');assert.equal(await rates.getAttribute('open'),null);await rates.locator('summary').click();await rates.locator('.v2-30d-rate').first().waitFor();await rates.locator('summary').click();await p.waitForTimeout(300);
  await lead.evaluate(el=>el.scrollIntoView({block:'start'}));
  const clippers=await lead.evaluate(el=>{const own=el.getBoundingClientRect(),bad=[];for(let n=el.parentElement;n;n=n.parentElement){const c=getComputedStyle(n),r=n.getBoundingClientRect();if(/hidden|clip/.test(c.overflowX)&&(r.left>own.left+1||r.right<own.right-1))bad.push(n.className);}return bad;});assert.deepEqual(clippers,[],'full-bleed surfaces are painted all the way to the viewport');
  await p.screenshot({path:`${out}/insights-${width}-${locale}${large?'-large':''}.png`});const returnY=await p.evaluate(()=>scrollY);
  await lead.locator('.discovery-open').click();await p.locator('.ii-growth-hero').waitFor();await p.locator('.ii-continuity').waitFor();assert.ok(await p.locator('.v2-root[data-design=landscape]').evaluate(el=>getComputedStyle(el,'::before').backgroundImage.includes('rooted-tree.webp')));
  await p.locator('.ii-detail-panes .record-discovery').evaluate(el=>el.scrollIntoView({block:'start'}));await p.waitForTimeout(350);await p.screenshot({path:`${out}/detail-${width}-${locale}${large?'-large':''}.png`});
  const finishInset=await p.locator('.ii-finish-story').evaluate(el=>{const box=el.getBoundingClientRect(),title=el.querySelector('h2').getBoundingClientRect();return title.left-box.left;});assert.ok(finishInset>=20,'finish statement keeps readable inner padding');
  const history=p.locator('.ii-history-disclosure'),before=(await history.boundingBox()).height;await history.locator('summary').click();await p.waitForTimeout(300);assert.ok((await history.boundingBox()).height>before+80);await history.locator('summary').click();
  if(width===390&&locale==='ko'){
   await swipeOn(p,context,p.locator('.ii-continuity'),1);assert.equal(await p.locator('#ii-tab-pattern').getAttribute('aria-selected'),'true');assert.equal(new URL(p.url()).searchParams.get('item'),items[0].id);
   await p.locator('#ii-tab-pattern').press('ArrowRight');assert.equal(await p.locator('#ii-tab-next').getAttribute('aria-selected'),'true');await p.locator('#ii-tab-next').press('Home');assert.equal(await p.locator('#ii-tab-glance').getAttribute('aria-selected'),'true');
  }
  await p.locator('.v2-top-back:visible').first().click();await p.waitForURL(u=>u.searchParams.get('tab')==='insights'&&!u.searchParams.has('item'));await lead.waitFor();await p.waitForTimeout(600);assert.ok(Math.abs(await p.evaluate(()=>scrollY)-returnY)<90,'Back restores the same insight and scroll');
  if(width===390&&locale==='ko'){
   await swipeOn(p,context,lead.locator('.discovery-title'),-1);assert.equal(await p.locator('#thirty-tab-log').getAttribute('aria-selected'),'true','local pager wins over primary navigation');assert.equal(new URL(p.url()).pathname,'/projects/30days');
   await p.locator('#thirty-tab-insights').click();const chart=p.locator('#thirty-panel-insights .v2-30d-trend-body');await swipeOn(p,context,chart,1);assert.equal(await p.getByRole('tab',{name:/요일별/}).getAttribute('aria-selected'),'true','chart owns its own swipe');assert.equal(new URL(p.url()).pathname,'/projects/30days');
   await p.goto(origin);const mentor=p.locator('.hh-mentor');await p.waitForTimeout(700);await swipeOn(p,context,mentor,1);await p.waitForURL(u=>u.pathname==='/calendar');const top=await p.locator('.v2-mobile-top').boundingBox();await swipe(p,context,200,top.y+top.height/2,40,top.y+top.height/2);await p.waitForURL(u=>u.pathname==='/projects');assert.equal(new URL(p.url()).pathname,'/projects','hidden mail tab is skipped');
   await p.goto(origin);await mentor.waitFor();await mentor.evaluate(el=>el.scrollIntoView({block:'center'}));const r=await mentor.boundingBox(),y=Math.max(140,Math.min(600,r.y+r.height/2)),scrollBefore=await p.evaluate(()=>scrollY);await swipe(p,context,180,y,185,y-140);assert.equal(new URL(p.url()).pathname,'/');assert.ok(await p.evaluate(()=>scrollY)>scrollBefore+20,'vertical movement keeps native scroll');
   await p.getByRole('button',{name:'회고 열기',exact:true}).click();const field=p.locator('#home-todo-note');await field.fill('고맙던 순간. 내일도 한 걸음.');await field.evaluate(el=>el.scrollIntoView({block:'center'}));const f=await field.boundingBox();await swipe(p,context,f.x+f.width-12,f.y+f.height/2,f.x+12,f.y+f.height/2);assert.equal(new URL(p.url()).pathname,'/');assert.equal(await field.inputValue(),'고맙던 순간. 내일도 한 걸음.','a field gesture preserves its draft');await field.blur();
   await mentor.evaluate(el=>el.scrollIntoView({block:'center'}));await mentor.evaluate(el=>{const point=x=>new Touch({identifier:1,target:el,clientX:x,clientY:200});el.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[point(8)]}));el.dispatchEvent(new TouchEvent('touchmove',{bubbles:true,cancelable:true,touches:[point(230)]}));el.dispatchEvent(new TouchEvent('touchend',{bubbles:true,changedTouches:[point(230)]}));});await p.waitForTimeout(100);assert.equal(new URL(p.url()).pathname,'/','browser edge zone is reserved');
   const mt=await context.newCDPSession(p),mr=await mentor.boundingBox(),my=Math.max(100,Math.min(600,mr.y+mr.height/2));await mt.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:220,y:my},{x:260,y:my+30}]});await mt.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:80,y:my},{x:120,y:my+30}]});await mt.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await mt.detach();assert.equal(new URL(p.url()).pathname,'/','multi-touch never navigates');

  }
  assert.deepEqual(errors,[]);await context.close();console.log(width,locale,large?'large':'default','Home → Insights → Habit → Back, evidence, bleed and motion passed');
 }
 const fresh=await api('/api/life/30days/projects','POST',{title:'새 기록',start:shift(-1),end:shift(28),items:[{label:'새 습관'}],clientMutationId:crypto.randomUUID()});const c=await browser.newContext({viewport:{width:390,height:844}});await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);const p=await c.newPage();await p.goto(origin+`/projects/30days?id=${fresh.challenge.id}&tab=insights`);await p.locator('.record-discovery').waitFor();assert.equal(await p.locator('.record-discovery .discovery-comparison').count(),0,'thin data does not invent a comparison');await c.close();
}catch(error){for(const c of browser?.contexts()??[])for(const p of c.pages()){await p.screenshot({path:out+'/failure.png'}).catch(()=>{});console.error(await p.evaluate(()=>({url:location.pathname+location.search,width:innerWidth,scrollWidth:document.documentElement.scrollWidth,offenders:[...document.querySelectorAll('body *')].filter(el=>{const r=el.getBoundingClientRect();return r.width&&r.height&&(r.right>innerWidth+1||r.left< -1);}).slice(0,12).map(el=>({tag:el.tagName,cls:typeof el.className==='string'?el.className:'svg',left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right}))})).catch(()=>null));}throw error;}finally{await browser?.close();await h.close();}
