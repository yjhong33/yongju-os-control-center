import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {PATTERN_LANDSCAPE_PATH} from '../lib/ui/pattern-landscape.mjs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5627',out='.sites-runtime/insight-interactions';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5627,bindings:{ONBOARDING_GATE:'off'}});let browser;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date()),shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,body)=>{const r=await h.fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});assert.ok(r.ok);return r.json();};
try{
 await h.login();await api('/api/life/personal-os/bootstrap',{clientMutationId:crypto.randomUUID()});
 const made=await api('/api/life/30days/projects',{title:'Daily project',start:shift(-21),end:shift(8),items:[{label:'기상 직후 물'},{label:'손톱 물어뜯지 않기'},{label:'운동'}],clientMutationId:crypto.randomUUID()}),pid=made.challenge.id,items=made.items;
 const owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(items[0].id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE project_id=?').bind(shift(-21)+'T00:00:00+09:00',pid).run();
 const checks=[];for(let i=0;i<3;i++)for(let n=0;n<21;n++)if(i===0?![4,11,17].includes(n):i===1?[0,3,5,7,9,11,13,16,19].includes(n):[1,3,6,9,13,18].includes(n))checks.push(h.db().prepare('INSERT INTO personal_os_day_checks(user_id,item_id,date,checked_at) VALUES(?,?,?,?)').bind(owner.user_id,items[i].id,shift(n-21),shift(n-21)+'T09:00:00+09:00'));
 await h.db().batch(checks);
 const goal=(await api('/api/life',{type:'project',title:'McKinsey'})).item.id;
 const detailGoal=await(await h.fetch(`/api/projects/${goal}`)).json();
 const goalPeriod=await h.fetch(`/api/projects/${goal}`,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({expectedVersion:detailGoal.item.version,periodStart:shift(-30),targetDate:shift(-7)})});assert.ok(goalPeriod.ok);
 for(let n=0;n<3;n++)await api(`/api/projects/${goal}/steps`,{clientId:crypto.randomUUID(),title:`계획 검토 ${n+1}`,makeNext:n===2});
 await h.db().prepare("UPDATE project_steps SET status='done' WHERE project_id=? AND id IN (SELECT id FROM project_steps WHERE project_id=? ORDER BY position LIMIT 2)").bind(goal,goal).run();
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const ck=h.session().split(';')[0],ci=ck.indexOf('=');


 for(const {width,mode} of [{width:390,mode:'motion'},{width:320,mode:'app'},{width:1440,mode:'system'}].filter(x=>!process.env.INTERACTION_CASE||String(x.width)===process.env.INTERACTION_CASE)){
 const c=await browser.newContext({viewport:{width,height:900},isMobile:width<800,hasTouch:true,reducedMotion:mode==='system'?'reduce':'no-preference'});await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);if(mode==='app')await c.addInitScript(()=>localStorage.setItem('yj-prefs',JSON.stringify({reduceMotion:true,textSize:'large'})));
 const p=await c.newPage(),errors=[];if(width<800){const safe=await c.newCDPSession(p);await safe.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34,left:0,right:0}});}p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+`/projects/30days?id=${pid}`);const wave=p.locator('.insight-teaser[data-topic=trend] .insight-wave-immersive');await wave.scrollIntoViewIfNeeded();const light=wave.locator('.insight-wave-arrival');await light.waitFor();
 await p.locator('.insight-teaser-metric-label').filter({hasText:'달성률'}).waitFor();assert.equal(await wave.getAttribute('data-elapsed'),'21');assert.equal(await wave.getAttribute('data-period-days'),'30');assert.match(await wave.locator('figcaption').innerText(),/경과 21\/30일/);assert.equal(await wave.locator('.discovery-wave-draw>path').last().getAttribute('d'),PATTERN_LANDSCAPE_PATH);
 const anchor=await light.evaluate(el=>({progress:Number(el.dataset.progress),left:parseFloat(el.style.left)}));assert.equal(anchor.progress,70,'21 completed calendar days in the configured30-day project');assert.ok(Math.abs(anchor.progress-anchor.left)<.001,JSON.stringify(anchor));assert.equal(await wave.locator('.discovery-wave-draw').evaluate(el=>el.getAnimations().length),0,'wave never reveals or hides while the light lands');
 if(mode==='motion'){
  await p.waitForTimeout(200);await p.evaluate(()=>{window.__lightStarts=[];document.addEventListener('culio-chart-start',e=>{if(e.target.matches('.insight-wave-immersive'))window.__lightStarts.push({time:performance.now(),href:location.href});});});await p.locator('.v2-tabs a[href="/"]').click();await p.locator('.v2-root[data-screen=home]').waitFor();const returnAt=await p.evaluate(()=>performance.now());await p.goBack();await wave.waitFor();await wave.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await p.waitForTimeout(150);
  const replay=await light.evaluate(el=>({animations:el.getAnimations().map(a=>({state:a.playState,time:a.currentTime,start:a.startTime})),state:el.closest('[data-motion-state]')?.getAttribute('data-motion-state'),route:location.href,visit:document.querySelector('.v2-root')?.outerHTML.slice(0,250)}));await p.screenshot({path:out+'/return-debug.png'});const starts=await p.evaluate(()=>window.__lightStarts);assert.ok(starts.some(s=>s.time>=returnAt),JSON.stringify({replay,starts,returnAt}));assert.ok(replay.animations.some(a=>a.state==='running'&&Number(a.time)<1800),JSON.stringify(replay));
 }
 await p.waitForTimeout(mode==='motion'?2700:100);assert.equal(parseInt(await p.locator('.insight-teaser[data-topic=trend] .insight-teaser-number').innerText()),52,'reentry count-up restores the actual completion rate independently of the period light');await p.screenshot({path:out+`/collection-${width}-${mode}.png`});
 await p.locator('.insight-teaser[data-topic=trend]').click();const detail=p.locator('.insight-chapter-detail'),range=detail.getByRole('slider',{name:'일별 기록 탐색'});await range.waitFor();
 const bar=detail.locator('.v2-30d-bar[data-level]').first();
 const tooltip=detail.locator('.pattern-record-tooltip');
 if(mode==='motion'){
  const timeline=await detail.locator('.pattern-record-plot').evaluate(el=>{
   const past=[...el.querySelectorAll('.v2-30d-bar[data-state=past][data-level],.v2-30d-trendline')],end=Math.max(...past.flatMap(e=>e.getAnimations().map(a=>Number(a.effect.getComputedTiming().endTime))));
   const all=el.getAnimations({subtree:true});for(const a of all){a.pause();a.currentTime=end-10;}
   const today=el.querySelector('.v2-30d-bar[data-state=today]'),tip=el.querySelector('.pattern-record-annotation');
   const before={today:getComputedStyle(today).visibility,tooltip:getComputedStyle(tip).visibility};
   for(const a of all)a.currentTime=end+500;
   const after={today:getComputedStyle(today).visibility,tooltip:getComputedStyle(tip).visibility};
   const now=document.timeline.currentTime;for(const a of all){a.currentTime=0;a.play();if(now!==null)a.startTime=now;}
   return {end,before,after};
  });assert.equal(timeline.before.today,'hidden','today waits for the full historical build');assert.equal(timeline.before.tooltip,'hidden');assert.equal(timeline.after.today,'visible');assert.equal(timeline.after.tooltip,'visible');
 }

 for(let n=0;n<3;n++){
  await detail.getByRole('tab',{name:'요일별',exact:true}).click();await detail.getByRole('tab',{name:'날짜별',exact:true}).click();
  if(mode==='motion'){const a=await bar.evaluate(el=>el.getAnimations().map(a=>({state:a.playState,time:a.currentTime})));assert.ok(a.some(a=>a.state==='running'&&Number(a.time)<1000),JSON.stringify(a));}
 }
 await detail.getByRole('button',{name:'이번 주',exact:true}).click();await detail.getByRole('button',{name:'전체',exact:true}).click();if(mode==='motion')assert.ok(await bar.evaluate(el=>el.getAnimations().some(a=>a.playState==='running'&&Number(a.currentTime)<1000)),'period reentry replays the whole graph');await range.focus();await p.keyboard.press('End');assert.match(await range.getAttribute('aria-valuetext'),/예정/);assert.equal(await detail.locator('.pattern-record-cursor i').count(),0,'future is never plotted as an observed zero');assert.ok(await detail.getByRole('button',{name:'기록 보기',exact:true}).isDisabled());
 await p.keyboard.press('Home');const edge=await tooltip.evaluate(el=>{const r=el.getBoundingClientRect(),p=el.closest('.pattern-record-plot').getBoundingClientRect();return {left:r.left,right:r.right,plotLeft:p.left,plotRight:p.right};});assert.ok(edge.left>=edge.plotLeft-1&&edge.right<=edge.plotRight+1,'first-day tooltip stays inside the plot '+JSON.stringify(edge));assert.ok((await range.getAttribute('aria-valuetext')).startsWith(`${Number(shift(-21).slice(5,7))}.${Number(shift(-21).slice(8,10))} · `));await p.keyboard.press('ArrowRight');assert.equal(await range.inputValue(),'2');
 const before=Number(await range.inputValue()),r=await range.boundingBox(),touch=await c.newCDPSession(p);const y=r.y+r.height*.7;
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width*.3,y}]});for(let n=1;n<=5;n++){await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:r.x+r.width*(.3+.4*n/5),y}]});await p.waitForTimeout(25);}await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await touch.detach();
 assert.ok(Number(await range.inputValue())>before,'touch scrubbing selects real dates');assert.equal(await detail.locator('.v2-30d-trend-seg [aria-selected=true]').innerText(),'날짜별','chart inspection does not also switch graph types');
 await range.focus();await p.keyboard.press('Home');for(let n=0;n<14;n++)await p.keyboard.press('ArrowRight');const chosen=await detail.locator('.pattern-record-explorer').getAttribute('data-selected-date');assert.equal(chosen,shift(-7));
 // Swipe anywhere on the bars: touch-down does not jump to that x position.
 const graphBox=await detail.locator('.pattern-record-plot').boundingBox(),graphTouch=await c.newCDPSession(p),sx=graphBox.x+graphBox.width*.78,sy=graphBox.y+graphBox.height*.72;
 await graphTouch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:sx,y:sy}]});assert.equal(await range.inputValue(),'15','arbitrary graph touch-down preserves current selection');
 for(let n=1;n<=5;n++){await graphTouch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:sx-graphBox.width/30*n,y:sy}]});await p.waitForTimeout(25);}await p.waitForFunction(()=>document.querySelector('.insight-chapter-detail .pattern-record-range')?.value==='10',{},{timeout:1500});assert.equal(await range.inputValue(),'10','graph swipe left inspects five earlier dates');
 for(let n=1;n<=4;n++){await graphTouch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:sx-graphBox.width/30*(5-n),y:sy}]});await p.waitForTimeout(25);}await graphTouch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});assert.equal(await range.inputValue(),'14','reversing the same swipe follows dates back to the right');
 const verticalBox=await detail.locator('.pattern-record-plot').boundingBox(),vx=verticalBox.x+verticalBox.width*.86,vy=verticalBox.y+verticalBox.height*.62,beforeVertical=await range.inputValue();
 await graphTouch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:vx,y:vy}]});for(let n=1;n<=5;n++){await graphTouch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:vx+1,y:vy-12*n}]});await p.waitForTimeout(25);}await graphTouch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});assert.equal(await range.inputValue(),beforeVertical,'vertical scrolling never changes the inspected record');await graphTouch.detach();
 await range.focus();await p.keyboard.press('Home');for(let n=0;n<14;n++)await p.keyboard.press('ArrowRight');
 await tooltip.click({trial:true});
 const lineSpot=await tooltip.evaluate(el=>{const plot=el.closest('.pattern-record-plot'),cursor=plot.querySelector('.pattern-record-cursor').getBoundingClientRect(),r=plot.getBoundingClientRect();return {x:cursor.x+.5,y:cursor.top-3,width:r.width};}),lineTouch=await c.newCDPSession(p);
 await lineTouch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:lineSpot.x,y:lineSpot.y}]});for(let n=1;n<=5;n++){await lineTouch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:lineSpot.x-lineSpot.width/30*3*n/5,y:lineSpot.y}]});await p.waitForTimeout(25);}await lineTouch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await lineTouch.detach();assert.equal(await range.inputValue(),'12','the connector above the bars also scrubs history');
 await range.focus();await p.keyboard.press('Home');for(let n=0;n<14;n++)await p.keyboard.press('ArrowRight');await tooltip.click({trial:true});
 await p.evaluate(()=>{window.__tipEvents=[];for(const type of ['pointerdown','pointermove','pointerup','pointercancel','gotpointercapture','lostpointercapture','touchstart','touchmove','touchend'])document.addEventListener(type,e=>{const row={type,target:e.target.tagName,cls:String(e.target.className),x:e.clientX,y:e.clientY};window.__tipEvents.push(row);queueMicrotask(()=>{row.prevented=e.defaultPrevented;row.value=document.querySelector('.pattern-record-range')?.value;});},true);});
 const tipBox=await tooltip.boundingBox(),plotBox=await detail.locator('.pattern-record-plot').boundingBox(),tipTouch=await c.newCDPSession(p),grabX=tipBox.x+tipBox.width/2,grabY=tipBox.y+tipBox.height/2;
 await tipTouch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:grabX,y:grabY}]});
 for(let n=1;n<=5;n++){await tipTouch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:grabX-plotBox.width/30*n,y:grabY}]});await p.waitForTimeout(25);}
 await tipTouch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await tipTouch.detach();assert.equal(await range.inputValue(),'10',JSON.stringify({tipBox,plotBox,events:await p.evaluate(()=>window.__tipEvents)}));
 const join=await tooltip.evaluate(el=>{const bubble=el.getBoundingClientRect(),plot=el.closest('.pattern-record-plot'),svg=plot.querySelector('.pattern-record-tether'),line=svg.querySelector('path'),box=svg.getBoundingClientRect(),end=line.getPointAtLength(line.getTotalLength()).matrixTransform(svg.getScreenCTM()),start=line.getPointAtLength(0).matrixTransform(svg.getScreenCTM());return {bubbleEnd:bubble.bottom,start:start.y,end:end.y,baseline:plot.querySelector('.v2-30d-bars').getBoundingClientRect().bottom,paths:svg.querySelectorAll('path').length};});assert.equal(join.paths,1);assert.ok(Math.abs(join.bubbleEnd-join.start)<1.5&&Math.abs(join.end-join.baseline)<1.5,'continuous capsule-to-baseline guide '+JSON.stringify(join));
 assert.equal(await detail.getByRole('button',{name:'이전 기록',exact:true}).count(),0,'old chevrons removed');assert.equal(await detail.locator('.pattern-record-grid i').allTextContents().then(v=>v.join(',')),'0%,50%,100%');
 const rail=detail.locator('.pattern-record-dates');assert.equal(await rail.getByRole('button').count(),30);if(mode!=='motion')assert.equal(await rail.getByRole('button').first().evaluate(el=>el.getAnimations().length),0,'date rail honors both reduced-motion settings');const early=rail.getByRole('button').nth(4);await early.click();assert.equal(await range.inputValue(),'5');assert.equal(await early.getAttribute('aria-pressed'),'true');await detail.locator('.pattern-record-date-head button').click();assert.equal(await range.inputValue(),'22','Today selects actual current day, never a fabricated observation');assert.match(await range.getAttribute('aria-valuetext'),/진행 중/);

 await range.focus();await p.keyboard.press('Home');for(let n=0;n<14;n++)await p.keyboard.press('ArrowRight');
 const original=(await range.getAttribute('aria-valuetext')).split(' · ');assert.equal(await detail.locator('.pattern-record-tooltip strong').evaluate(el=>el.firstChild.textContent),original[1],'large metric shows selected original rate');assert.match(await detail.locator('.pattern-record-tooltip small').innerText(),new RegExp(original[2]));await range.blur();await p.waitForTimeout(mode==='motion'?2800:100);await p.screenshot({path:out+`/explore-${width}-${mode}.png`});
 if(mode==='motion'){
  const modal=p.locator('.v2-pos-sheet[open]');
  for(let visit=0;visit<2;visit++){
   await p.getByRole('button',{name:'상세 닫기',exact:true}).click();await modal.waitFor({state:'hidden'});await wave.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await p.waitForTimeout(120);
   await wave.evaluate(el=>new Promise((resolve,reject)=>{if(el.getAttribute('data-motion-state')!=='waiting'){resolve();return;}const timer=setTimeout(()=>{observer.disconnect();reject(Error('chart did not cross its reveal threshold'));},2000),observer=new MutationObserver(()=>{if(el.getAttribute('data-motion-state')==='waiting')return;clearTimeout(timer);observer.disconnect();resolve();});observer.observe(el,{attributes:true,attributeFilter:['data-motion-state']});}));const state=await wave.getAttribute('data-motion-state');assert.equal(state,'playing','a previous visit completion cannot prematurely finish the new visit');
   await p.locator('.insight-teaser[data-topic=trend]').click({force:true});await range.waitFor();
   assert.ok(await bar.evaluate(el=>el.getAnimations().some(a=>a.playState==='running')),'popup reopening restarts its complete sequential chart');
  }
  await range.focus();await p.keyboard.press('Home');for(let n=0;n<14;n++)await p.keyboard.press('ArrowRight');
 }
 await detail.getByRole('button',{name:'기록 보기',exact:true}).click();await p.waitForFunction(date=>location.search.includes('tab=log')&&new URL(location.href).searchParams.get('date')===date,chosen);await p.goto(origin+`/projects?id=${goal}`);await p.locator('.v2-goal-ring').waitFor();await p.waitForTimeout(1800);assert.equal(await p.locator('.v2-goal-bars').count(),0,'unexplained weekly mini-bars removed');assert.match(await p.locator('.v2-goal-ring').innerText(),/67%/);await p.screenshot({path:out+`/goal-${width}-${mode}.png`});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);assert.deepEqual(errors,[]);await c.close();console.log('PASS',width,mode,'percentage light, cached return, repeated graph replay, native touch/keyboard search, future honesty and exact record drill-in');
 }
 const english=await browser.newContext({viewport:{width:430,height:900},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await english.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await english.addInitScript(()=>localStorage.setItem('yj-prefs',JSON.stringify({english:true,reduceMotion:true})));
 const ep=await english.newPage();await ep.goto(origin+`/projects/30days?id=${pid}&insight=trend`);
 const englishRange=ep.getByRole('slider',{name:'Explore daily records',exact:true});await englishRange.waitFor();const explorer=ep.locator('.pattern-record-explorer');
 assert.equal(await explorer.getByRole('button',{name:'Previous record',exact:true}).count(),0);await explorer.getByRole('group',{name:'Select a date',exact:true}).waitFor();await explorer.getByRole('button',{name:'Today',exact:true}).waitFor();await explorer.getByRole('button',{name:'Record',exact:true}).waitFor();await explorer.getByRole('img',{name:'Daily completion chart',exact:true}).waitFor();
 await englishRange.focus();await ep.keyboard.press('End');assert.match(await englishRange.getAttribute('aria-valuetext'),/Upcoming/);for(let n=0;n<8;n++)await ep.keyboard.press('ArrowLeft');assert.match(await englishRange.getAttribute('aria-valuetext'),/In progress/);await ep.keyboard.press('Home');assert.doesNotMatch(await explorer.innerText(),/[가-힣]/);await english.close();console.log('PASS English explorer labels, actions, current/future status and native range');
}catch(e){for(const c of browser?.contexts()??[])for(const p of c.pages()){console.log('FAIL PAGE',await p.evaluate(()=>({path:location.pathname,title:document.title,screen:document.querySelector('.v2-root')?.getAttribute('data-screen')})).catch(()=>null));await p.screenshot({path:out+'/failure.png'}).catch(()=>{});}throw e;}finally{await browser?.close();await h.close();}
