// 일정과 습관 (N3, 2026-11-26). Built Worker, isolated D1 with a 21-day record; the calendar read is answered by a route
// stub in this test (a real Google connection needs OAuth). Busy days (4+ timed events) were missed, usual days (1–3) kept:
// Insights shows both rates and the gap; days with no events are not counted; without a connected calendar the panel
// stays away.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const out=process.env.OUT??'.sites-runtime/thirty-days-calendar';mkdirSync(out,{recursive:true});const port=5513,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let b;
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});return r.json().catch(()=>null);};
const kst=(d=0)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(Date.now()+d*86400000));
try{await h.login();
 const cid=(await api('/api/life/30days/projects','POST',{clientMutationId:crypto.randomUUID(),title:'꾸준한 공부',start:kst(-20),end:kst(9),items:[{label:'영어'},{label:'운동'}]})).challenge.id,db=h.db();
 await db.prepare("UPDATE personal_os_day_items SET created_at=? WHERE project_id=?").bind(new Date(Date.now()-22*86400000).toISOString(),cid).run();
 await db.prepare("UPDATE personal_os_day_item_schedules SET effective_from=? WHERE item_id IN (SELECT id FROM personal_os_day_items WHERE project_id=?)").bind(kst(-22),cid).run().catch(()=>{});
 const items=(await db.prepare("SELECT id,user_id FROM personal_os_day_items WHERE project_id=?").bind(cid).all()).results;
 const busy=[-19,-16,-12,-8,-4],usual=[-18,-17,-15,-14,-11,-10,-6,-3];
 for(const d of usual)for(const it of items)await db.prepare("INSERT INTO personal_os_day_checks(user_id,item_id,date,checked_at) VALUES(?,?,?,?)").bind(it.user_id,it.id,kst(d),`${kst(d)}T08:00:00+09:00`).run();
 const events=[...busy.flatMap(d=>[9,11,14,16].map(hh=>({allDay:false,start:`${kst(d)}T${String(hh).padStart(2,'0')}:00:00+09:00`,title:'회의'}))),...usual.flatMap(d=>[10,15].map(hh=>({allDay:false,start:`${kst(d)}T${hh}:00:00+09:00`,title:'일정'}))),{allDay:true,start:kst(-2),title:'종일'}];
 b=await chromium.launch(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{});const ck=h.session().split(';')[0],i=ck.indexOf('=');
 for(const state of ['connected','disconnected']){
  const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  const p=await c.newPage();
  await p.route('**/api/calendar/events?*',r=>r.fulfill({json:{ok:true,connection:{state},events:state==='connected'?events:[]}}));
  await p.goto(`${origin}/projects/30days?id=${encodeURIComponent(cid)}&tab=insights`);
  await p.getByRole('tab',{name:/인사이트/}).waitFor();await p.getByRole('tab',{name:/인사이트/}).tap();
  const panel=p.locator('section[aria-labelledby="ins-calendar"]');
  if(state==='connected'){
   await panel.waitFor({timeout:20000});const text=await panel.innerText();
   assert.match(text,/바쁜 날[\s\S]*5일[\s\S]*0%/);assert.match(text,/보통 날[\s\S]*8일[\s\S]*100%/);assert.match(text,/100%p 낮아요/);
   await panel.scrollIntoViewIfNeeded();await p.waitForTimeout(500);await panel.screenshot({path:`${out}/calendar-density.png`});
  } else { await p.waitForTimeout(4000);assert.equal(await panel.count(),0,'no panel without a connected calendar'); }
  await c.close();
 }
 console.log('PASS 일정과 습관: busy (4+) vs usual (1–3) days, empty days left out, hidden without a connected calendar');
}finally{await b?.close();await h.close?.();}process.exit(0);
