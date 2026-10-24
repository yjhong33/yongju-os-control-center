import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {applySqlFile} from './d1-test-helper.mjs';
const journal=JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json',import.meta.url)));
test('0023 isolated restore and append preserve all existing rows and relationships',()=>{
 const root=mkdtempSync(join(tmpdir(),'ux09-restore-')),before=new DatabaseSync(join(root,'before.sqlite'));
 for(const {tag} of journal.entries.filter(x=>x.idx<23))applySqlFile(before,new URL('../drizzle/'+tag+'.sql',import.meta.url));
 before.exec(`INSERT INTO life_projects(id,user_id,title,status,planned_on,target_date,pinned,created_at,updated_at) VALUES('p','u','preserved','active','2026-10-30','2026-11-01',1,'t0','t1');
 INSERT INTO project_module_links(user_id,project_id,module_id,version,updated_at) VALUES('u','p','lam',1,'t0');
 INSERT INTO life_journal_entries(id,user_id,occurred_at,title,body,project_id,source_type,created_at) VALUES('memo','u','2026-10-21','memo','original','p','manual','t0');
 INSERT INTO library_items(id,user_id,kind,title,source_service,dedupe_key,received_on,body,project_id,created_at,updated_at) VALUES('library','u','learning_sheet','lesson','gmail','gmail:mail00001','2026-10-20','quiz\\nanswer\\nsource','p','t0','t1');
 INSERT INTO lam_journal_entries(id,user_id,study_date,day_number,topic,answer,created_at) VALUES('lam','u','2026-10-21',1,'topic','answer','t1');
 INSERT INTO lam_insight_links(user_id,lam_id,library_id) VALUES('u','lam','library');
 INSERT INTO gmail_imports(user_id,message_id,thread_id,library_id,received_at,lesson_date,day_number,relation_kind) VALUES('u','mail00001','thread0001','library',123,'2026-10-19',1,'original');`);
 const snapshot=db=>Object.fromEntries(db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name<>'gmail_message_metadata' ORDER BY name").all().map(({name})=>[name,db.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all()]));
 const original=snapshot(before);
 // VACUUM INTO creates an actual independent SQLite backup/restore artifact.
 before.exec(`VACUUM INTO '${join(root,'restored.sqlite')}'`);before.close();
 const restored=new DatabaseSync(join(root,'restored.sqlite'));applySqlFile(restored,new URL('../drizzle/0023_ux_09_mail_metadata.sql',import.meta.url));
 assert.deepEqual(snapshot(restored),original);assert.deepEqual(restored.prepare('PRAGMA integrity_check').all().map(x=>x.integrity_check),['ok']);assert.equal(restored.prepare('PRAGMA foreign_key_check').all().length,0);
 assert.equal(restored.prepare('SELECT count(*) n FROM gmail_message_metadata').get().n,0);restored.close();
});
