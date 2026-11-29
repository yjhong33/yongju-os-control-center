// Synthetic OIDC + isolated local D1; measures request orchestration, not production phone latency.
import assert from 'node:assert/strict';import{mkdirSync,writeFileSync}from'node:fs';
import{oidcWorkerFixture}from'./oidc-worker-fixture.mjs';import{createPersonalOsStore}from'../lib/personal-os/store.mjs';
const{chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');const port=5487,origin=`http://127.0.0.1:${port}`,out='docs/evidence/backend-performance';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port});let browser;
try{
 assert.equal((await h.login()).status,303);const owner='google:synthetic-google-owner';const {projectId}=await createPersonalOsStore(h.db(),owner).bootstrap({clientMutationId:crypto.randomUUID()});
 const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10),add=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
 await h.db().prepare('UPDATE life_projects SET period_start=?,period_end=? WHERE user_id=? AND id=?').bind(add(today,-20),add(today,9),owner,projectId).run();
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE??'/usr/bin/chromium',args:['--no-sandbox']});const report=[];
 for(const width of [1440,390]){
  const c=await browser.newContext({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390});const cookie=h.session().split(';')[0],at=cookie.indexOf('=');await c.addCookies([{name:cookie.slice(0,at),value:cookie.slice(at+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  const p=await c.newPage();let release,secondary=false;const gate=new Promise(resolve=>release=resolve),requests=[];
  p.on('request',r=>{const u=new URL(r.url());if(u.pathname.startsWith('/api/'))requests.push({url:u.pathname+u.search,method:r.method()});});
  await p.route('**/api/home/bootstrap?**',async route=>{const u=new URL(route.request().url());if(u.searchParams.get('sections')?.includes('attention')){secondary=true;await gate;}await route.continue();});
  await p.goto(origin+'/',{waitUntil:'domcontentloaded'});await p.locator('.v2-home-grid').waitFor({state:'visible',timeout:30000});await p.locator('.yh-launch').waitFor({state:'detached',timeout:30000});assert.equal(secondary,true,'secondary request started');
  const homeBeforeSecondary=true;await p.screenshot({path:`${out}/home-${width}.png`});release();await p.unrouteAll({behavior:'wait'});
  requests.length=0;await p.goto(origin+'/projects/30days',{waitUntil:'domcontentloaded'});await p.getByRole('tab',{name:'인사이트',exact:true}).click();await p.locator('.v2-30d-stats').waitFor({state:'visible',timeout:30000});
  // Other mounted panels share the same response; period switches compute immediately from its local record.
  await p.waitForTimeout(300);const count=()=>requests.filter(r=>r.url.includes('/insights?')).length;const before=count();assert.equal(before,1,JSON.stringify(requests));
  const days=requests.filter(r=>/\/day\?/.test(r.url)).length;assert.ok(days<=3,`day fan-out remains: ${days}`);
  await p.getByRole('button',{name:'최근 7일',exact:true}).click();await p.waitForTimeout(100);assert.equal(count(),before,'period change makes no extra request');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await p.screenshot({path:`${out}/insights-${width}.png`});
  report.push({width,homeBeforeSecondary,insightsRequests:before,detailDayRequests:days,periodChangeRequests:count()-before});await c.close();
 }
 writeFileSync(out+'/browser.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}finally{await browser?.close();await h.close();}
