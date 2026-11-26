// Compose forms (2026-11-26, user: "today's notes need no date tab; forms feel stiff — softer, simpler, app-wide").
// Built Worker, isolated D1, synthetic owner, 390px touch, Light and Dark: a project note is written in a compose card with
// no date field (saved with today's date); form fields are soft filled wells (not transparent, no hard outline at rest).
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const out=process.env.OUT??'.sites-runtime/compose-forms';mkdirSync(out,{recursive:true});const port=5516,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let b;
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});return r.json().catch(()=>null);};
const kst=(d=0)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(Date.now()+d*86400000));
try{await h.login();const pid=(await api('/api/life','POST',{type:'project',title:'특허 사업화'})).item.id;
 b=await chromium.launch(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{});const ck=h.session().split(';')[0],i=ck.indexOf('=');
 for(const theme of ['light','dark']){
  const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t)}catch{}},theme);
  const p=await c.newPage();await p.goto(`${origin}/projects?id=${pid}`);
  await p.getByRole('tab',{name:'메모'}).tap();await p.getByRole('button',{name:'쓰기'}).tap();
  const card=p.locator('form.v2-compose');await card.waitFor();
  assert.equal(await card.locator('input[type="date"]').count(),0,'no date field in a note');
  assert.equal(await card.locator('label').count(),0,'no field labels in a compose card');
  await card.getByRole('textbox',{name:'제목'}).fill(`통화 메모 ${theme}`);await card.getByRole('textbox',{name:'내용'}).fill('청구항 범위를 좁히기로.');
  await card.screenshot({path:`${out}/${theme}-note.png`});
  await card.getByRole('button',{name:'저장',exact:true}).tap();await card.waitFor({state:'detached',timeout:15000});
  const note=p.locator('.v2-note-row',{hasText:`통화 메모 ${theme}`});await note.waitFor({timeout:15000});
  assert.match(await note.innerText(),new RegExp(kst(0)),'saved with today\'s date');
  // A regular form field is a soft filled well at rest.
  await p.getByRole('button',{name:'프로젝트 메뉴'}).tap();await p.getByRole('menuitem',{name:/이름·모양 편집/}).tap();
  const f=await p.locator('.v2-project-form input.v2-control').first().evaluate(e=>{const cs=getComputedStyle(e);return {bg:cs.backgroundColor,border:cs.borderTopColor,radius:cs.borderTopLeftRadius};});
  assert.notEqual(f.bg,'rgba(0, 0, 0, 0)','field has a fill');assert.equal(f.border,'rgba(0, 0, 0, 0)','no outline at rest');assert.equal(f.radius,'14px');
  await p.locator('.v2-project-form').screenshot({path:`${out}/${theme}-edit.png`});
  await c.close();
 }
 console.log('PASS compose note without a date (saved today), soft filled fields, Light/Dark');
}finally{await b?.close();await h.close?.();}process.exit(0);
