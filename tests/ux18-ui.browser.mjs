// UX-18 UI on the built private Worker + isolated D1 with synthetic data only. Real APIs: projects, description PATCH,
// steps, journal archive/restore, library lessons, legacy grant list (404 for the unified route on this branch).
// Routes owned by the parallel Codex branch (/api/display-settings, /api/project-programs/unified) and the Gmail label/
// mail-action reads (Gmail isn't configured on this Worker) are answered by contract-shaped stand-ins inside this test
// only (docs/contracts/ux-18-home-projects.md, ux-18-grants.md, ux-18-gmail-learning.md). No real account, no model API.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const port=Number(process.env.YONGJU_UI_TEST_PORT??5318),origin=`http://127.0.0.1:${port}`,out=new URL('../docs/evidence/ux-18-ui/',import.meta.url).pathname;mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port});let browser;
const post=async(path,body,method='POST')=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)});const v=await r.json();assert.ok(r.status<300,path+' '+r.status+' '+JSON.stringify(v));return v;};
const SECTIONS=['today','next-actions','needs-attention'],ICONS=['folder','briefcase','book','flask','target'],COLORS=['blue','green','amber','violet','rose'];
try{
 assert.equal((await h.login()).status,303);
 const A=(await post('/api/life',{type:'project',title:'[합성] 특허 사업화',status:'active'})).item;
 const B=(await post('/api/life',{type:'project',title:'[합성] 두번째 프로젝트',status:'active'})).item;
 const L=(await post('/api/life',{type:'project',title:'[합성] Lam 온보딩',status:'active'})).item;
 const C=(await post('/api/life',{type:'project',title:'[합성] 보류 프로젝트',status:'paused'})).item;
 for(const [p,m] of [[A,'patent'],[L,'lam']])assert.equal((await h.fetch('/api/project-modules/'+p.id,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({module:m,expectedVersion:null})})).status,201);
 await post('/api/projects/'+A.id+'/steps',{clientId:'ux18-a1',title:'A 프로젝트 할 일',makeNext:true});
 await post('/api/projects/'+B.id+'/steps',{clientId:'ux18-b1',title:'B 프로젝트 할 일',makeNext:true});
 const mailStep=(await post('/api/projects/'+A.id+'/steps',{clientId:'ux18-mail',title:'서류 제출 마감',dueOn:'2026-11-05'})).item;
 const owner=(await h.db().prepare('SELECT user_id FROM life_projects WHERE id=?').bind(A.id).first()).user_id;
 for(const [id,t] of [['memo-1','[합성] 지울 메모'],['memo-2','[합성] 남길 메모']])await h.db().prepare("INSERT INTO life_journal_entries(id,user_id,occurred_at,title,body,project_id,source_type,created_at) VALUES(?,?,'2026-10-22',?,'메모 본문',?,'user_entry','2026-10-22T00:00:00Z')").bind(id,owner,t,A.id).run();
 for(const d of [1,2,4])await post('/api/library',{kind:'learning_sheet',title:`[용주 Lam 스터디] 2026-10-0${d} | Day ${d} | Synthetic lesson ${d}`,body:'## 수업\n합성',receivedOn:`2026-10-0${d}`,projectId:L.id});
 const visible=async()=>(await h.db().prepare('SELECT id FROM life_projects WHERE user_id=? AND archived_at IS NULL ORDER BY created_at,id').bind(owner).all()).results.map(r=>r.id);

 // Contract stand-in for /api/display-settings: version CAS, exact permutations, reset, schema_required scenario.
 const ds={version:0,payload:null,scenario:'schema',puts:[]};
 const dsItem=async()=>{const v=await visible(),p=ds.payload;const order=[...(p?.projectOrder??[]).filter(x=>v.includes(x)),...v.filter(x=>!(p?.projectOrder??[]).includes(x))];
  const hash=id=>{let x=0;for(const c of id)x=(Math.imul(x,31)+c.charCodeAt(0))>>>0;return x;};
  return {version:ds.version,sectionOrder:p?.sectionOrder??SECTIONS,projectOrder:order,projectAppearance:Object.fromEntries(v.map(id=>[id,{iconPreset:'folder',colorPreset:COLORS[hash(id)%5],...(p?.projectAppearance?.[id]??{})}]))};};
 const dsHandler=async route=>{const req=route.request(),json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if(ds.scenario==='schema')return json({ok:false,code:'schema_required'},503);
  if(req.method()==='GET')return json({ok:true,item:await dsItem(),defaultSectionOrder:SECTIONS,iconPresets:ICONS,colorPresets:COLORS});
  const b=JSON.parse(req.postData());ds.puts.push(b);if(b.expectedVersion!==ds.version)return json({ok:false,code:'version_conflict'},409);
  const v=await visible();
  if(b.reset===true){ds.payload={sectionOrder:SECTIONS,projectOrder:v,projectAppearance:ds.payload?.projectAppearance??{}};}
  else{const perm=(x,all)=>Array.isArray(x)&&x.length===all.length&&new Set(x).size===x.length&&x.every(i=>all.includes(i));
   if(!perm(b.sectionOrder,SECTIONS)||!perm(b.projectOrder,v))return json({ok:false,code:'invalid_contract'},400);
   for(const [id,a] of Object.entries(b.projectAppearance)){if(!v.includes(id)||!ICONS.includes(a.iconPreset)&&a.iconPreset!==null||!COLORS.includes(a.colorPreset)&&a.colorPreset!==null)return json({ok:false,code:'invalid_contract'},400);}
   ds.payload={sectionOrder:b.sectionOrder,projectOrder:b.projectOrder,projectAppearance:b.projectAppearance};}
  ds.version++;return json({ok:true,item:await dsItem(),defaultSectionOrder:SECTIONS,iconPresets:ICONS,colorPresets:COLORS});};

 // Gmail stand-ins (Gmail isn't configured on this Worker): one user label bound by ID, binding CAS, unlink keeps records.
 const gm={bindings:[{labelId:'Label_42',labelName:'특허/사무소',projectId:A.id,category:'patent',active:true,version:3,historyState:'more_available'}],calls:[]};
 const gmailHandler=async route=>{const u=new URL(route.request().url()),m=route.request().method(),json=(b,s=200)=>route.fulfill({status:s,contentType:'application/json',body:JSON.stringify(b)});
  if(u.pathname==='/api/gmail/status')return json({state:'connected',configured:true,scope:'gmail.readonly',failure:null,lastReadAt:Date.now(),lastSuccessAt:Date.now()-60000,syncFailure:null,syncInProgress:false,source:'gmail'});
  if(u.pathname==='/api/gmail/labels')return json({state:'connected',labels:[{id:'Label_42',name:'특허/사무소',messagesTotal:12},{id:'Label_77',name:'지원사업',messagesTotal:3}],source:'gmail'});
  if(u.pathname==='/api/gmail/bindings')return json({state:'connected',bindings:gm.bindings});
  if(u.pathname==='/api/gmail/project-messages')return json({ok:true,items:[],nextBefore:null});
  const id=decodeURIComponent(u.pathname.split('/').pop()),b=JSON.parse(route.request().postData()??'{}');gm.calls.push([m,id,b]);
  if(m==='PUT'){const cur=gm.bindings.find(x=>x.labelId===id);if((cur?.version??null)!==b.expectedVersion)return json({ok:false,code:'version_conflict'},409);if(cur)Object.assign(cur,{projectId:b.projectId,category:b.category,active:true,version:cur.version+1});else gm.bindings.push({labelId:id,labelName:id==='Label_77'?'지원사업':'?',projectId:b.projectId,category:b.category,active:true,version:1,historyState:'unstarted'});return json({ok:true});}
  if(m==='DELETE'){const cur=gm.bindings.find(x=>x.labelId===id);if(!cur||cur.version!==b.expectedVersion)return json({ok:false,code:'version_conflict'},409);cur.active=false;cur.version++;return json({ok:true,removed:true,recordsPreserved:true});}
  return route.fallback();};
 // project_mail_actions stand-in: one rule-added task (linked to a real step) and one unclear candidate.
 const actions=[{id:'act-auto',messageId:'m1',actionKey:'rule_1',title:'서류 제출 마감',evidenceExcerpt:'서류 제출 마감: 2026-11-05',dueOn:'2026-11-05',dueState:'confirmed',dueEvidence:'서류 제출 마감: 2026-11-05',state:'open',projectStepId:mailStep.id,createdBy:'agent_assisted',version:1,subject:'[합성] 제출 안내',originalUrl:'https://mail.google.com/mail/u/0/#all/m1'},
  {id:'act-unclear',messageId:'m2',actionKey:'rule_2',title:'미팅 일정 회의',evidenceExcerpt:'미팅 일정 2026-11-12 14:00 회의',dueOn:null,dueState:'uncertain',dueEvidence:'미팅 일정 2026-11-12 14:00 회의',state:'candidate',projectStepId:null,createdBy:'agent_assisted',version:1,subject:'[합성] 회의 안내',originalUrl:'https://mail.google.com/mail/u/0/#all/m2'}];
 const actionPatches=[];
 const actionsHandler=async route=>{const r=route.request(),json=(b,s=200)=>route.fulfill({status:s,contentType:'application/json',body:JSON.stringify(b)});
  if(r.method()==='GET')return json({ok:true,items:actions});const id=decodeURIComponent(new URL(r.url()).pathname.split('/').pop()),b=JSON.parse(r.postData()),a=actions.find(x=>x.id===id);actionPatches.push([id,b]);
  if(a.version!==b.expectedVersion)return json({ok:false,code:'version_conflict'},409);Object.assign(a,{state:b.state??a.state,...(b.dueState?{dueState:b.dueState,dueOn:b.dueOn??a.dueOn}:{}),version:a.version+1});return json({ok:true,item:{id,version:a.version,state:a.state}});};
 // Unified grants stand-in: one tracked notice joined from manual + Notion by notice ID/year, one past reference.
 const unified={ok:true,tracking:{state:'expired',displayLabel:'자료 유효기간 경과 · 재확인 필요',lastSuccessAt:Date.parse('2026-10-20T01:00:00Z')},items:[
  {id:'man-1',title:'2027 예비창업패키지 예비창업자 모집 공고',targetYear:2027,sourceUrl:'https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?pbancSn=170001',applicationOpensOn:'2027-03-02',applicationClosesOn:'2027-03-20',datesConfirmed:0,status:'unverified',manualRecordId:'man-1',category:'tracking',displayStatus:'확인 필요',sourceLabel:'직접 등록 · Notion 자동 추적',eligibilityChecklist:['예비창업자 여부'],requiredMaterials:['사업계획서'],
   sources:[{kind:'manual',id:'man-1',url:'https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?pbancSn=170001',lastSuccessAt:null,state:'pending',record:{id:'man-1',version:7,sourceState:'pending'}},{kind:'notion',id:'n-1',url:'https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000200001',lastSuccessAt:Date.parse('2026-10-20T01:00:00Z'),state:'expired',record:{id:'n-1',notionUrl:'https://www.notion.so/synthetic'}}]},
  {id:'snapshot_yechang-2026',title:'예비창업패키지 (중소벤처기업부)',targetYear:2026,sourceUrl:'https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000119019',applicationOpensOn:null,applicationClosesOn:null,datesConfirmed:0,status:'reference',statusLabel:'2026년 공고 · 접수 마감 (참고)',manualRecordId:null,category:'reference',displayStatus:'참고 자료',sourceLabel:'과거 참고 자료',links:[{title:'기업마당 공고 (2026 수정 공고)',url:'https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000119019'},{title:'기업마당 공고 (2026 2차 수정 공고)',url:'https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000119859'}],
   sources:[{kind:'snapshot',id:'snapshot_yechang-2026',url:'https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000119019',lastSuccessAt:null,state:'reference',record:{}}]}]};
 const grantPatches=[];

 const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const ck=h.session().split(';')[0],eq=ck.indexOf('=');
 const open=async(viewport,mobile)=>{const c=await browser.newContext({viewport,...(mobile?{isMobile:true,hasTouch:true}:{})});await c.addCookies([{name:ck.slice(0,eq),value:ck.slice(eq+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.route('**/api/display-settings',dsHandler);await c.route(/\/api\/gmail\/(status|labels|bindings|project-messages)/,gmailHandler);await c.route(/\/api\/project-mail-actions/,actionsHandler);
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));return {c,p,errors};};
 const noOverflow=async(p,label)=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,label+' horizontal overflow');
 const cardOrder=p=>p.locator('[data-project-row]').evaluateAll(es=>es.map(e=>e.getAttribute('data-project-row')));

 // ---------- 1440 desktop ----------
 const D=await open({width:1440,height:1000});let p=D.p;
 await p.goto(origin+'/');await p.getByRole('heading',{name:'Next Actions',exact:true}).waitFor();
 assert.equal(await p.getByText('Save a material',{exact:true}).count(),0,'home save-material entry removed');assert.equal(await p.locator('.v2-pj-pin').count(),0);
 await p.getByRole('button',{name:'Project actions'}).first().click();await p.getByRole('menuitem',{name:'Push to tomorrow'}).waitFor();assert.equal(await p.getByRole('menuitemcheckbox').count(),0,'no Pin item');await p.keyboard.press('Escape');
 // Table not applied: a clear reason, nothing saved in the browser instead.
 await p.getByText('홈 화면 편집',{exact:true}).click();const waiting=p.locator('[data-code="schema_required"]');await waiting.waitFor();assert.match(await waiting.innerText(),/being prepared/);
 assert.equal(await p.getByRole('button',{name:'Save order'}).count(),0);assert.equal(await p.evaluate(()=>Object.keys(localStorage).filter(k=>/display|order|layout/i.test(k)).length),0);
 await p.screenshot({path:out+'home-schema-required-1440.png',fullPage:true});
 ds.scenario='ok';await p.reload();await p.getByText('홈 화면 편집',{exact:true}).click();
 const edit=p.locator('.v2-home-edit');await edit.getByRole('heading',{name:'Project order'}).waitFor();
 const before=await cardOrder(p);assert.deepEqual(before.slice(0,3),[A.id,B.id,L.id],'default = created order');
 await edit.getByRole('button',{name:'Move [합성] 두번째 프로젝트 up'}).click();
 await p.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Move [합성] 두번째 프로젝트 down',null,{timeout:2000}); // focus follows the moved row (its up arrow is now disabled)
 assert.deepEqual(await cardOrder(p),before,'Home unchanged until saved');
 await edit.getByRole('button',{name:'Save order'}).click();await edit.getByText('Saved. Home now uses this order.').waitFor();
 assert.deepEqual((await cardOrder(p)).slice(0,2),[B.id,A.id]);assert.deepEqual(ds.puts.at(-1).projectOrder.slice(0,2),[B.id,A.id]);assert.equal(ds.puts.at(-1).expectedVersion,0);assert.ok(ds.puts.at(-1).projectAppearance[A.id],'full replacement keeps appearance');
 await edit.getByRole('button',{name:'Undo'}).click();await edit.getByText('Undone. The previous layout is back.').waitFor();assert.deepEqual((await cardOrder(p)).slice(0,2),[A.id,B.id]);assert.equal(ds.puts.at(-1).expectedVersion,1,'undo uses the latest version');
 // Another device saved first: 409 keeps Home as saved, explains, reload discards the draft.
 await edit.getByRole('button',{name:'Move Needs Attention up'}).click();ds.version+=5;
 await edit.getByRole('button',{name:'Save order'}).click();const conflict=edit.getByRole('alert');await conflict.getByText(/changed elsewhere/).waitFor();
 assert.equal(await p.locator('.v2-home-grid > section > .v2-home-sec-head h2').first().innerText(),'Today','Home still as saved');
 await conflict.getByRole('button',{name:'Reload latest'}).click();await edit.getByText('Reloaded the latest layout.').waitFor();assert.ok(await edit.getByRole('button',{name:'Save order'}).isDisabled());
 // Section order: Needs Attention first.
 await edit.getByRole('button',{name:'Move Needs Attention up'}).click();await edit.getByRole('button',{name:'Move Needs Attention up'}).click();await edit.getByRole('button',{name:'Save order'}).click();await edit.getByText('Saved. Home now uses this order.').waitFor();
 const heads=await p.locator('.v2-home-grid > section > .v2-home-sec-head h2').allInnerTexts();assert.deepEqual(heads.map(t=>t.replace(/\s*\d.*$/,'').trim()),['Needs Attention','Today','Next Actions']);
 const [today,na]=[await p.locator('#agenda').boundingBox(),await p.locator('#new-h').boundingBox()];assert.ok(today.y>na.y,'saved section order controls wide-screen positions');
 await p.screenshot({path:out+'home-edit-1440.png',fullPage:true});
 // Reset with confirmation, then undo.
 await edit.getByRole('button',{name:'Reset to default'}).click();await p.getByRole('dialog').getByRole('button',{name:'Reset',exact:true}).click();await edit.getByText('Back to the default order.').waitFor();assert.equal(ds.puts.at(-1).reset,true);
 assert.equal((await p.locator('.v2-home-grid > section > .v2-home-sec-head h2').first().innerText()).trim(),'Today');
 await edit.getByRole('button',{name:'Undo'}).click();await edit.getByText('Undone. The previous layout is back.').waitFor();assert.match(await p.locator('.v2-home-grid > section > .v2-home-sec-head h2').first().innerText(),/Needs Attention/);

 // Projects: one list in the saved order, no Other/Dev split, own icon presets; description + look editing.
 await p.goto(origin+'/projects');await p.getByRole('heading',{name:'Projects',exact:true}).waitFor();
 for(const t of ['Other projects','Dev log','Work projects'])assert.equal(await p.getByRole('heading',{name:t}).count(),0,t);
 await p.goto(origin+'/projects?id='+A.id+'&pt=todo');await p.getByRole('button',{name:'Add a description'}).click();
 await p.getByRole('textbox',{name:'Description'}).fill('합성 설명 — 특허 사업화 준비');await p.getByRole('button',{name:'Save description'}).click();await p.getByText('Description saved.').waitFor();
 const saved=await (await h.fetch('/api/projects')).json();const a2=saved.items.find(x=>x.id===A.id);assert.equal(a2.description,'합성 설명 — 특허 사업화 준비');assert.equal(a2.title,A.title,'title untouched');
 await p.getByRole('radio',{name:'Flask'}).check();await p.getByRole('radio',{name:'Rose'}).check();await p.getByRole('button',{name:'Save icon and colour'}).click();await p.getByText(/Icon and colour saved/).waitFor();
 assert.deepEqual(ds.puts.at(-1).projectAppearance[A.id],{iconPreset:'flask',colorPreset:'rose'});assert.equal(await p.locator('.v2-project-head .v2-tile').getAttribute('data-icon'),'flask');
 await p.goto(origin+'/projects');await p.locator(`.v2-project-card[href*="${A.id}"] .v2-tile[data-icon="flask"][data-color="rose"]`).waitFor();assert.match(await p.locator(`.v2-project-card[href*="${A.id}"]`).innerText(),/합성 설명/);
 const listOrder=await p.locator('.v2-project-card').evaluateAll(es=>es.map(e=>new URL(e.href).searchParams.get('id')));assert.deepEqual(listOrder.filter(id=>[A.id,B.id,L.id].includes(id)),(await dsItem()).projectOrder.filter(id=>[A.id,B.id,L.id].includes(id)),'Projects list follows the saved order');

 // Mail Library labels: by ID, sync state, unlink keeps records, undo relinks.
 await p.goto(origin+'/projects?id='+A.id+'&pt=materials');const labels=p.getByRole('button',{name:/Linked labels/});await labels.click();
 const linked=p.getByRole('list',{name:'Labels linked to this project'});await linked.getByText('특허/사무소').waitFor();assert.match(await linked.innerText(),/more pages left/);
 await p.getByRole('combobox',{name:'Gmail label'}).selectOption('Label_77');await p.getByRole('button',{name:'Link label'}).click();await p.getByText(/Label linked/).waitFor();assert.deepEqual(gm.calls.at(-1),['PUT','Label_77',{projectId:A.id,category:'patent',expectedVersion:null}]);
 await linked.getByRole('button',{name:'Unlink'}).first().click();await p.getByRole('dialog').getByText(/Saved mail, attachments, lessons and schedules stay/).waitFor();await p.getByRole('dialog').getByRole('button',{name:'Unlink',exact:true}).click();
 await p.getByText(/Saved mail, attachments, lessons and schedules stay here/).waitFor();assert.equal(gm.calls.at(-1)[0],'DELETE');assert.equal(gm.calls.at(-1)[2].expectedVersion,3);
 await p.getByRole('status').getByRole('button',{name:'Undo'}).click();await p.getByText(/Linked again/).waitFor();assert.deepEqual(gm.calls.at(-1),['PUT','Label_42',{projectId:A.id,category:'patent',expectedVersion:4}]);
 await p.screenshot({path:out+'mail-labels-1440.png',fullPage:true});

 // Schedule: dates from mail — auto-added (quote + original), unclear ones need checking, exclude/undo.
 await p.goto(origin+'/projects?id='+A.id+'&pt=schedule');const fm=p.getByRole('region',{name:'From mail'});await fm.waitFor();
 const auto=fm.locator('[data-mail-action="act-auto"]');assert.match(await auto.innerText(),/Auto-added from mail/);assert.match(await auto.innerText(),/서류 제출 마감: 2026-11-05/);assert.equal(await auto.getByRole('link',{name:/Original/}).getAttribute('href'),'https://mail.google.com/mail/u/0/#all/m1');
 const unclear=fm.locator('[data-mail-action="act-unclear"]');assert.match(await unclear.innerText(),/Date unclear in the mail/);await fm.getByRole('heading',{name:'Needs checking'}).waitFor();
 assert.match(await p.getByRole('tabpanel').filter({visible:true}).innerText(),/Task from mail/);
 await auto.getByRole('button',{name:'Exclude'}).click();await fm.getByText(/^Excluded\. Its task left your list/).waitFor();assert.deepEqual(actionPatches.at(-1),['act-auto',{expectedVersion:1,state:'cancelled'}]);
 await fm.getByRole('status').getByRole('button',{name:'Undo'}).click();await fm.getByText('Undone.').waitFor();assert.deepEqual(actionPatches.at(-1),['act-auto',{expectedVersion:2,state:'open',confirmed:true}]);
 await p.screenshot({path:out+'schedule-from-mail-1440.png',fullPage:true});

 // Grants in Korean: unified list (stand-in), current vs past, every source kept, dates save to the manual record version.
 await p.route(/\/api\/project-programs\/unified/,r=>r.fulfill({contentType:'application/json',body:JSON.stringify(unified)}));
 await p.route(/\/api\/project-programs\/man-1$/,r=>{grantPatches.push(JSON.parse(r.request().postData()));return r.fulfill({contentType:'application/json',body:JSON.stringify({ok:true})});});
 await p.goto(origin+'/projects?id='+A.id+'&pt=grants');await p.getByRole('heading',{name:'지원사업',exact:true}).waitFor();
 const panel=p.getByRole('tabpanel').filter({visible:true});assert.match(await panel.innerText(),/현재 추적 1 · 과거 참고 1/);assert.match(await panel.innerText(),/자료 유효기간 경과 · 재확인 필요/);assert.match(await panel.innerText(),/지원사업이 없다는 뜻이 아닙니다/);
 const item=p.getByRole('button',{name:/^2027 예비창업패키지 예비창업자 모집 공고/});await item.click();
 const body=p.locator('.v2-disc[data-open]').filter({hasText:'직접 등록 출처'});assert.ok(await body.getByRole('link',{name:/직접 등록/}).count()>=1);assert.ok(await body.getByRole('link',{name:/Notion 자동 추적/}).count()>=1);
 await body.getByLabel('신청 시작').fill('2027-03-03');await body.getByRole('button',{name:'공식 페이지에서 확인한 날짜 저장'}).click();await p.getByText('공식 페이지에서 확인한 날짜를 저장했습니다.').waitFor();
 assert.deepEqual(grantPatches.at(-1),{expectedVersion:7,applicationOpensOn:'2027-03-03',applicationClosesOn:'2027-03-20',datesConfirmed:true});
 await p.getByRole('button',{name:/^과거 참고 공고/}).click();const ref=p.getByRole('button',{name:/^2026 · 예비창업패키지 \(중소벤처기업부\)/});await ref.click();
 const refBody=p.locator('.v2-disc[data-open]').filter({hasText:'2026년 공고 · 접수 마감 (참고)'}).last();assert.equal(await refBody.getByRole('link',{name:/기업마당 공고/}).count(),2,'all original links kept');
 for(const english of ['Commercialization','Mark read','Save for reference','Source refresh','Track an official notice'])assert.ok(!(await panel.innerText()).includes(english),english);
 await p.screenshot({path:out+'grants-unified-1440.png',fullPage:true});
 await p.unroute(/\/api\/project-programs\/unified/);await p.route(/\/api\/project-programs\/unified/,r=>r.fulfill({status:404,contentType:'application/json',body:JSON.stringify({ok:false,code:'not_found'})}));await p.reload();await p.getByText('통합 목록은 서버 업데이트 후 제공됩니다.',{exact:false}).waitFor();

 // Notes: delete = archive with undo; deleted notes can be restored later.
 await p.goto(origin+'/projects?id='+A.id+'&pt=records');const memo=p.locator('[data-memo="memo-1"]');await memo.waitFor();
 await memo.getByRole('button',{name:'Delete note: [합성] 지울 메모'}).click();await p.getByRole('dialog').getByText(/moves to Deleted notes/).waitFor();await p.getByRole('dialog').getByRole('button',{name:'Delete note'}).click();
 await p.getByText(/Deleted “\[합성\] 지울 메모”/).waitFor();assert.equal(await memo.count(),0);assert.ok((await h.db().prepare("SELECT archived_at FROM life_journal_entries WHERE id='memo-1'").first()).archived_at);
 await p.getByRole('status').getByRole('button',{name:'Undo'}).click();await p.getByText('Restored “[합성] 지울 메모”.').waitFor();assert.equal((await h.db().prepare("SELECT archived_at FROM life_journal_entries WHERE id='memo-1'").first()).archived_at,null);
 await p.locator('[data-memo="memo-1"]').getByRole('button',{name:/^Delete note/}).click();await p.getByRole('dialog').getByRole('button',{name:'Delete note'}).click();await p.getByText(/Deleted “\[합성\] 지울 메모”/).waitFor();
 await p.getByText(/^Deleted notes/).click();const restoreRow=p.locator('details[open] li').filter({hasText:'[합성] 지울 메모'});await restoreRow.getByRole('button',{name:'Restore'}).click();await p.locator('[data-memo="memo-1"]').waitFor();
 assert.equal((await h.db().prepare("SELECT body FROM life_journal_entries WHERE id='memo-1'").first()).body,'메모 본문','text untouched');

 // LAM coverage (Days 1, 2, 4 saved → Day 3 missing) and the morning diary label when the server sends sourceKind.
 await p.route(/\/api\/lam-journal\?/,async r=>{const res=await r.fetch(),j=await res.json();if(j.lessons?.[0])Object.assign(j.lessons[0],{sourceKind:'morning_diary_lam_section',sourceHeading:'오늘의 Lam 스터디 Day 4',sectionKey:'day-4-2026-10-04-1'});return r.fulfill({response:res,json:j});});
 await p.goto(origin+'/projects?id='+L.id+'&pt=learning');const cov=p.getByLabel('Lesson coverage');await cov.waitFor();assert.match(await cov.innerText(),/Day 1–4 \(3 days\) · missing Day 3/);assert.match(await cov.innerText(),/1 from morning diary mail/);
 await p.getByText(/Morning diary · /).first().waitFor();await p.screenshot({path:out+'lam-coverage-1440.png',fullPage:true});
 for(const path of ['/','/projects','/projects?id='+A.id+'&pt=grants','/projects?id='+A.id+'&pt=schedule'])await p.goto(origin+path).then(()=>p.waitForLoadState('load').then(()=>p.waitForTimeout(800))).then(()=>noOverflow(p,'1440 '+path));
 assert.deepEqual(D.errors,[]);await D.c.close();

 // ---------- 390 phone ----------
 const M=await open({width:390,height:844},true);p=M.p;
 await p.goto(origin+'/');await p.getByRole('heading',{name:'Next Actions',exact:true}).waitFor();
 const order390=await p.locator('.v2-home-grid > section > .v2-home-sec-head h2').allInnerTexts();assert.match(order390[0],/Needs Attention/,'saved section order on phones, DOM = screen');
 const ys=await p.locator('.v2-home-grid > section').evaluateAll(es=>es.map(e=>e.getBoundingClientRect().top));assert.ok(ys[0]<ys[1]&&ys[1]<ys[2],'single column in saved order');
 await p.getByText('홈 화면 편집',{exact:true}).click();const e390=p.locator('.v2-home-edit');await e390.getByRole('heading',{name:'Section order'}).waitFor();
 const btn=await e390.getByRole('button',{name:/^Move .* down$/}).first().boundingBox();assert.ok(btn.width>=44&&btn.height>=44,'44px order buttons');
 await noOverflow(p,'390 home');await p.screenshot({path:out+'home-edit-390.png',fullPage:true});
 for(const [name,path] of [['projects','/projects'],['detail','/projects?id='+A.id+'&pt=todo'],['grants','/projects?id='+A.id+'&pt=grants'],['schedule','/projects?id='+A.id+'&pt=schedule'],['mail','/projects?id='+A.id+'&pt=materials'],['notes','/projects?id='+A.id+'&pt=records'],['lam','/projects?id='+L.id+'&pt=learning']]){
  await p.goto(origin+path);await p.waitForLoadState('load').then(()=>p.waitForTimeout(800));if(name==='mail')await p.getByRole('button',{name:/Linked labels/}).click();if(name==='detail')await p.getByRole('button',{name:/Edit details|Add a description/}).click();
  await noOverflow(p,'390 '+name);await p.screenshot({path:out+`${name}-390.png`,fullPage:true});}
 assert.deepEqual(M.errors,[]);await M.c.close();
 console.log('PASS UX-18 UI (1440/390): Next Actions, no pin menu/badge, no Home save-material; Edit Home schema_required explained without browser storage, section/project order save → Home, Undo with latest version, 409 keeps Home + reload, reset with confirm + undo, saved section order on web and mobile, 44px controls; Projects one list in saved order, description PATCH (title kept), icon/colour presets independent of module; Mail labels by ID with CAS, unlink keeps records + undo relink; mail dates auto-added/needs checking with quote+original, exclude/undo; Korean unified grants current/past with all sources + manual-version date save, legacy 404 notice; note delete=archive with undo + later restore; LAM coverage gap + morning diary label; no overflow. Codex-branch routes and Gmail reads answered by contract stand-ins in this test only.');
}catch(e){if(browser)for(const c of browser.contexts())for(const pg of c.pages())console.error((await pg.locator('body').innerText({timeout:1000}).catch(()=>'')).slice(-3000));throw e;}finally{await browser?.close();await h.close();}
