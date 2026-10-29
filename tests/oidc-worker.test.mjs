import test from 'node:test';import assert from 'node:assert/strict';import {writeFileSync,readFileSync} from 'node:fs';import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
test('real built Workers OIDC round-trip and private D1 project/weekly persistence',async()=>{
 const h=await oidcWorkerFixture(),timings=[];try{
 for(const path of ['/manifest.webmanifest','/app-icon-192.png','/app-icon-512.png','/app-icon-maskable-192.png','/app-icon-maskable-512.png','/favicon.svg']){
  const r=await h.fetch(path);assert.equal(r.status,200,path);assert.equal(r.headers.get('cache-control'),path==='/manifest.webmanifest'?'public, no-cache':'public, max-age=3600');assert.equal(r.headers.get('set-cookie'),null);
  assert.deepEqual(Buffer.from(await r.arrayBuffer()),readFileSync('public'+path),'public build asset bytes match');
  const head=await h.fetch(path,{method:'HEAD'});assert.equal(head.status,200);assert.equal(await head.text(),'');assert.equal(head.headers.get('set-cookie'),null);
 }
 for(const path of ['/app-icon-other.png','/_next/static/private.js','/_private_shell/home.shell','/private.svg'])assert.equal((await h.fetch(path)).status,403,path);

 for(const path of ['/_private_shell/home.shell','/_private_shell/home.rsc','/_private_shell/life.shell'])assert.equal((await h.fetch(path)).status,403);assert.equal((await h.fetch('/api/life?view=home')).status,401);assert.equal((await h.fetch('/api/projects')).status,401);assert.equal((await h.fetch('/private.svg')).status,403);assert.equal((await h.fetch('/')).status,303);
 assert.equal((await h.login({claims:{email:'other@gmail.com'}})).status,403);assert.equal((await h.login()).status,303);
 for(const path of ['/.well-known/appspecific/com.chrome.devtools.json','/unknown-trial-path','/api/unknown-trial-path'])assert.equal((await h.fetch(path)).status,404);
 for(const [route,name] of [['/','home'],['/life','life'],['/weekly','weekly'],['/settings','settings']]){
  const shell=await h.fetch(route);assert.equal(shell.status,200);assert.match(shell.headers.get('cache-control'),/private, no-store/);
  assert.equal(await shell.text(),readFileSync('dist/client/_private_shell/'+name+'.shell','utf8'),'HTML served from data-free built shell');
  const rsc=await h.fetch(route,{headers:{accept:'text/x-component'}});assert.equal(rsc.status,200);assert.match(rsc.headers.get('content-type'),/text\/x-component/);
  assert.equal(await rsc.text(),readFileSync('dist/client/_private_shell/'+name+'.rsc','utf8'));
 }

 const call=async(path,method='GET',data)=>{const t=performance.now(),r=await h.fetch(path,{method,...(data?{headers:{'content-type':'application/json'},body:JSON.stringify(data)}:{})});timings.push({path:path.replace(/[a-f0-9-]{36}/g,'<fixture-id>'),method,status:r.status,wallMs:performance.now()-t});return r;};
 for(const path of ['/','/life','/weekly','/settings','/calendar','/search','/favicon.svg'])assert.equal((await call(path)).status,200,path);const oldArchive=await call('/archive');assert.equal(oldArchive.status,307);assert.equal(oldArchive.headers.get('location'),'/#tasks-records');
 const r=await call('/api/life','POST',{type:'project',title:'[합성 테스트] Google 로그인 프로젝트',status:'active'});assert.equal(r.status,201);const id=(await r.json()).item.id,base=(await(await call('/api/projects/'+id)).json()).item;
 assert.equal((await call('/api/projects/'+id,'PATCH',{expectedVersion:base.version,nextAction:'[합성 테스트] 로그인 저장'})).status,200);
 assert.equal((await call('/api/weekly-concepts','PUT',{weekStart:'2026-10-12',title:'[합성 테스트] 주간',body:'Google 모의 로그인 저장',expectedVersion:0})).status,200);
 const step=await call('/api/projects/'+id+'/steps','POST',{clientId:crypto.randomUUID(),title:'[합성 테스트] 기한 지난 단계',dueOn:'2020-01-01',makeNext:true});assert.equal(step.status,201);
 const stepItem=(await step.json()).item;const blockedResponse=await call('/api/projects/'+id+'/steps/'+stepItem.id,'PATCH',{expectedUpdatedAt:stepItem.version,status:'blocked',waitReason:'합성 차단 사유',revisitOn:'2030-01-01'});assert.equal(blockedResponse.status,200);const blocked=await blockedResponse.json();
 assert.equal((await h.db().prepare('SELECT user_id FROM life_projects WHERE id=?').bind(id).first()).user_id,'google:synthetic-google-owner');
 const homeResponse=await call('/api/life?view=home');assert.match(homeResponse.headers.get('cache-control'),/no-store/);const home=await homeResponse.json();assert.equal(home.life.projects.length,1);assert.equal(home.life.projects[0].id,id);assert.equal(home.life.executionAvailable,true);assert.deepEqual(home.life.projects[0].execution,{openCount:1,doneCount:0,blockedCount:1,overdueCount:1,nextStepTitle:'[합성 테스트] 기한 지난 단계',nextStepDueOn:'2020-01-01',lastStepActivityAt:blocked.item.version,lastJournalActivityAt:null,lastActivityAt:blocked.item.version});assert.deepEqual(home.lamEntries,[]);
 await h.db().prepare("INSERT INTO life_projects (id,user_id,title,status,created_at,updated_at) VALUES (?,?,?,?,?,?)").bind('other-synthetic','google:other','PRIVATE OTHER','active',new Date().toISOString(),new Date().toISOString()).run();
 const owned=await(await call('/api/life?view=home')).json();assert.equal(owned.life.projects.length,1);assert.ok(!JSON.stringify(owned).includes('PRIVATE OTHER'));
 const html=await(await call('/')).text();assert.ok(!html.includes('Google 로그인 프로젝트'),'private home rows not embedded in SSR');assert.ok(html.includes('data-private-shell-loading'),'data-free loading shell');
 const settingsHtml=await(await call('/settings')).text();assert.ok(!settingsHtml.includes('Google 로그인 프로젝트'));assert.ok(settingsHtml.includes('data-private-shell-loading'),'data-free loading shell');

 await h.reopen();assert.equal((await(await call('/api/projects/'+id)).json()).item.nextAction,'[합성 테스트] 기한 지난 단계');assert.equal((await(await call('/api/weekly-concepts?weekStart=2026-10-12')).json()).item.title,'[합성 테스트] 주간');
 assert.equal((await(await call('/api/calendar/status')).json()).state,'not_connected');assert.equal((await(await call('/api/notion/connection')).json()).transport,'disabled');
 const logout=await h.fetch('/auth/logout',{method:'POST'});assert.equal(logout.status,303);
 assert.equal((await h.fetch('/api/projects',{headers:{cookie:''}})).status,401);assert.equal((await h.fetch('https://preview.example.test/')).status,403);
 writeFileSync('.sites-runtime/oidc-worker-performance.json',JSON.stringify({environment:'local workerd wall time, not hosted Free CPU',realGoogle:false,timings,sessionSurvivedRestart:true},null,2)+'\n');
 }finally{await h.close();}
});
