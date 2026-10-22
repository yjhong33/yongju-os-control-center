import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=5343,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
try {
 await h.login();
 const create=await h.fetch('/api/life',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'project',title:'Lam Onboarding',status:'active'})});
 assert.equal(create.status,201);const {item}=await create.json();
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 for(const width of [360,390,430]) {
 const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 await context.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const page=await context.newPage();
 await page.goto(origin+'/');await page.locator('nav.v2-tabs').waitFor();
 // Inject the missing condition from UX-12: visible viewport shorter than layout viewport.
 await page.evaluate(()=>{
  window.__originalVV={height:visualViewport.height,offsetTop:visualViewport.offsetTop};
  Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>window.__visibleHeight??innerHeight});
  Object.defineProperty(visualViewport,'offsetTop',{configurable:true,get:()=>window.__visibleTop??0});
  window.__visibleHeight=innerHeight-64;visualViewport.dispatchEvent(new Event('resize'));
 });
 const within=()=>page.waitForFunction(()=>{const r=document.querySelector('nav.v2-tabs').getBoundingClientRect();return r.bottom<=visualViewport.offsetTop+visualViewport.height-7&&r.top>=visualViewport.offsetTop;});
 await within();
 for(const position of [0,0.5,1]){await page.evaluate(f=>window.scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*f),position);await within();}
 await page.evaluate(()=>{window.__visibleHeight=innerHeight-40;window.__visibleTop=12;visualViewport.dispatchEvent(new Event('scroll'));});await within();
 await page.evaluate(()=>{window.__visibleHeight=innerHeight;window.__visibleTop=0;visualViewport.dispatchEvent(new Event('resize'));});
 await page.waitForFunction(()=>Math.abs(innerHeight-document.querySelector('nav.v2-tabs').getBoundingClientRect().bottom-8)<1);
 await page.goto(origin+'/projects');await page.getByText('LAM Onboarding',{exact:true}).first().waitFor();
 await page.goto(origin+'/projects?id='+item.id);await page.getByRole('heading',{name:'LAM Onboarding',exact:true}).waitFor();
 mkdirSync('.sites-runtime/ux13',{recursive:true});await page.screenshot({path:`.sites-runtime/ux13/project-${width}.png`});
 await context.close();console.log(`PASS ${width}: shortened viewport, scroll, offset, restore, legacy title list/detail`);
 }
 const data=await (await h.fetch('/api/life?view=life')).json();assert.equal(data.life.projects.find(p=>p.id===item.id).title,'Lam Onboarding');
 console.log('PASS original stored project title unchanged');
} finally {await browser?.close();await h.close();}
