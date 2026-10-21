import test from 'node:test';import assert from 'node:assert/strict';
import {parseBizinfoNotices,runBizinfoDiscovery} from '../lib/projects/bizinfo-discovery.mjs';
import {harness} from './notion-http-fixture.mjs';
const notice=(title='2027년 예비창업패키지 공고',period='20270101 ~ 20270131')=>`<rss><channel><item><title><![CDATA[${title}]]></title><seq>PBLN_000000001234567</seq><link>https://www.bizinfo.go.kr/web/view.do?pblancId=PBLN_000000001234567</link><reqstDt>${period}</reqstDt></item></channel></rss>`;
test('official RSS parser only accepts matching actual notice IDs and official URLs; no inferred deadlines',()=>{
 const row=parseBizinfoNotices(notice())[0];assert.equal(row.year,2027);assert.equal(row.sourceId,'PBLN_000000001234567');assert.equal(row.period,'20270101 ~ 20270131');assert.equal(row.applicationClosesOn,undefined);assert.equal(parseBizinfoNotices(notice('예비창업패키지 공고'))[0].year,null);assert.equal(parseBizinfoNotices(notice('예비창업패키지 공고').replace('</item>','<pubDate>2026-10-21 09:00:00</pubDate></item>'))[0].publishedYear,'2026');
 assert.equal(parseBizinfoNotices(notice('다른 분야 지원사업')).length,0);assert.equal(parseBizinfoNotices(notice().replace('https://www.bizinfo.go.kr/web','https://evil.invalid/web')).length,0);assert.throws(()=>parseBizinfoNotices('<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///secret">]>'+notice()));assert.throws(()=>parseBizinfoNotices('<error>invalid key</error>'));
});
test('optional discovery is disabled without a key; idempotent additions preserve user dates/title and report failures separately',async()=>{
 const h=await harness();try{await h.db().prepare("INSERT INTO project_workspace_profiles(user_id,project_id,workspace_kind,version,updated_at) VALUES('u','project','patent',1,'t')").run();let calls=0,now=1792500000000;
 assert.equal((await runBizinfoDiscovery({db:h.db(),fetchImpl:async()=>{throw Error('must not fetch');}})).state,'not_configured');assert.equal((await h.db().prepare('SELECT count(*) n FROM project_programs').first()).n,0);
 const fetchImpl=async(url,opts)=>{calls++;assert.equal(new URL(url).hostname,'www.bizinfo.go.kr');assert.equal(new URL(url).searchParams.get('searchCnt'),'20');assert.equal(opts.redirect,'error');return new Response(notice());};
 assert.equal((await runBizinfoDiscovery({db:h.db(),key:'fixture-only-not-real',now,fetchImpl})).state,'no_due_targets','scheduled discovery never enrolls an unregistered project');
 const first=await runBizinfoDiscovery({db:h.db(),owner:'u',projectId:'project',key:'fixture-only-not-real',now,fetchImpl});assert.equal(first.state,'checked');assert.equal(first.imported,1);assert.equal(calls,1);
 const row=await h.db().prepare("SELECT * FROM project_programs WHERE title='2027년 예비창업패키지 공고'").first();assert.equal(row.dates_confirmed,0);assert.equal(row.application_closes_on,null);
 await h.db().prepare("UPDATE project_programs SET title='my title',application_closes_on='2027-02-01',dates_confirmed=1 WHERE id=?").bind(row.id).run();
 const again=await runBizinfoDiscovery({db:h.db(),key:'fixture-only-not-real',now:now+8*86400000,fetchImpl});assert.equal(again.imported,0);assert.equal((await h.db().prepare("SELECT count(*) n FROM project_program_events").first()).n,1);
 const saved=await h.db().prepare('SELECT title,application_closes_on,dates_confirmed FROM project_programs WHERE id=?').bind(row.id).first();assert.deepEqual(saved,{title:'my title',application_closes_on:'2027-02-01',dates_confirmed:1});
 const failure=await runBizinfoDiscovery({db:h.db(),key:'fixture-only-not-real',now:now+16*86400000,fetchImpl:async()=>new Response('denied',{status:403})});assert.equal(failure.state,'failed');const state=await h.db().prepare("SELECT state,last_success_at,last_error_code FROM project_program_sources WHERE program_id GLOB 'feed_*'").first();assert.equal(state.state,'error');assert.equal(state.last_error_code,'feed_unavailable');assert.equal(state.last_success_at,now+8*86400000);
 }finally{await h.close();}
});
