// "✓ Saved" never shows over the button's own label (2026-11-22, user report: "Saved" and "Save" overlapped on the Light
// theme's primary button), and date fields stay inside the event form on a phone. Built Worker, synthetic owner, mocked
// Google Calendar status only.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=5409,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const out='.sites-runtime/save-label';mkdirSync(out,{recursive:true});
try{
 await h.login();browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 for(const theme of ['light','dark']){
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);
  const p=await c.newPage();
  await p.route('**/api/calendar/**',r=>{const u=new URL(r.request().url());
   if(u.pathname==='/api/calendar/status')return r.fulfill({json:{ok:true,state:'connected',configured:true,canWrite:false,canCreate:true,canEdit:true,canDelete:true,manualEditEnabled:true,manualCreateEnabled:true,lastSuccessAt:new Date().toISOString()}});
   if(u.pathname==='/api/calendar/events')return r.fulfill({json:{ok:true,connection:{state:'connected'},events:[]}});
   if(u.pathname==='/api/calendar/sync')return r.fulfill({json:{ok:true,state:'connected',changed:0}});
   return r.fallback();});
  await p.goto(origin+'/calendar?view=day');await p.getByRole('button',{name:'Add event',exact:true}).click();
  const form=p.locator('form.v2-weekly-form');await form.getByLabel('Title').waitFor();
  const allDay=form.getByLabel(/All day/);if(await allDay.count()&&!(await allDay.isChecked()))await allDay.check();
  const save=form.locator('button[type="submit"]');
  await save.evaluate(b=>{b.dataset.saveState='saved';b.dataset.saveLabel='✓ Saved';});await p.waitForTimeout(600); // after any colour transition
  const r=await save.evaluate(b=>({color:getComputedStyle(b).color,after:getComputedStyle(b,'::after').content}));
  assert.match(r.color,/rgba\(0, 0, 0, 0\)|transparent/,`${theme}: the button's own label is hidden while ✓ Saved shows (${r.color})`);
  assert.equal(r.after,'"✓ Saved"');
  const fit=await form.evaluate(f=>{const box=f.getBoundingClientRect();return [...f.querySelectorAll('input[type="date"],input[type="time"]')].map(x=>{const b=x.getBoundingClientRect();return b.right<=box.right+0.5&&b.left>=box.left-0.5;});});
  assert.ok(fit.length&&fit.every(Boolean),`${theme}: date/time fields inside the form`);
  await p.screenshot({path:`${out}/editor-${theme}.png`});
  console.log(`PASS ${theme}: label hidden under ✓ Saved; ${fit.length} date fields inside the form`);await c.close();
 }
}finally{await browser?.close();await h.close();}
