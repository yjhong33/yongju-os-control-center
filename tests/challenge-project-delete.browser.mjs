// Existing versioned soft delete, actual isolated Worker/D1; no user projects or external services.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5682',out='.sites-runtime/challenge-project-delete';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5682});let b;
const today=new Date(Date.now()+9*3600e3).toISOString().slice(0,10),shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});return {status:r.status,...await r.json()};};
try{await h.login();b=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const keep=await api('/api/life/30days/projects','POST',{title:'보존할 프로젝트',start:shift(-4),end:shift(55),items:[{label:'보존 습관'}],clientMutationId:crypto.randomUUID()});assert.ok(keep.challenge.id);
 for(const [width,large,en,reduce] of [[320,true,false,false],[390,false,false,false],[430,false,true,true],[1440,false,true,false]]){
  const made=await api('/api/life/30days/projects','POST',{title:'삭제 확인 '+width,start:shift(-4),end:shift(55),items:[{label:'기록을 남길 습관 '+width}],clientMutationId:crypto.randomUUID()}),id=made.challenge.id;
  await api(`/api/life/30days/projects/${id}/reflection`,'PUT',{date:today,body:'삭제 후에도 복원할 기록',clientMutationId:crypto.randomUUID()});
  const before=await api(`/api/life/30days/projects/${id}/day?date=${today}`);
  const c=await b.newContext({viewport:{width,height:900},isMobile:width<800,hasTouch:true,reducedMotion:reduce?'reduce':'no-preference'});await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await c.addInitScript(({large,en})=>localStorage.setItem('yj-prefs',JSON.stringify({english:en,textSize:large?'large':'default'})),{large,en});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));let deletes=0;p.on('request',r=>{if(r.method()==='DELETE'&&new URL(r.url()).pathname===`/api/projects/${id}`)deletes++;});
  await p.goto(origin+`/projects/30days?id=${id}`);const menu=p.getByRole('button',{name:en?'Project options':'프로젝트 메뉴',exact:true});await menu.waitFor();
  const rect=await menu.boundingBox(),calendar=await p.getByRole('button',{name:'챌린지 설정 (이름·기간)',exact:true}).boundingBox();assert.ok(rect&&calendar&&rect.width>=44&&rect.height>=44&&rect.x+rect.width<=calendar.x&&Math.abs(rect.y-calendar.y)<1);
  const ask=async()=>{await menu.click();await p.getByRole('menuitem',{name:en?'Delete project':'프로젝트 삭제',exact:true}).click();const dialog=p.getByRole('dialog',{name:en?'Delete this project?':'이 프로젝트를 삭제할까요?',exact:true});await dialog.waitFor();return dialog;};
  let d=await ask();await p.screenshot({path:`${out}/${width}-confirm.png`});await d.getByRole('button',{name:en?'Cancel':'취소',exact:true}).click();assert.equal(deletes,0);assert.equal((await api(`/api/projects/${id}`)).status,200);
  if(width===390){await p.route(`**/api/projects/${id}`,route=>route.request().method()==='DELETE'?route.fulfill({status:503,json:{ok:false,code:'storage_unavailable'}}):route.fallback());d=await ask();await d.getByRole('button',{name:'삭제',exact:true}).click();await p.getByText('프로젝트를 삭제하지 못했어요.',{exact:true}).waitFor();assert.equal(new URL(p.url()).pathname,'/projects/30days');assert.equal((await api(`/api/projects/${id}`)).status,200);await p.unroute(`**/api/projects/${id}`);}
  d=await ask();await d.getByRole('button',{name:en?'Delete':'삭제',exact:true}).click();await p.waitForURL(origin+'/projects');assert.equal((await api(`/api/projects/${id}`)).status,404);assert.equal((await api(`/api/projects/${keep.challenge.id}`)).status,200);
  const trash=p.locator('details.v2-trash');await trash.waitFor();await trash.locator('summary').click();await trash.getByRole('button',{name:(en?'Restore ':'')+made.challenge.title+(en?'':' 복원'),exact:true}).click();await trash.waitFor({state:'detached'});
  const after=await api(`/api/life/30days/projects/${id}/day?date=${today}`);assert.equal(after.status,200);assert.deepEqual(after.items,before.items);assert.equal(after.reflection.body,before.reflection.body);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth),false);assert.deepEqual(errors,[]);await c.close();console.log('PASS visible project delete',width,large?'Large':'default',en?'en':'ko','confirm/cancel, failure, versioned trash/restore and records retained');
 }
}finally{await b?.close();await h.close();}
