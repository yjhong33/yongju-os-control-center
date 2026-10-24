import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {copyFileSync,cpSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {drizzle} from 'drizzle-orm/d1';
import {migrate} from 'drizzle-orm/d1/migrator';

const require=createRequire(import.meta.url),{Miniflare}=createRequire(require.resolve('wrangler/package.json'))('miniflare');
const source=new URL('../drizzle/',import.meta.url),journal=JSON.parse(readFileSync(new URL('meta/_journal.json',source)));
function migrationFolder(count){const folder=mkdtempSync(join(tmpdir(),'ux03-migration-'));mkdirSync(join(folder,'meta'));writeFileSync(join(folder,'meta/_journal.json'),JSON.stringify({...journal,entries:journal.entries.slice(0,count)}));for(const entry of journal.entries.slice(0,count))copyFileSync(new URL(`${entry.tag}.sql`,source),join(folder,`${entry.tag}.sql`));return folder;}

test('0017 and 0018 append and rerun preserve project, library, Lam links and existing user rows across isolated backup restore/restart',async()=>{
 const persist=mkdtempSync(join(tmpdir(),'ux03-d1-persist-'));let mf;
 const open=()=>new Miniflare({modules:true,script:'export default {}',compatibilityDate:'2026-05-15',d1Databases:['DB'],d1Persist:persist});
 try{
  mf=open();let db=await mf.getD1Database('DB');await migrate(drizzle(db),{migrationsFolder:migrationFolder(journal.entries.length-2)});
  await db.prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('project','owner','preserved project','active','t0','t1')").run();
  await db.prepare("INSERT INTO library_items(id,user_id,kind,title,source_service,dedupe_key,received_on,body,project_id,created_at,updated_at) VALUES('library','owner','learning_sheet','preserved lesson','manual','preserved-key','2026-10-01','body','project','t0','t1')").run();
  await db.prepare("INSERT INTO lam_journal_entries(id,user_id,study_date,day_number,topic,answer,created_at) VALUES('lam','owner','2026-10-02',6,'preserved topic','preserved answer','t1')").run();
  await db.prepare("INSERT INTO lam_insight_links(user_id,lam_id,library_id) VALUES('owner','lam','library')").run();
  const before={project:await db.prepare("SELECT id,user_id,title,status,created_at,updated_at FROM life_projects WHERE id='project'").first(),library:await db.prepare("SELECT id,user_id,title,source_service,dedupe_key,received_on,body,project_id,created_at,updated_at FROM library_items WHERE id='library'").first(),lam:await db.prepare("SELECT id,user_id,study_date,day_number,topic,answer,created_at FROM lam_journal_entries WHERE id='lam'").first(),relation:await db.prepare("SELECT user_id,lam_id,library_id FROM lam_insight_links WHERE lam_id='lam'").first()};
  await mf.dispose();mf=null;
  const backupRoot=mkdtempSync(join(tmpdir(),'ux03-d1-backup-')),backup=join(backupRoot,'snapshot');cpSync(persist,backup,{recursive:true});
  const restored=mkdtempSync(join(tmpdir(),'ux03-d1-restore-'));cpSync(backup,restored,{recursive:true});
  mf=open(restored);db=await mf.getD1Database('DB');
  const full=migrationFolder(journal.entries.length);await migrate(drizzle(db),{migrationsFolder:full});await migrate(drizzle(db),{migrationsFolder:full});
  const after={project:await db.prepare("SELECT id,user_id,title,status,created_at,updated_at FROM life_projects WHERE id='project'").first(),library:await db.prepare("SELECT id,user_id,title,source_service,dedupe_key,received_on,body,project_id,created_at,updated_at FROM library_items WHERE id='library'").first(),lam:await db.prepare("SELECT id,user_id,study_date,day_number,topic,answer,created_at FROM lam_journal_entries WHERE id='lam'").first(),relation:await db.prepare("SELECT user_id,lam_id,library_id FROM lam_insight_links WHERE lam_id='lam'").first()};
  assert.deepEqual(after,before);assert.equal((await db.prepare('SELECT count(*) n FROM __drizzle_migrations').first()).n,journal.entries.length);
  await db.prepare("INSERT INTO project_module_links(user_id,project_id,module_id,version,updated_at) VALUES('owner','project','lam',1,'t2')").run();
  await db.prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation) VALUES('owner','encrypted-fixture','gmail.readonly','configured',1)").run();
  await assert.rejects(db.prepare("INSERT INTO project_module_links(user_id,project_id,module_id,updated_at) VALUES('other','project','yongju-os','t3')").run(),/FOREIGN KEY/);
  await mf.dispose();mf=open(restored);db=await mf.getD1Database('DB');
  assert.deepEqual(await db.prepare("SELECT title,body,project_id FROM library_items WHERE user_id='owner' AND id='library'").first(),{title:'preserved lesson',body:'body',project_id:'project'});
  assert.equal((await db.prepare("SELECT related_message_id FROM gmail_imports WHERE user_id='owner'").first()),null);
  assert.equal((await db.prepare("SELECT module_id FROM project_module_links WHERE user_id='owner' AND project_id='project'").first()).module_id,'lam');
  assert.equal((await db.prepare("SELECT count(*) n FROM lam_insight_links WHERE user_id='owner' AND lam_id='lam' AND library_id='library'").first()).n,1);
 }finally{if(mf)await mf.dispose();}
});
