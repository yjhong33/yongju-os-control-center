// Integrated UI → actual authenticated API → isolated D1. Official-source reads are synthetic; no live external writes.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {runProjectProgramSchedule} from '../lib/projects/program-api.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const origin='http://127.0.0.1:5294',h=await oidcWorkerFixture({origin,port:5294});let browser;
try {
 assert.equal((await h.login()).status,303);
 const call=async(path,body,method='POST')=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)});assert.ok(r.ok,path+' '+r.status);return r.json();};
 const now=Date.now(),today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(now)),close=new Date(Date.parse(today+'T00:00:00Z')+7*86400000).toISOString().slice(0,10),projects=[],programs=[];
 for(let i=0;i<2;i++){
  const {item:p}=await call('/api/life',{type:'project',title:'[합성] 원문 보존 프로젝트 '+i,status:'active'});projects.push(p);
  if(i===0)await call('/api/project-modules/'+p.id,{module:'patent',expectedVersion:null},'PUT'); // existing account contract: one dedicated Patent project
  const {item}=await call('/api/project-programs',{projectId:p.id,title:'[합성] 공식 공고 원문 '+i,targetYear:2027,sourceUrl:'https://www.bizinfo.go.kr/notice/'+i});programs.push(item);
 }
 await call('/api/project-programs/'+programs[1].id,{expectedVersion:1,applicationOpensOn:today,applicationClosesOn:close,datesConfirmed:true},'PATCH');
 const owner=(await h.db().prepare('SELECT user_id AS owner FROM life_projects WHERE id=?').bind(projects[0].id).first()).owner;
 await h.db().prepare("UPDATE project_program_sources SET content_hash='previous-synthetic-content' WHERE user_id=? AND program_id=?").bind(owner,programs[0].id).run();
 await runProjectProgramSchedule({db:h.db(),now,source:'mock',fetchImpl:async()=>new Response('Synthetic official page revision')});
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const context=await browser.newContext({viewport:{width:390,height:844}}),ck=h.session().split(';')[0],i=ck.indexOf('=');await context.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const page=await context.newPage(),requests=[],errors=[],externalRequests=[];page.on('request',r=>{if(new URL(r.url()).origin!==origin)externalRequests.push(new URL(r.url()).origin);if(new URL(r.url()).pathname==='/api/project-programs/alerts')requests.push(new URL(r.url()).searchParams.get('projectId'));});page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/projects?id='+projects[0].id+'&pt=grants');await page.getByText('공식 페이지가 바뀌었어요 · 내용 확인 필요').waitFor();assert.equal(await page.getByText('접수 마감 7일 전').count(),0,'other project alert not shown');assert.equal(await page.getByRole('button',{name:'확인함',exact:true}).count(),1); // UX-18: Korean 지원 사업 tab
 const saved=page.waitForResponse(r=>r.request().method()==='PATCH'&&new URL(r.url()).pathname.startsWith('/api/project-programs/alerts/'));
 await page.getByRole('button',{name:'확인함',exact:true}).click();assert.ok((await saved).ok());
 const row=await h.db().prepare("SELECT state,event_type AS eventType FROM project_program_events WHERE user_id=? AND program_id=?").bind(owner,programs[0].id).first();assert.equal(row.state,'read');assert.equal(row.eventType,'source_changed');
 await page.reload();await page.getByRole('heading',{name:'지원 사업',exact:true}).waitFor();await page.locator('.v2-grants-counts').waitFor();assert.equal(await page.getByRole('button',{name:'확인함',exact:true}).count(),0);
 const other=await (await h.fetch('/api/project-programs/alerts?projectId='+projects[1].id)).json();assert.equal(other.items.length,1);assert.equal(other.items[0].displayLabel,'Application deadline reminder · 7 days');assert.equal(other.items[0].state,'unread','reading the dedicated project never marks another project read');
 assert.ok(requests.includes(projects[0].id));assert.ok(requests.every(x=>projects.some(p=>p.id===x)),'every project panel sends its actual ID');
 const raw=await h.db().prepare('SELECT title FROM project_programs WHERE user_id=? AND id=?').bind(owner,programs[1].id).first();assert.equal(raw.title,'[합성] 공식 공고 원문 1');assert.deepEqual(errors,[]);assert.deepEqual(externalRequests,[],'no third-party image/font/tracking request');
 console.log('PASS: project-scoped alerts (Korean in the 지원 사업 tab since UX-18; server labels stay English), real mark-read/reload persistence, other project isolated, original Korean notice preserved; built Worker + isolated D1, source fetch mocked.');
} finally {await browser?.close();await h.close();}
