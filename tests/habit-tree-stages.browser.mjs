import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {HOME_ARC_PATH} from '../lib/ui/gauge-arc.mjs';
const origin='http://127.0.0.1:5573',out='.sites-runtime/habit-tree-stages';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5573,bindings:{ONBOARDING_GATE:'off'}});let b;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
const shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});const data=await r.json();assert.ok(r.ok,`${path}: ${r.status}`);return data;};
try{
 await h.login();await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 const made=await api('/api/life/30days/projects','POST',{title:'나무 성장 기록',start:shift(-39),end:shift(10),items:['씨앗 기록','새싹 기록','꽃 기록','열매 기록','뿌리 기록'].map(label=>({label})),clientMutationId:crypto.randomUUID()});
 const pid=made.challenge.id,items=made.items,owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(items[0].id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE user_id=? AND project_id=?').bind(shift(-39)+'T00:00:00+09:00',owner.user_id,pid).run();
 for(let index=0;index<5;index++)for(let n=1;n<=[0,5,10,20,35][index];n++)await h.db().prepare('INSERT INTO personal_os_day_checks (user_id,item_id,date,checked_at) VALUES (?,?,?,?)').bind(owner.user_id,items[index].id,shift(-n),shift(-n)+'T09:00:00+09:00').run();
 b=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const cookie=h.session().split(';')[0],ci=cookie.indexOf('=');
 const cases=[320,390,430,1440].flatMap(width=>['ko','en'].map(locale=>({width,locale,large:false}))).concat(['ko','en'].map(locale=>({width:320,locale,large:true})));
 for(const {width,locale,large} of cases){
  const c=await b.newContext({viewport:{width,height:1000},isMobile:width<500,hasTouch:true,reducedMotion:'reduce'});await c.addCookies([{name:cookie.slice(0,ci),value:cookie.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await c.addInitScript(({locale,large})=>localStorage.setItem('yj-prefs',JSON.stringify({english:locale==='en',textSize:large?'large':'default'})),{locale,large});
  await c.addInitScript(ids=>ids.forEach(id=>localStorage.setItem("yj-habit-plan:"+id,JSON.stringify({title:"Existing saved rule",body:"Retain this stored content"}))),items.map(item=>item.id));
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin);await p.locator('.home-momentum svg').waitFor();assert.equal(await p.locator('.hm-track').getAttribute('d'),HOME_ARC_PATH);assert.ok(await p.locator('.home-hero-sky').evaluate(el=>/\/scenes\/[a-z-]+\.webp/.test(getComputedStyle(el).backgroundImage)));
  const stageCases=width===390&&!large?[0,1,2,3,4]:[3];
  for(const index of stageCases){
   await p.goto(origin+`/projects/30days?id=${pid}&item=${items[index].id}`);
   assert.equal(await p.locator('.ii-history-calendar,.ii-hero-tabs,.ii-hero-indicator').count(),0);const stage=p.locator('.ii-stage [data-stage]');await stage.waitFor();assert.equal(await p.locator(".v2-root[data-design=landscape] > .v2-shell").evaluate(el=>getComputedStyle(el).zIndex),"1","all text and controls sit above the background-only blur");assert.match(await p.locator('.v2-root[data-design="landscape"]').evaluate(el=>getComputedStyle(el,'::before').filter),/blur\(2px\)/);assert.equal(await stage.getAttribute('data-stage'),['seed','sprout','flower','fruit','rooted'][index]);
   assert.deepEqual(await p.locator('.ii-stages li').allTextContents(),locale==='en'?['Seed','Sprout','Flower','Fruit','Roots']:['씨앗','새싹','꽃','열매','뿌리']);assert.equal(await p.locator('.ii-stages li[data-on]').innerText(),(locale==='en'?['Seed','Sprout','Flower','Fruit','Roots']:['씨앗','새싹','꽃','열매','뿌리'])[index]);
   assert.equal(await p.locator('.ii-ring-track').getAttribute('d'),HOME_ARC_PATH);assert.equal(await p.locator('.ii-ring svg').getAttribute('viewBox'),'0 0 320 150');assert.equal(await p.locator('.ii-curve-guide').count(),4);assert.equal(await p.locator('.ii-curve-line').evaluate(el=>getComputedStyle(el).strokeDasharray),'none','observed history remains one continuous solid line at every viewport scale');
   const marks=await p.locator('.ii-ring svg').evaluate(svg=>{const path=svg.querySelector('path'),len=path.getTotalLength();return [...svg.querySelectorAll('.ii-ring-tick')].map(el=>{const at=path.getPointAtLength(len*Number(el.dataset.scale)/100);return Math.hypot(at.x-Number(el.getAttribute('cx')),at.y-Number(el.getAttribute('cy')));});});assert.equal(marks.length,4);assert.ok(marks.every(x=>x<.1));
   assert.ok(await p.locator('.v2-root[data-design="landscape"]').evaluate(el=>getComputedStyle(el,'::before').backgroundImage.includes('rooted-tree.webp')));
   const caption=await p.locator('.ii-curve-cap-ahead').innerText();assert.match(caption,locale==='en'?/Keep all 11 remaining: \d+ pts/:/남은 11회 다 지키면 \d+점/);assert.equal(await p.getByText(/남은 실천을 모두 지킨 경우|기간 내 최대|Upper bound if every/).count(),0);
   const bad=await p.evaluate(()=>{const bad=[];for(const el of document.querySelectorAll('.ii-stages li,.ii-curve-cap-ahead'))if(el.scrollWidth>el.clientWidth+1)bad.push(el.textContent);if(document.documentElement.scrollWidth>innerWidth)bad.push('overflow');return bad;});assert.deepEqual(bad,[]);
   await p.screenshot({path:`${out}/growth-${width}-${locale}-${index}${large?'-large':''}.png`,fullPage:true});
  }
  assert.equal(await p.evaluate(id=>JSON.parse(localStorage.getItem('yj-habit-plan:'+id)).title,items[3].id),'Existing saved rule','removing the feature preserves stored user content');
  await p.getByRole('tab').last().click();await p.locator('.ii-pane').waitFor();assert.equal(await p.locator('.ii-plan-pin,.ii-pin').count(),0,'rule pinning is removed, including old saved pins');
  const plans=p.locator('.ii-plan');if(await plans.count()){assert.ok(await plans.locator('.ii-plan-evidence').count()>0,'suggestions show their existing evidence');assert.equal(await plans.locator('button').count(),0,'suggestions are read-only');}
  await p.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));await p.waitForTimeout(200);
  const clarity=await p.locator('.v2-root[data-design=landscape]').evaluate(root=>({backdrop:getComputedStyle(root,'::before').backdropFilter,fade:getComputedStyle(root.querySelector('.v2-bottom-fade')).display,shell:getComputedStyle(root.querySelector('.v2-shell')).filter,buttonWidth:root.querySelector('.ii-back-btn').getBoundingClientRect().width,stackWidth:root.querySelector('.ii-stack').getBoundingClientRect().width}));assert.equal(clarity.backdrop,'none');assert.equal(clarity.fade,'none');assert.equal(clarity.shell,'none');assert.ok(Math.abs(clarity.buttonWidth-clarity.stackWidth)<1);
  await p.screenshot({path:`${out}/suggestions-bottom-${width}-${locale}${large?'-large':''}.png`,fullPage:false});
  assert.deepEqual(errors,[]);await c.close();console.log(width,locale,large?'large':'default','five stages, Home arc, real conditional forecast and tree background passed');
 }
}finally{await b?.close();await h.close();}
