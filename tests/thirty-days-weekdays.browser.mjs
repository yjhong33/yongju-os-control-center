// 30 Days weekday UI (2026-11-21). Built Worker, isolated D1 with migration 0035, synthetic owner, real API.
// Edit: each item's weekday button opens 월–일 + 매일/평일/주말; a change saves at once; an item resting today leaves the
// check list (shown as "쉬는 요일") but stays editable; deleting/adding still work.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=5405,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const out='.sites-runtime/thirty-days-weekdays';mkdirSync(out,{recursive:true});
const J={'content-type':'application/json'},m=()=>({clientMutationId:crypto.randomUUID()});
const api=async(path,method='GET',body)=>{const r=await h.fetch('/api/life/'+path,{method,headers:J,...(body?{body:JSON.stringify(body)}:{})});const t=await r.text();assert.ok(r.status<300,`${method} ${path} ${r.status} ${t}`);return JSON.parse(t);};
const kst=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date()),dow=(new Date(`${kst}T00:00:00Z`).getUTCDay()+6)%7,todayBit=1<<dow;
try{
 await h.login();
 const pid=(await api('personal-os/bootstrap','POST',m())).projectId,day=()=>api(`30days/projects/${encodeURIComponent(pid)}/day`);
 const first=(await day()).items[0];
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 for(const [w,theme] of [[390,'light'],[360,'dark']]){
  const c=await browser.newContext({viewport:{width:w,height:844},isMobile:true,hasTouch:true});
  await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);
  const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+'/projects/30days');await p.getByRole('button',{name:'할 일 편집'}).click();
  const btn=p.getByRole('button',{name:new RegExp(`^${first.label}: `)});await btn.waitFor();
  if(w===390){
   assert.match(await btn.innerText(),/매일/);await btn.click();
   const group=p.getByRole('group',{name:`${first.label} 지킬 요일`});await group.waitFor();await p.screenshot({path:`${out}/edit-days-${w}-${theme}.png`});
   // Rest on today's weekday: the item leaves today's check list and shows under 쉬는 요일.
   const names=['월','화','수','목','금','토','일'];
   const save=p.waitForResponse(r=>r.url().includes(`/30days/items/${first.id}`)&&r.request().method()==='PATCH');
   await group.getByRole('button',{name:`${names[dow]}요일`}).click();assert.equal((await save).status(),200);
   await p.waitForFunction(()=>true);await p.waitForTimeout(500);
   const after=await day();assert.equal(after.items.some(x=>x.id===first.id),false,'not counted today');
   assert.equal(after.listItems.find(x=>x.id===first.id).weekdays,127^todayBit);
   assert.equal(await group.getByRole('button',{name:`${names[dow]}요일`}).getAttribute('aria-pressed'),'false');
   assert.ok(await p.locator('.v2-30d-edit-list').getByRole('textbox',{name:`${first.label} 이름`}).isVisible(),'still editable');
   // 매일 again restores it.
   await group.getByRole('button',{name:'매일',exact:true}).click();await p.waitForTimeout(600);
   assert.ok((await day()).items.some(x=>x.id===first.id),'back on today');
   // 평일 / 주말 quick choices set the mask.
   await group.getByRole('button',{name:dow>=5?/^Routine/:/^Weekend/}).click();await p.waitForTimeout(600);
   assert.equal((await day()).listItems.find(x=>x.id===first.id).weekdays,dow>=5?31:96);
   // Sets: the item now sits under 루틴 / 주말; "주말에 추가" adds a new item straight into 주말 (Sat·Sun).
   await p.locator(`.v2-30d-set[data-set="${dow>=5?'routine':'weekend'}"]`).getByRole('textbox',{name:`${first.label} 이름`}).waitFor();
   await p.getByRole('button',{name:'Weekend에 추가'}).click();await p.locator('#thirty-day-new-item').fill('주말 대청소');await p.getByRole('button',{name:'추가',exact:true}).click();
   await p.locator('.v2-30d-set[data-set="weekend"]').getByRole('textbox',{name:'주말 대청소 이름'}).waitFor();
   assert.equal((await day()).listItems.find(x=>x.label==='주말 대청소').weekdays,96);
   await p.screenshot({path:`${out}/sets-${w}-${theme}.png`,fullPage:true});
   await p.getByRole('button',{name:'편집 완료'}).click();
   await p.locator('.v2-30d-resting').getByText(first.label).waitFor();assert.equal(await p.locator('.v2-30d-items').getByText(first.label,{exact:true}).count(),0,'resting item is not on today\'s check list');
   await p.screenshot({path:`${out}/check-resting-${w}-${theme}.png`});
  } else {
   assert.match(await btn.innerText(),/Routine|Weekend/);await p.screenshot({path:`${out}/edit-${w}-${theme}.png`});
  }
  const sw=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.equal(sw,0,`${w}: no sideways scroll`);
  assert.deepEqual(errors,[]);console.log(`PASS ${w} ${theme}: weekday button, toggles save from today, resting item off the check list, 매일/평일/주말`);await c.close();
 }
}finally{await browser?.close();await h.close();}
