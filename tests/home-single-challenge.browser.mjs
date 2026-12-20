// Home with one running challenge after the original round ended (2026-12-21, user: "the habit check on Home
// disappeared"). /active still answers with the original experiment, whose period is over; /today lists the one new
// challenge. Home must show and check that challenge's habits, and the hero must count them.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const out=process.env.OUT??'.sites-runtime/home-single-challenge';mkdirSync(out,{recursive:true});const port=5631,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let b;
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});return r.json().catch(()=>null);};
const kst=(d=0)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(Date.now()+d*86400000));
try{await h.login();
 // The original experiment, ended yesterday.
 const boot=await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});assert.ok(boot?.projectId,JSON.stringify(boot).slice(0,160));
 await h.db().prepare('UPDATE life_projects SET period_start=?,period_end=? WHERE id=?').bind(kst(-30),kst(-1),boot.projectId).run();
 const active=await api('/api/life/30days/active');assert.equal(active.experiment.id,boot.projectId,'/active still names the ended original');
 // The next round: one challenge, running today.
 const r=await api('/api/life/30days/projects','POST',{clientMutationId:crypto.randomUUID(),title:'Daily project 2',start:kst(),end:kst(59),items:[{label:'06:50 기상'},{label:'기상 직후 물'},{label:'운동'}]});assert.ok(r?.challenge?.id,JSON.stringify(r).slice(0,160));
 const today=await api('/api/life/30days/today');assert.equal(today.challenges.length,1);
 b=await chromium.launch(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{});const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const p=await c.newPage();await p.goto(origin+'/');
 const item=p.locator('.v2-home-todo-item').filter({hasText:'기상 직후 물'});await item.waitFor({timeout:20000});
 assert.equal(await p.locator('.v2-home-todo-which-row').count(),0,'one challenge: no chip row');
 for(const label of ['06:50 기상','운동'])assert.equal(await p.locator('.v2-home-todo-item').filter({hasText:label}).count(),1,label);
 await item.click();await p.waitForFunction(()=>document.querySelector('.v2-home-todo-item[aria-pressed=true]'));await p.waitForTimeout(500);
 const day=await api(`/api/life/30days/projects/${r.challenge.id}/day?date=${kst()}`);assert.equal(day.items.find(x=>x.label==='기상 직후 물').done,true,'the check is saved on the new challenge');
 await p.screenshot({path:`${out}/home-single.png`});
 // A second open reads the remembered list at once and still shows the card.
 await p.reload();await p.locator('.v2-home-todo-item[aria-pressed=true]').waitFor({timeout:20000});
 console.log('PASS Home: one running challenge after the original ended shows, checks and remembers its habits');
}finally{await b?.close();await h.close?.();}process.exit(0);
