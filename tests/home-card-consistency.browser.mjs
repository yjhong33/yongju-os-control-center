import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5571',out='.sites-runtime/home-card-consistency';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5571,bindings:{ONBOARDING_GATE:'off'}});let b;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
const shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});const data=await r.json();assert.ok(r.ok,`${path}: ${r.status} ${JSON.stringify(data).slice(0,180)}`);return data;};
try{
 await h.login();await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 const made=await api('/api/life/30days/projects','POST',{title:'실제 기록 검증',start:shift(-19),end:shift(10),items:[{label:'독서'},{label:'운동'},{label:'일기'}],clientMutationId:crypto.randomUUID()});
 const pid=made.challenge.id,items=made.items,href=`/projects/30days?id=${encodeURIComponent(pid)}`;
 const owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(items[0].id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE user_id=? AND project_id=?').bind(shift(-19)+'T00:00:00+09:00',owner.user_id,pid).run();
 for(let n=1;n<=19;n++)for(let i=0;i<items.length;i++)if(i===0||(n+i)%3===0)await h.db().prepare('INSERT INTO personal_os_day_checks (user_id,item_id,date,checked_at) VALUES (?,?,?,?)').bind(owner.user_id,items[i].id,shift(-n),shift(-n)+'T09:00:00+09:00').run();
 assert.ok((await api(`/api/life/30days/projects/${pid}/insights?period=all`)).summary.eligible>0,'historical synthetic records are eligible');
 const goal=await api('/api/life','POST',{type:'project',title:'특허 사업화 검증'});
 const goalId=goal.item.id,execution=await api(`/api/projects/${goalId}`);
 await api(`/api/projects/${goalId}`,'PATCH',{expectedVersion:execution.item.version,periodStart:process.env.CARD_EDGE==='1'?shift(-89):today,targetDate:process.env.CARD_EDGE==='1'?today:shift(89)});
 for(let i=0;i<6;i++)await api(`/api/projects/${goalId}/steps`,'POST',{clientId:crypto.randomUUID(),title:`계획서 검토 ${i+1}`,makeNext:i===0});
 await h.db().prepare("UPDATE project_steps SET status='done' WHERE project_id=? AND id IN (SELECT id FROM project_steps WHERE project_id=? ORDER BY position LIMIT 4)").bind(goalId,goalId).run();
 const noPeriod=await api('/api/life','POST',{type:'project',title:'기간 없는 프로젝트'}),noPeriodId=noPeriod.item.id;
 const display=(await api('/api/display-settings')).item;
 await api('/api/display-settings','PUT',{expectedVersion:display.version,sectionOrder:display.sectionOrder,projectOrder:[pid,goalId,noPeriodId,...display.projectOrder.filter(id=>![pid,goalId,noPeriodId].includes(id))],projectAppearance:display.projectAppearance});
 b=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE??'/usr/bin/chromium'});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const cases=[320,390,430,1440].flatMap(width=>['ko','en'].map(locale=>({width,locale,large:false}))).concat(['ko','en'].map(locale=>({width:320,locale,large:true}))).filter(c=>process.env.CARD_EDGE!=='1'||c.large||(c.width===390&&c.locale==='ko'));
 for(const {width,locale,large} of cases){
  const c=await b.newContext({viewport:{width,height:950},isMobile:width<500,hasTouch:true});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(({locale,large})=>location.protocol==='http:'&&localStorage.setItem('yj-prefs',JSON.stringify({english:locale==='en',textSize:large?'large':'default'})),{locale,large});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin);await p.locator(`.v2-pj-card[data-project-row="${goalId}"] .v2-goal-cells i`).first().waitFor();await p.locator(`.v2-pj-card[data-project-row="${pid}"] .v2-period-badge`).waitFor();
  const bad=await p.evaluate(()=>{
   const bad=[];
   for(const title of document.querySelectorAll('.v2-home-sec-head h2')){
    for(const n of title.childNodes)if(n.nodeType===3&&n.textContent.trim()){const r=document.createRange();r.selectNodeContents(n);if(r.getClientRects().length>1)bad.push('wrapped header '+n.textContent);}
   }
   for(const tab of document.querySelectorAll('.v2-tab')){
    const icon=tab.querySelector('svg');if(!tab.getBoundingClientRect().width||!icon||!tab.textContent.trim()||document.documentElement.hasAttribute('data-dock-min'))continue;
    const n=[...tab.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(n){const r=document.createRange();r.selectNodeContents(n);if(r.getBoundingClientRect().top<icon.getBoundingClientRect().bottom+2)bad.push('dock label touches icon');}
   }
   if(document.documentElement.scrollWidth>innerWidth)bad.push('horizontal overflow');return bad;
  });assert.deepEqual(bad,[],`${width} ${locale} ${large}: Home headers/dock`);
  const geometry=await p.evaluate(ids=>ids.map(id=>{const card=document.querySelector(`.v2-pj-card[data-project-row="${id}"]`),top=card.querySelector('.v2-pj-top').getBoundingClientRect(),grid=card.querySelector('.v2-30d-home-progress,.v2-goal-cells').getBoundingClientRect(),cell=card.querySelector('.v2-30d-home-progress i,.v2-goal-cells i').getBoundingClientRect();return{offset:grid.top-top.top,gap:grid.top-top.bottom,cellWidth:cell.width,cellHeight:cell.height};}),[pid,goalId]);
  for(const key of ['offset','gap','cellWidth','cellHeight'])assert.ok(Math.abs(geometry[0][key]-geometry[1][key])<1.1,`${key}: ${JSON.stringify(geometry)}`);
  assert.equal(await p.locator(`.v2-pj-card[data-project-row="${pid}"] .v2-period-badge`).innerText(),'20/30');
  assert.ok((await p.locator(`.v2-pj-card[data-project-row="${pid}"] .v2-project-fact[data-fact="status"]`).innerText()).includes(locale==='en'?'To do':'할 일'));
  // The mentor wraps complete short sentences first, but a long sentence still fits the viewport.
  const prose=await p.evaluate(()=>{const el=document.querySelector('.v2-mentor-text');if(!el)return null;el.innerHTML='<span class="v2-sentence">오늘도 한 걸음이면 충분해요. </span><span class="v2-sentence">내일도 함께해요.</span>';const spans=[...el.children];return spans.map(x=>({w:x.clientWidth,scroll:x.scrollWidth,display:getComputedStyle(x).display}));});if(prose)assert.ok(prose.every(x=>x.w>=x.scroll&&x.display==='inline-block'));
  assert.equal(await p.locator('.v2-pj-stack').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),2,'Home retains two columns');
  await p.locator('.v2-pj-stack').scrollIntoViewIfNeeded();await p.waitForTimeout(850);
  assert.equal(await p.locator('.v2-pj-stack .v2-project-percent small,.v2-pj-stack .v2-project-period-days').count(),0);
  assert.equal(await p.locator('.v2-pj-stack a a').count(),0);
  for(const id of [pid,goalId]){const metric=p.locator(`.v2-pj-card[data-project-row="${id}"] a.v2-project-percent`);assert.equal(await metric.count(),1);const link=new URL(await metric.getAttribute('href'),origin);assert.ok((await metric.getAttribute('href')).includes(id));}
  const footers=await p.locator('.v2-pj-stack .v2-pj-card').evaluateAll(cards=>cards.map(card=>{const c=card.getBoundingClientRect(),metric=card.querySelector('.v2-project-percent'),n=metric.querySelector('strong').getBoundingClientRect(),d=metric.getBoundingClientRect();return{top:c.top,number:n.bottom,days:d.bottom,inset:c.bottom-d.bottom};}));
  for(const footer of footers){const peers=footers.filter(other=>Math.abs(other.top-footer.top)<1);for(const peer of peers){assert.ok(Math.abs(peer.number-footer.number)<1,`mixed card number baseline: ${JSON.stringify(peers)}`);assert.ok(Math.abs(peer.days-footer.days)<1,`mixed card date baseline: ${JSON.stringify(peers)}`);}assert.ok(footer.inset>=10&&footer.inset<=16,JSON.stringify(footer));}
  assert.equal(await p.locator(`.v2-pj-card[data-project-row="${noPeriodId}"] .v2-project-percent`).getAttribute('data-rate'),null,'no period never falls back to task completion');await p.screenshot({path:`${out}/home-${width}-${locale}${large?'-large':''}.png`,fullPage:true});
  if(width===390&&locale==='ko'&&!large){for(const id of [pid,goalId]){const link=p.locator(`.v2-pj-card[data-project-row="${id}"] a.v2-project-percent`),href=await link.getAttribute('href');await link.click();await p.waitForURL(url=>url.href.includes(id));await p.goto(origin);await p.locator(`.v2-pj-card[data-project-row="${id}"] a.v2-project-percent`).waitFor();}}
  await p.goto('about:blank');

  const projectReads=[];let onProjects=true;p.on('request',request=>{if(onProjects&&request.method()==='GET')projectReads.push(new URL(request.url()).pathname);});
  if(width===390&&locale==='ko')await p.route('**/api/life/30days/today',async route=>{await new Promise(resolve=>setTimeout(resolve,300));await route.continue();});
  await p.goto(origin+'/projects');await p.locator('.v2-project-card .v2-goal-cells i').first().waitFor();await p.locator('.v2-30d-pj .v2-period-badge').first().waitFor();onProjects=false;
  assert.ok(projectReads.includes('/api/life/30days/today'),'aggregate habit read starts with list');assert.equal(projectReads.filter(path=>/\/30days\/(active|projects\/[^/]+(?:\/day)?)$/.test(path)).length,0,`active cards require no per-card period/day waterfall: ${JSON.stringify(projectReads)}`);
  const anatomy=await p.locator('.v2-project-card').evaluateAll(cards=>cards.map(card=>({facts:[...card.querySelectorAll('[data-fact]')].map(el=>el.dataset.fact),width:card.offsetWidth,parent:card.closest('.v2-project-grid').clientWidth,status:card.querySelector('[data-fact=status]')?.textContent})));
  const goalRate=p.locator(`.v2-project-card[href*="${goalId}"] .v2-project-percent`);await goalRate.waitFor();assert.equal(await goalRate.getAttribute('data-rate'),process.env.CARD_EDGE==='1'?'100':'1','period position is independent of four completed tasks');
  const habitRate=p.locator(`.v2-project-card[href*="${pid}"] .v2-project-percent`);assert.equal(await habitRate.getAttribute('data-rate'),'67','day twenty of thirty, independent of checks');
  for(const card of anatomy){assert.deepEqual(card.facts,['status','next','resources']);assert.ok(Math.abs(card.width-card.parent)<1,'one full-width card per row');assert.doesNotMatch(card.status,/Loading|불러오는/);}
  const markers=await p.locator('.v2-project-card .v2-30d-home-progress i[data-state=today],.v2-project-card .v2-goal-cells i[data-progress-current]').evaluateAll(cells=>cells.map(el=>{const c=getComputedStyle(el);return{outline:c.outlineStyle,shadow:c.boxShadow,animation:c.animationDuration};}));assert.ok(markers.length>=2);for(const marker of markers){assert.equal(marker.outline,'none');assert.equal(marker.animation,'2.4s');assert.match(marker.shadow,/inset/);}

  const cards=p.locator('.v2-project-card');const sampled=[];for(let i=0;i<await cards.count();i++){const card=cards.nth(i);if(!await card.locator('.v2-goal-cells,.v2-30d-home-progress').count())continue;sampled.push(await card.evaluate(el=>{const top=el.querySelector('.v2-project-card-top').getBoundingClientRect(),grid=el.querySelector('.v2-goal-cells,.v2-30d-home-progress').getBoundingClientRect();return grid.top-top.bottom;}));}
  assert.ok(sampled.length>=2);assert.ok(Math.max(...sampled)-Math.min(...sampled)<1.1,`Projects gaps ${sampled}`);
  const style=await cards.first().evaluate(el=>getComputedStyle(el).backgroundImage);assert.match(style,/radial-gradient/);assert.match(style,/linear-gradient/);
  // Editorial arrivals (M4) move text briefly; measure the settled layout.
  await p.waitForFunction(()=>!document.querySelector('[data-ed-s="in"]'),null,{timeout:8000});
  for(const card of await cards.all()){const boxes=await card.evaluate(el=>{const c=el.getBoundingClientRect(),p=el.querySelector('.v2-project-percent').getBoundingClientRect(),r=el.querySelector('[data-fact=resources]').getBoundingClientRect();return{inset:c.right-p.right,bottom:c.bottom-p.bottom,clear:p.left-r.right};});assert.ok(boxes.inset>=10&&boxes.bottom>=10&&boxes.clear>=8,JSON.stringify(boxes));}
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);await p.screenshot({path:`${out}/projects-${width}-${locale}${large?'-large':''}.png`,fullPage:true});if(width===390&&locale==='ko'&&!large){
   await p.goto(origin);const live=p.locator(`.v2-pj-card[data-project-row="${pid}"] .v2-project-percent`);await live.waitFor();
   await api(`/api/life/30days/items/${items[0].id}/checks/${today}`,'PUT',{done:true,clientMutationId:crypto.randomUUID()});await p.evaluate(()=>window.dispatchEvent(new Event('curlio-30d-changed')));await p.waitForFunction(id=>document.querySelector(`.v2-pj-card[data-project-row="${id}"] [data-fact=status]`)?.textContent.includes('1/3'),pid);await p.locator(`.v2-pj-card[data-project-row="${pid}"] .v2-project-percent[data-rate="67"]`).waitFor();
   await api(`/api/life/30days/items/${items[0].id}/checks/${today}`,'PUT',{done:false,clientMutationId:crypto.randomUUID()});await p.evaluate(()=>window.dispatchEvent(new Event('curlio-30d-changed')));await p.waitForFunction(id=>document.querySelector(`.v2-pj-card[data-project-row="${id}"] [data-fact=status]`)?.textContent.includes('0/3'),pid);await p.locator(`.v2-pj-card[data-project-row="${pid}"] .v2-project-percent[data-rate="67"]`).waitFor();
  }
  await c.close();console.log(width,locale,large?'large':'default','headers, dock, gradients, elapsed percentages, aligned footers and two-column card geometry passed');
 }
}finally{await b?.close();await h.close();}
