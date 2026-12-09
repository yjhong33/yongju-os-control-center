import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
// 다시 시작하는 힘 chapter (owner 2026-12-09 "여백이 많은데 컴팩트한 디자인으로"): the usual pause, its bars and the facts sit in
// one tight block, and the 고비 chart follows without a tall empty band. Measured at 390, 320 Large and 430 English.
const origin='http://127.0.0.1:5624',out=process.env.SHOT_DIR||'.sites-runtime/recovery-chapter-compact';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5624,bindings:{ONBOARDING_GATE:'off'}});let b;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
const shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});assert.ok(r.ok,path);return r.json();};
try{
 await h.login();await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 const made=await api('/api/life/30days/projects','POST',{title:'회복',start:shift(-26),end:shift(3),items:["06:50 기상","기상 직후 물","손톱 물어뜯지 않기","운동","퇴근 후 바로 눕지 않기","일일회고(1시간)","코딩/영상 익숙해지기","릴스/스샷 돌아보기","목표정하기 마인드맵","계획서 수정","책읽기"].map(label=>({label})),clientMutationId:crypto.randomUUID()});
 const pid=made.challenge.id,items=made.items,owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(items[0].id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE project_id=?').bind(shift(-26)+'T00:00:00+09:00',pid).run();
 for(let k=0;k<items.length;k++)for(let n=1;n<=26;n++)if((n*(k%3+3))%7>k%3)await h.db().prepare('INSERT INTO personal_os_day_checks (user_id,item_id,date,checked_at) VALUES (?,?,?,?)').bind(owner.user_id,items[k].id,shift(-n),shift(-n)+'T09:00:00+09:00').run();
 b=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE||undefined});const cookie=h.session().split(';')[0],ci=cookie.indexOf('=');
 for(const [width,large,en] of [[390,false,false],[320,true,false],[430,false,true]]){
  const c=await b.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce',deviceScaleFactor:2});await c.addCookies([{name:cookie.slice(0,ci),value:cookie.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(({large,en})=>{localStorage.setItem('yj-prefs',JSON.stringify({english:en,textSize:large?'large':'default'}));sessionStorage.setItem('culio-hard-later','1');},{large,en});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+`/projects/30days?id=${pid}&tab=insights&insight=recovery`);
  const later=p.getByRole('button',{name:en?'Later':'나중에',exact:true});await p.waitForTimeout(1500);if(await later.count())await later.click();
  const detail=p.locator('.insight-chapter-detail');await detail.locator('.streak-continuation-chart').waitFor();await p.waitForTimeout(400);
  const tag=`${width}${large?'-L':''}${en?'-en':''}`;
  await p.screenshot({path:`${out}/all-${tag}.png`});
  await detail.locator('.insight-habit-chips button').nth(1).click();await p.waitForTimeout(400);
  // One screen (owner 2026-12-09 "한 페이지에 나올 수 있게"): eleven habit chips stay one row, and the restart story down to the
  // 고비 sentence fits without scrolling; the record summary follows it.
  const fit=await detail.evaluate(d=>{const chips=d.querySelector('.insight-habit-chips').getBoundingClientRect(),note=[...d.querySelectorAll('.v2-30d-trend-note')].find(n=>n.closest('.v2-deep-panel'))?.getBoundingClientRect(),summary=d.querySelector('.insight-summary-chapter')?.getBoundingClientRect(),rec=d.querySelector('.insight-recovery-chapter').getBoundingClientRect();return {chipRow:chips.height,noteBottom:note?.bottom,view:innerHeight,summaryAfter:!summary||summary.top>rec.bottom};});
  assert.ok(fit.chipRow<52,`chips stay one row (${fit.chipRow})`);assert.ok(fit.summaryAfter,'record summary follows the restart story');
  if(!large)assert.ok(fit.noteBottom<=fit.view,`restart story fits one screen ${JSON.stringify(fit)}`);
  console.log(tag,JSON.stringify(fit));
  const m=await detail.evaluate(d=>{const r=s=>d.querySelector(s)?.getBoundingClientRect();const top=r('.insight-recovery-chapter'),chart=r('.streak-continuation-chart'),note=[...d.querySelectorAll('.v2-30d-trend-note')].at(-1)?.getBoundingClientRect();return {span:note.bottom-top.top,chartH:chart.height};});
  console.log(tag,JSON.stringify(m));
  await p.screenshot({path:`${out}/habit-${tag}.png`});
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(errors,[]);await c.close();
 }
 console.log('PASS recovery chapter compact');
}finally{await b?.close();await h.close();}
