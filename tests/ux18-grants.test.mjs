import test from 'node:test';
import assert from 'node:assert/strict';
import {officialNoticeIdentity,unifyGrants,grantTrackingLabel} from '../lib/projects/grant-unified.mjs';
import {createProjectProgramApi} from '../lib/projects/program-api.mjs';
import {harness} from './notion-http-fixture.mjs';
const url='https://www.mss.go.kr/site/smba/ex/bbs/View.do?bcIdx=1070586&cbIdx=310';
const row=(id,extra={})=>({id,title:'2026 공고',targetYear:2026,sourceUrl:url,status:'unverified',version:2,...extra});
test('exact official identity and year link; title similarity and generic URL never link',()=>{
 assert.equal(officialNoticeIdentity(url,2026),officialNoticeIdentity('https://mss.go.kr/site/smba/ex/bbs/View.do?cbIdx=310&bcIdx=1070586',2026));
 assert.equal(officialNoticeIdentity('https://www.k-startup.go.kr',2026),null);
 const d=unifyGrants({manual:[row('m'),row('year',{targetYear:2027}),row('generic',{sourceUrl:'https://www.k-startup.go.kr'})],notion:[row('n',{title:'수정된 공고'})]});
 assert.equal(d.items.length,3);assert.equal(d.items[0].sources.length,2);assert.equal(d.items[0].title,'수정된 공고');assert.equal(d.items[0].manualRecordId,'m');assert.equal(d.items[0].sources[1].record.version,2);
});
test('user confirmed values outrank automatic data; originals, notes and links survive projection',()=>{
 const d=unifyGrants({manual:[row('m',{datesConfirmed:1,applicationClosesOn:'2026-11-30',notes:'user note',requiredMaterials:['user material']})],notion:[row('n',{applicationClosesOn:'2026-10-30',notionUrl:'https://www.notion.so/fixture'})],tracking:{state:'error',errorCode:'notion_permission_required',lastSuccessAt:1}});
 assert.equal(d.items[0].applicationClosesOn,'2026-11-30');assert.equal(d.items[0].notes,'user note');assert.equal(d.items[0].sources[1].record.notionUrl,'https://www.notion.so/fixture');assert.equal(d.tracking.errorCode,'notion_permission_required');assert.match(d.tracking.displayLabel,/조회 실패/);
 assert.match(grantTrackingLabel('expired'),/유효기간/);
});
test('explicit snapshot links connect known revised notices without discarding originals',()=>{
 const other='https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000119859';
 const snap={key:'2026',name:'참고 사업',links:[{url},{url:other}],documents:['양식'],eligibility:[]};
 const d=unifyGrants({manual:[row('m')],notion:[row('n',{sourceUrl:other})],snapshots:[snap]});assert.equal(d.items.length,1);assert.equal(d.items[0].sources.length,3);assert.equal(d.items[0].sources.find(s=>s.kind==='snapshot').record.links.length,2);
 assert.equal(unifyGrants({snapshots:[snap]}).items[0].category,'reference');
});
test('unified endpoint scopes owned active patent project and preserves unavailable tracking state',async()=>{
 const h=await harness();try{
 await h.db().prepare("INSERT INTO project_workspace_profiles(user_id,project_id,workspace_kind,version,updated_at) VALUES('u','project','patent',1,'t')").run();
 let user='u';const api=createProjectProgramApi({getUser:async()=>({userId:user}),getDb:()=>h.db()});const call=()=>api(new Request('https://app.local/api/project-programs/unified?projectId=project'));
 const registered=await api(new Request('https://app.local/api/project-programs/register-references',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({projectId:'project'})}));assert.equal(registered.status,200);
 const response=await call();assert.equal(response.status,200);const d=await response.json();assert.equal(d.items.length,3);assert.ok(d.items.every(p=>p.sources.length===2));assert.equal(d.tracking.state,'not_checked');assert.match(d.tracking.displayLabel,/아직/);assert.equal(response.headers.get('cache-control'),'private, no-store');
 user='other';assert.equal((await call()).status,404);user='u';await h.db().prepare("UPDATE life_projects SET archived_at='t' WHERE id='project'").run();assert.equal((await call()).status,404);
 }finally{await h.close();}
});

test('registered exact snapshot tuples link generic references while near matches remain separate',()=>{
 const snapshot={key:'yechang-2027',name:'예비창업패키지 2027',links:[{url:'https://www.k-startup.go.kr'}],documents:['원본 양식'],eligibility:[]};
 const original=row('registered',{title:snapshot.name,targetYear:2027,sourceUrl:new URL(snapshot.links[0].url).href,notes:'내 메모',requiredMaterials:['사용자 자료']});
 const result=unifyGrants({manual:[original],snapshots:[snapshot]});
 assert.equal(result.items.length,1);assert.equal(result.items[0].sources.length,2);assert.equal(result.items[0].notes,'내 메모');assert.equal(result.items[0].sources[1].record.documents[0],'원본 양식');assert.ok(result.items[0].identityKeys.includes('linked_reference:yechang-2027'));
 for(const changed of [{title:snapshot.name+' 후보'},{targetYear:2026},{sourceUrl:'https://www.k-startup.go.kr/other'}])assert.equal(unifyGrants({manual:[{...original,...changed}],snapshots:[snapshot]}).items.length,2);
 // Same triple outside a known snapshot is not enough to merge unrelated records.
 assert.equal(unifyGrants({manual:[original,{...original,id:'other'}]}).items.length,2);
 assert.equal(unifyGrants({notion:[original],snapshots:[snapshot]}).items.length,2);
});
