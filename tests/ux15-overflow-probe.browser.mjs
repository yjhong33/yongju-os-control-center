// UX-15 overflow probe: finds elements that stick out of the screen on narrow widths, with a wide fallback font and a
// "large text" approximation (page zoom 1.3 at 390 → 300 CSS px). Reports, does not assert. Usage: node … <label>
import '../scripts/sites-env.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seedUx15} from './ux15-seed.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const label=process.argv[2]??'run',out='.sites-runtime/ux15';mkdirSync(out,{recursive:true});
const port=5362,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;const report=[];
try{
 await h.login();const s=await seedUx15(h);
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const screens=['/',`/projects?id=${s.pat.id}&pt=todo`,`/projects?id=${s.many.id}`,'/projects','/calendar','/settings'];
 for(const [width,font] of [[300,'wide'],[320,'wide'],[360,'wide'],[390,'system'],[300,'system']]){
  const context=await browser.newContext({viewport:{width,height:780},isMobile:true,hasTouch:true});
  await context.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  if(font==='wide')await context.addInitScript(()=>{document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent='*{font-family:"Verdana","Apple SD Gothic Neo","Noto Sans KR",sans-serif !important;letter-spacing:.02em}';document.head.append(st);});});
  const page=await context.newPage();
  for(const path of screens){
   await page.goto(origin+path);await page.locator('.v2-tabs').waitFor();await page.waitForTimeout(700);
   const r=await page.evaluate(()=>{const d=document.documentElement;const items=[];
    for(const e of document.querySelectorAll('body *')){const b=e.getBoundingClientRect();if(b.width===0||b.right<=innerWidth+0.5&&b.left>=-0.5)continue;
     let clipped=false;for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){const o=getComputedStyle(a);if(/(auto|scroll|hidden|clip)/.test(o.overflowX)){clipped=true;break;}}
     if(clipped||getComputedStyle(e).position==='fixed')continue;items.push(`${e.tagName.toLowerCase()}.${[...e.classList].slice(0,2).join('.')} [${Math.round(b.left)},${Math.round(b.right)}] “${(e.textContent||'').trim().slice(0,30)}”`);}
    return {scrollWidth:d.scrollWidth,clientWidth:d.clientWidth,items:items.slice(0,8)};});
   report.push({width,font,path,...r});if(r.scrollWidth>r.clientWidth||r.items.length)console.log(width,font,path,JSON.stringify(r));
  }
  await context.close();
 }
 writeFileSync(`${out}/overflow-${label}.json`,JSON.stringify(report,null,1));console.log('checked',report.length,'screens; overflowing:',report.filter(r=>r.scrollWidth>r.clientWidth).length);
}finally{await browser?.close();await h.close();}
