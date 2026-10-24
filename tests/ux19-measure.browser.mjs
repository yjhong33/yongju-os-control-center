// UX-19 measurement probe (before/after evidence, not a pass/fail suite): Next Actions card title → next-action spacing,
// card heights and Needs Attention rows at 360/390/430/1440. Built Worker + isolated D1 + synthetic owner + installed Chrome.
// Usage: node tests/ux19-measure.browser.mjs <label>   → docs/evidence/ux-19/<label>/
import '../scripts/sites-env.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seedUx19} from './ux19-seed.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const label=process.argv[2]??'probe',port=Number(process.env.YONGJU_UI_TEST_PORT??5391),origin=`http://127.0.0.1:${port}`,out=`docs/evidence/ux-19/${label}`;mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port});let browser;
try{
 await h.login();await seedUx19(h);
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],ci=ck.indexOf('='),report={};
 for(const w of [360,390,430,1440]){
  const c=await browser.newContext({viewport:{width:w,height:w<1024?900:1000},isMobile:w<1024,hasTouch:w<1024,deviceScaleFactor:2});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  const p=await c.newPage();await p.goto(origin+'/',{waitUntil:'networkidle'});await p.locator('#pj-h').waitFor();await p.waitForTimeout(300);
  report[w]=await p.evaluate(()=>[...document.querySelectorAll('.v2-pj-stack > .v2-pj-card')].map(card=>{
   const r=e=>e?.getBoundingClientRect(),name=r(card.querySelector('.v2-pj-name-text')),top=r(card.querySelector('.v2-pj-top'));
   const action=card.querySelector('.v2-pj-task .v2-pj-action, .v2-pj-step .v2-pj-action, .v2-pj-set'),a=r(action);
   const textTop=action?.matches('.v2-pj-set')?a.top+(a.height-14*1.25)/2:a?.top;
   const cs=getComputedStyle(card);
   return {name:card.querySelector('.v2-pj-name-text').textContent,x:Math.round(r(card).left),h:Math.round(r(card).height),topH:Math.round(top.height),
    titleToAction:a?Math.round(textTop-name.bottom):null,actionToBottom:a?Math.round(r(card).bottom-a.bottom):null,padding:cs.padding,minH:cs.minHeight};}));
  await p.locator('.v2-pj-stack').screenshot({path:`${out}/next-actions-${w}.png`});
  await p.locator('.v2-role-attention').screenshot({path:`${out}/needs-attention-${w}.png`});
  await c.close();
 }
 writeFileSync(`${out}/measure.json`,JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1));
}finally{await browser?.close();await h.close();}
