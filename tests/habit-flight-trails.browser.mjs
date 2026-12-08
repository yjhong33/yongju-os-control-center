import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5595',out='.sites-runtime/habit-flight-trails';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5595,bindings:{ONBOARDING_GATE:'off'}});let browser;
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
 const cases=[320,390,430,1440].flatMap(width=>['ko','en'].map(locale=>({width,locale,large:false}))).concat(['ko','en'].map(locale=>({width:320,locale,large:true})));
 for(const {width,locale,large} of cases.filter(c=>!process.env.FLIGHT_CASE||`${c.width}-${c.locale}${c.large?'-large':''}`===process.env.FLIGHT_CASE)){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:true,reducedMotion:locale==='en'?'reduce':'no-preference'});
  await context.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await context.addInitScript(p=>localStorage.setItem('yj-prefs',JSON.stringify(p)),{english:locale==='en',textSize:large?'large':'default'});
  const page=await context.newPage();await page.goto(origin+`/projects/30days?id=${pid}`);
  const habit=page.locator('.insight-teaser[data-topic="habits"]');await habit.waitFor();await habit.scrollIntoViewIfNeeded();await habit.locator('.habit-ribbons-plot').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await page.waitForTimeout(1800);if(locale==='ko')await page.waitForFunction(()=>[...document.querySelectorAll('.habit-ribbon')].some(el=>el.getAnimations().some(a=>Number(a.currentTime)>0)));
  const geometry=await habit.locator('.habit-ribbons-plot').evaluate(el=>{
   const box=el.getBoundingClientRect(),bands=[...el.querySelectorAll('.habit-ribbon')];return bands.map((band,i)=>{const path=band.querySelector('.habit-ribbon-surface'),marker=el.querySelectorAll('.habit-ribbon-marker')[i],m=marker.getBoundingClientRect(),end=Number(band.dataset.endX),mark=Number(band.dataset.markX),motion=band.getAnimations()[0];return{rate:Number(band.dataset.habitRate),end,mark,paintEnd:path.getBBox().x+path.getBBox().width,circular:path.getAttribute('d').includes('A'),markerX:(m.left+m.width/2-box.left)/box.width*320,markerSize:m.width,bandSize:box.height/176*24,name:getComputedStyle(band).animationName,duration:getComputedStyle(band).animationDuration,state:motion?.playState,scrub:el.hasAttribute('data-scroll-reveal')||!!el.querySelector('svg[data-scroll-reveal]'),paused:motion?.playState==='paused',time:Number(motion?.currentTime??1),gradient:band.querySelector('.habit-ribbon-surface').getAttribute('fill')};});
  });
  await habit.screenshot({path:`${out}/diagnostic-${width}-${locale}.png`});
  assert.deepEqual(geometry.map(g=>g.rate),[100,95,76]);assert.ok(geometry.every(g=>g.circular&&g.paintEnd<=g.end+.1&&Math.abs(g.markerX-g.mark)<.3&&g.markerSize>g.bandSize&&(!g.paused||g.scrub)&&g.time>0),JSON.stringify(geometry));
  assert.ok(Math.abs((await habit.boundingBox()).height-(await page.locator('.insight-teaser[data-topic=trend]').boundingBox()).height)<1,'insight cards share the same height');
  assert.equal(await habit.locator('.insight-teaser-title').innerText(),locale==='ko'?'자리잡는 습관':'Habits taking root');
  assert.ok(geometry[2].paintEnd<250,'76% leaves its remainder unpainted');await page.waitForTimeout(900);
  await habit.screenshot({path:`${out}/trails-${width}-${locale}${large?'-large':''}.png`});
  const lead=page.locator('#thirty-panel-insights:not([hidden]) .record-discovery');const rails=await lead.locator('.discovery-axis').evaluateAll(es=>es.map(el=>({fill:parseFloat(el.querySelector('.discovery-progress').style.width),rate:Number(el.querySelector('b').dataset.rate),leftArrow:getComputedStyle(el,'::before').display})));assert.ok(rails.every(r=>r.fill===r.rate&&r.leftArrow==='none'));
  const trend=page.locator('.insight-teaser[data-topic="trend"]');await trend.scrollIntoViewIfNeeded();await page.waitForTimeout(350);assert.equal(await trend.locator('.discovery-wave-draw').evaluate(el=>el.getAnimations().length),0,'pattern wave remains static; only its endpoint light animates');
  const wave=await trend.locator('.discovery-wave-draw').evaluate(el=>({scrub:!!el.closest('svg')?.hasAttribute('data-scroll-reveal'),paused:el.getAnimations()[0]?.playState==='paused',time:Number(el.getAnimations()[0]?.currentTime??1)}));assert.ok((!wave.paused||wave.scrub)&&wave.time>0,JSON.stringify(wave));await page.waitForTimeout(1200);
  const glow=await trend.locator('.insight-wave-endpoint').evaluate(el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect(),card=el.closest('.insight-teaser').getBoundingClientRect();return{size:s.width,shadow:s.boxShadow,right:card.right-r.right,top:r.top-card.top,bottom:card.bottom-r.bottom};});assert.ok(Math.abs(parseFloat(glow.size)-6)<.01);assert.ok(glow.shadow.includes('16px')&&glow.right>=20&&glow.top>=20&&glow.bottom>=20,JSON.stringify(glow));
  await trend.screenshot({path:`${out}/wave-${width}-${locale}${large?'-large':''}.png`});
  for(let entry=0;entry<2;entry++){
   await trend.click();const dialog=page.locator('dialog[open]:has(.insight-chapter-detail)');await dialog.waitFor();const bar=dialog.locator('.v2-30d-bar[data-level]').first();await bar.waitFor({state:'attached'});
   const motion=await bar.evaluate(el=>({name:getComputedStyle(el).animationName,time:Number(el.getAnimations()[0]?.currentTime??0)}));assert.equal(motion.name,locale==='en'?'none':'insight-bars-enter');assert.ok(motion.time<1200,'repeated popup entry restarts bars');
   const grip=dialog.locator('.v2-pos-sheet-drag-handle'),paint=await grip.evaluate(el=>{const s=getComputedStyle(el.querySelector('span'));return{outline:s.outlineStyle,border:s.borderTopWidth,background:s.backgroundColor,height:el.getBoundingClientRect().height};});assert.equal(paint.outline,'none');assert.equal(paint.border,'0px');assert.ok(paint.height>=44);assert.match(paint.background,/rgba\(177, 187, 192,/);
   if(entry===1&&width===390&&locale==='ko'){
    await dialog.screenshot({path:out+'/popup-390-ko.png'});const r=await grip.boundingBox(),x=r.x+r.width/2,y=r.y+12;
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y+35,{steps:5});await page.waitForTimeout(40);assert.ok(await dialog.evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).m42)>0);await page.mouse.up();await page.waitForTimeout(360);assert.ok(await dialog.isVisible());assert.ok(Math.abs(await dialog.evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).m42))<1);
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y+125,{steps:6});await page.waitForTimeout(40);await page.mouse.up();await page.waitForTimeout(35);assert.ok(await dialog.isVisible(),'exit keeps modal mounted while it moves');await dialog.waitFor({state:'hidden'});
   }else{await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});}
   await page.waitForURL(url=>!url.searchParams.has('insight'));assert.equal(await trend.evaluate(el=>document.activeElement===el),true);
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await context.close();console.log('PASS',width,locale,large?'Large':'default','circular earned trails, viewport reveals, progress fill, glow, repeated modal entry and return');
 }
}finally{await browser?.close();await h.close();}
