// 30일 리포트 + 다음 30일, and the challenge colour (2026-11-26, user: "리포트 시작해", "챌린지 편집에서 색상 변경, 바깥 카드
// 색 동기화"). Built Worker, isolated D1, synthetic owner, 390px touch. A challenge on its last day with recorded checks:
// the insight tab reports actual rates; deliberate saved candidates build the next round,
// which opens; the colour chosen in 챌린지 설정 shows on the challenge's Projects card.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const out=process.env.OUT??'.sites-runtime/thirty-days-report';mkdirSync(out,{recursive:true});const port=5512,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port,bindings:{ONBOARDING_GATE:'off'}});let b;
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});return r.json().catch(()=>null);};
const kst=(d=0)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(Date.now()+d*86400000));
try{await h.login();
 const ch=await api('/api/life/30days/projects','POST',{clientMutationId:crypto.randomUUID(),title:'아침 루틴',start:kst(-29),end:kst(0),items:[{label:'기상 6:35'},{label:'물 마시기'},{label:'손톱 안 물기'}]});
 const cid=ch.challenge.id,db=h.db();
 // Test setup: the items existed from day 1, and the record has checks (기상 every day, 물 every other day, 손톱 never).
 await db.prepare("UPDATE personal_os_day_items SET created_at=? WHERE project_id=?").bind(new Date(Date.now()-31*86400000).toISOString(),cid).run();
 await db.prepare("UPDATE personal_os_day_item_schedules SET effective_from=? WHERE item_id IN (SELECT id FROM personal_os_day_items WHERE project_id=?)").bind(kst(-31),cid).run().catch(()=>{});
 const items=(await db.prepare("SELECT id,label,user_id FROM personal_os_day_items WHERE project_id=?").bind(cid).all()).results;
 const by=l=>items.find(i=>i.label===l);
 for(let d=-29;d<0;d++){const date=kst(d);
  await db.prepare("INSERT INTO personal_os_day_checks(user_id,item_id,date,checked_at) VALUES(?,?,?,?)").bind(by('기상 6:35').user_id,by('기상 6:35').id,date,`${date}T06:40:00+09:00`).run();
  if(d%2===0)await db.prepare("INSERT INTO personal_os_day_checks(user_id,item_id,date,checked_at) VALUES(?,?,?,?)").bind(by('물 마시기').user_id,by('물 마시기').id,date,`${date}T07:00:00+09:00`).run();}
 b=await chromium.launch(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{});const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const p=await c.newPage();
 await p.goto(`${origin}/projects/30days?id=${encodeURIComponent(cid)}&tab=log`);
 const rep=p.locator('section.v2-30d-report');await rep.waitFor({timeout:20000});await rep.locator('.v2-30d-rates > summary').click();
 const rates=await rep.locator('.v2-30d-rate').evaluateAll(ls=>ls.map(l=>[l.querySelector('.v2-30d-rate-label').firstChild.textContent,l.querySelector('.v2-30d-rate-num b').textContent]));
 const rate=l=>rates.find(r=>r[0]===l)?.[1];
 assert.equal(rate('기상 6:35'),'100%');assert.equal(rate('손톱 안 물기'),'0%');assert.ok(/^\d+%$/.test(rate('물 마시기')),JSON.stringify(rates));
 await rep.screenshot({path:`${out}/report.png`});
 // Gather candidates deliberately, then review and start a new independent round.
 await rep.getByRole('button',{name:/다음 라운드 보관함/}).click();const plan=p.locator('.next-round-plan');await plan.waitFor();await plan.locator('.round-more summary').click();await plan.getByRole('button',{name:'기상 6:35 담기',exact:true}).click();await plan.getByRole('button',{name:'손톱 안 물기 담기',exact:true}).click();await plan.locator('.round-candidates input').last().fill('손톱 대신 스트레스볼');await plan.getByRole('button',{name:'시작 전 검토',exact:true}).click();await plan.screenshot({path:`${out}/next-cycle.png`});await plan.getByRole('button',{name:'이 라운드 시작',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('id')!==cid&&/30days/.test(u.pathname),{timeout:15000});
 const nid=decodeURIComponent(new URL(p.url()).searchParams.get('id'));assert.notEqual(nid,cid,'a new challenge opened');
 const next=(await api('/api/life/30days/projects')).challenges.find(x=>x.id===nid);assert.equal(next.title,'아침 루틴 2기');
 const nextDay=await api(`/api/life/30days/projects/${encodeURIComponent(nid)}/day?date=${next.start}`);
 assert.deepEqual(nextDay.listItems.map(x=>x.label).sort(),['기상 6:35','손톱 대신 스트레스볼'].sort(),'kept and edited items, dropped one');
 // Colour: 챌린지 설정 › 노을 → the Projects card follows.
 await p.goto(`${origin}/projects/30days?id=${encodeURIComponent(cid)}`);await p.getByRole('button',{name:'챌린지 설정 (이름·기간)'}).tap();
 const lengths=await p.locator('#thirty-period .v2-30d-quick button').allTextContents();assert.deepEqual(lengths.slice(0,3),['30일','60일','90일'],'60 days, not 66');
 // Pick a colour other than the current one (a challenge's default colour comes from its id).
 const current=await p.locator('#thirty-period .v2-30d-colors input:checked').getAttribute('value');
 const pick=[await p.locator('#thirty-period .v2-30d-colors input:not(:checked)').first().getAttribute('value')];
 await p.locator(`#thirty-period .v2-30d-colors label:has(input[value="${pick[0]}"])`).tap();
 const curIcon=await p.locator('#thirty-period .v2-30d-icons input:checked').getAttribute('value');const icon=curIcon==='heart'?['book','책']:['heart','건강'];
 await p.locator(`#thirty-period .v2-30d-icons label:has(input[value="${icon[0]}"])`).tap();await p.locator('#thirty-period').screenshot({path:`${out}/settings-colour.png`});
 await p.locator('#thirty-period').getByRole('button',{name:'저장',exact:true}).tap();await p.waitForTimeout(1500);
 await p.goto(origin+'/projects');const card=p.locator('.v2-30d-pj',{hasText:'아침 루틴'}).first();await card.waitFor({timeout:15000});
 assert.equal(await card.getAttribute('data-pc'),pick[0],'card colour follows the challenge setting');
 const display=await api('/api/display-settings');assert.equal((display.item??display).projectAppearance[cid].iconPreset,icon[0],'icon saved for the challenge');
 console.log('PASS 30일 리포트 (rates), next cycle (keep/edit/drop → new challenge), challenge colour synced to its card');
}finally{await b?.close();await h.close?.();}process.exit(0);
