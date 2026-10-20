import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {drizzle} from 'drizzle-orm/d1';
import {migrate} from 'drizzle-orm/d1/migrator';
const req=createRequire(import.meta.url),{Miniflare}=createRequire(req.resolve('wrangler/package.json'))('miniflare');
const root=new URL('../drizzle/',import.meta.url),journal=JSON.parse(readFileSync(new URL('meta/_journal.json',root)));
function folder(count){const dir=mkdtempSync(join(tmpdir(),'be8-migrations-'));mkdirSync(join(dir,'meta'));writeFileSync(join(dir,'meta/_journal.json'),JSON.stringify({...journal,entries:journal.entries.slice(0,count)}));for(const e of journal.entries.slice(0,count))copyFileSync(new URL(e.tag+'.sql',root),join(dir,e.tag+'.sql'));return dir;}
const folders=new Map([5,6,7,10,20,journal.entries.length].map(n=>[n,folder(n)]));
for(const initial of [0,5,7])test('local D1 actual migrator from '+initial+' migrations, append and rerun preserve rows',async()=>{
 const persist=mkdtempSync(join(tmpdir(),'be8-isolated-d1-'));let mf;
 const open=()=>new Miniflare({modules:true,script:'export default {}',compatibilityDate:'2026-05-15',d1Databases:['DB'],d1Persist: persist});
 try {mf=open();let binding=await mf.getD1Database('DB'),db=drizzle(binding);
  if(initial)await migrate(db,{migrationsFolder:folders.get(initial)});else await migrate(db,{migrationsFolder:folders.get(5)});
  await binding.prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('fixture-project','fixture-owner','preserved','active',1,2)").run();
  if(initial!==7){await migrate(db,{migrationsFolder:folders.get(6)});await migrate(db,{migrationsFolder:folders.get(7)});}
  await binding.prepare("INSERT INTO life_journal_entries(id,user_id,title,occurred_at,body,source_type,created_at,archived_at) VALUES('journal','fixture-owner','preserved','2026-10-06','body','manual','fixture-time','2026-10-06T00:00:00.000Z')").run();
  await migrate(db,{migrationsFolder:folders.get(journal.entries.length)});await migrate(db,{migrationsFolder:folders.get(journal.entries.length)});
  const history=await binding.prepare('SELECT created_at FROM __drizzle_migrations ORDER BY id').all();assert.deepEqual(history.results.map(r=>r.created_at),journal.entries.map(e=>e.when));
  assert.equal((await binding.prepare("SELECT title FROM life_projects WHERE id='fixture-project'").first()).title,'preserved');
  assert.equal((await binding.prepare("SELECT archived_at FROM life_journal_entries WHERE id='journal'").first()).archived_at,'2026-10-06T00:00:00.000Z');
  await binding.prepare("INSERT INTO notion_targets(user_id,id,object_id,object_type) VALUES('fixture-owner','target','source','data_source')").run();
  await mf.dispose();mf=open();binding=await mf.getD1Database('DB');
  assert.equal((await binding.prepare("SELECT verification FROM notion_targets WHERE user_id='fixture-owner' AND id='target'").first()).verification,'unverified');
  const names=(await binding.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name LIKE 'notion_%'").all()).results.map(r=>r.name);assert.ok(names.includes('notion_result_ledger'));
  await assert.rejects(binding.prepare("INSERT INTO notion_item_links(user_id,id,target_id,page_id,project_id) VALUES('other','item','target','page','fixture-project')").run(),/FOREIGN KEY/);
 } finally {if(mf)await mf.dispose();}
});
test('empty isolated D1 applies the entire journal in one actual migrator call',async()=>{const mf=new Miniflare({modules:true,script:'export default {}',compatibilityDate:'2026-05-15',d1Databases:['DB'],d1Persist:mkdtempSync(join(tmpdir(),'be8-empty-d1-'))});try{const binding=await mf.getD1Database('DB');await migrate(drizzle(binding),{migrationsFolder:folders.get(journal.entries.length)});assert.equal((await binding.prepare('SELECT count(*) n FROM __drizzle_migrations').first()).n,journal.entries.length);assert.equal((await binding.prepare('SELECT count(*) n FROM life_projects').first()).n,0);}finally{await mf.dispose();}});

test('0021 additive Gmail refresh state applies once on existing 0020 data and preserves project/library relations',async()=>{
 const persist=mkdtempSync(join(tmpdir(),'ux06-d1-0021-'));const mf=new Miniflare({modules:true,script:'export default {}',compatibilityDate:'2026-05-15',d1Databases:['DB'],d1Persist:persist});
 try{
  const binding=await mf.getD1Database('DB'),db=drizzle(binding);await migrate(db,{migrationsFolder:folders.get(20)});
  await binding.prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('ux06-project','owner','preserved','active','c1','u1')").run();
  await binding.prepare("INSERT INTO library_items(id,user_id,kind,title,source_service,dedupe_key,received_on,project_id,created_at,updated_at) VALUES('ux06-library','owner','learning_sheet','lesson','gmail','gmail:message','2026-10-20','ux06-project','c1','u1')").run();
  await binding.prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation,last_read_at,failure) VALUES('owner','sealed','https://www.googleapis.com/auth/gmail.readonly','connected',1,123,NULL)").run();
  await migrate(db,{migrationsFolder:folders.get(journal.entries.length)});await migrate(db,{migrationsFolder:folders.get(journal.entries.length)});
  assert.equal((await binding.prepare("SELECT title FROM life_projects WHERE id='ux06-project' AND user_id='owner'").first()).title,'preserved');
  assert.equal((await binding.prepare("SELECT project_id AS projectId FROM library_items WHERE id='ux06-library' AND user_id='owner'").first()).projectId,'ux06-project');
  assert.deepEqual((await binding.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name IN ('gmail_sync_controls','gmail_project_message_labels') ORDER BY name").all()).results.map(row=>row.name),['gmail_project_message_labels','gmail_sync_controls']);
  await binding.prepare("INSERT INTO gmail_sync_controls(user_id,generation,last_success_at) VALUES('owner',1,456)").run();
  assert.equal((await binding.prepare("SELECT last_success_at FROM gmail_sync_controls WHERE user_id='owner'").first()).last_success_at,456);
  assert.equal((await binding.prepare('SELECT count(*) AS total FROM __drizzle_migrations').first()).total,journal.entries.length);
 }finally{await mf.dispose();}
});

test('0009 existing D1 registry values survive 0010 append and actual migrator rerun',async()=>{const mf=new Miniflare({modules:true,script:'export default {}',compatibilityDate:'2026-05-15',d1Databases:['DB'],d1Persist:mkdtempSync(join(tmpdir(),'be8-api-upgrade-'))});try{const db=await mf.getD1Database('DB');await migrate(drizzle(db),{migrationsFolder:folders.get(10)});await db.prepare("INSERT INTO notion_targets(user_id,id,object_id,object_type) VALUES('u','t','preserved','data_source')").run();await db.prepare("INSERT INTO notion_property_maps(user_id,id,target_id,app_field,property_id,notion_type,version,confirmed) VALUES('u','m','t','status','s','status',2,1)").run();await db.prepare("INSERT INTO notion_option_maps VALUES('u','m','active','preserved-option')").run();await migrate(drizzle(db),{migrationsFolder:folders.get(journal.entries.length)});await migrate(drizzle(db),{migrationsFolder:folders.get(journal.entries.length)});assert.equal((await db.prepare("SELECT options_json FROM notion_property_maps WHERE user_id='u'").first()).options_json,null);assert.equal((await db.prepare("SELECT option_id FROM notion_option_maps WHERE user_id='u'").first()).option_id,'preserved-option');assert.equal((await db.prepare('SELECT count(*) n FROM __drizzle_migrations').first()).n,journal.entries.length);await db.prepare("INSERT INTO notion_api_events VALUES('u','e','t',NULL,'mock','fixture',1,'{}')").run();await assert.rejects(db.prepare("UPDATE notion_api_events SET payload='changed'").run(),/immutable_api_evidence/);}finally{await mf.dispose();}});
