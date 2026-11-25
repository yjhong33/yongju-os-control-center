import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const j=JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json',import.meta.url)));
const apply=(db,e)=>db.exec(readFileSync(new URL('../drizzle/'+e.tag+'.sql',import.meta.url),'utf8').replaceAll('--> statement-breakpoint',''));
for(const initial of [5,7])test('SQLite '+(initial-1)+' baseline upgrade preserves values, relationship and prior indexes',()=>{const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');j.entries.slice(0,initial).forEach(e=>apply(db,e));db.exec("INSERT INTO life_goals VALUES('g','u',NULL,'goal',NULL,NULL,'active','1','2'); INSERT INTO life_projects VALUES('p','u','g','project','body','active','1','2');");const before=db.prepare('SELECT * FROM life_projects').get(),indexes=db.prepare("SELECT name,sql FROM sqlite_schema WHERE type='index' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();assert.equal(db.prepare('SELECT count(*) n FROM (SELECT user_id,id FROM life_projects GROUP BY user_id,id HAVING count(*)>1)').get().n,0);j.entries.slice(initial).forEach(e=>apply(db,e));assert.deepEqual(db.prepare('SELECT '+Object.keys(before).join(',')+' FROM life_projects').get(),before);assert.equal(db.prepare('SELECT next_action,planned_on FROM life_projects').get().next_action,null);for(const index of indexes)assert.deepEqual(db.prepare('SELECT name,sql FROM sqlite_schema WHERE name=?').get(index.name),index);db.exec("INSERT INTO notion_targets(user_id,id,object_id,object_type) VALUES('u','t','source','data_source')");assert.throws(()=>db.exec("INSERT INTO notion_item_links(user_id,id,target_id,page_id,project_id) VALUES('other','i','t','page','p')"),/FOREIGN KEY/);assert.deepEqual(db.prepare('SELECT '+Object.keys(before).join(',')+' FROM life_projects').get(),before);assert.equal(db.prepare('SELECT next_action,planned_on FROM life_projects').get().next_action,null);assert.equal(db.prepare('SELECT count(*) n FROM notion_item_links').get().n,0);const sql=j.entries.slice(7).map(({tag}) => {
  const migration = readFileSync(new URL('../drizzle/'+tag+'.sql',import.meta.url),'utf8');
  if (tag === '0036_gmail_attention_read_budget') {
    // Only derived-cache maintenance deletes are allowed; source ledgers remain protected.
    assert.doesNotMatch(migration, /DELETE FROM gmail_attention_messages|DROP TABLE|ALTER TABLE.*DROP/i);
    return migration.replace(/DELETE FROM gmail_attention_(?:heads|counts)[^;]*;/g, '');
  }
  // This specific table replacement is covered by the Gmail migration round-trip test.
  return tag === '0032_gmail_attention_promotions'
    ? migration.replace(/^DROP TABLE gmail_attention_messages;$/m, '')
    : migration;
}).join('\n');
assert.doesNotMatch(sql,/DROP TABLE|DELETE FROM|ALTER TABLE.*DROP/i);db.close();});

test('0014 upgrades a populated 0013 schema without changing existing project, note or AI relations', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys=ON');
  j.entries.slice(0, 14).forEach(entry => apply(db, entry));
  db.exec(`
    INSERT INTO life_goals(id,user_id,domain_id,title,description,target_date,status,created_at,updated_at)
      VALUES('goal-13','owner-13',NULL,'합성 목표','보존 설명','2030-01-01','active','t1','t2');
    INSERT INTO life_projects(id,user_id,goal_id,title,description,status,created_at,updated_at,next_action,planned_on,pinned)
      VALUES('project-13','owner-13','goal-13','합성 프로젝트','보존 본문','active','t1','t3','원래 행동','2030-02-01',1);
    INSERT INTO life_journal_entries(id,user_id,occurred_at,title,body,goal_id,project_id,source_type,created_at,archived_at)
      VALUES('note-13','owner-13','2026-10-01','합성 메모','보존 메모 본문','goal-13','project-13','user_entry','t4',NULL);
    INSERT INTO ai_requests(id,user_id,request_text,desired_output,requested_role,goal_id,project_id,status,created_at,updated_at)
      VALUES('ai-13','owner-13','보존 요청','보존 결과','assistant','goal-13','project-13','waiting_for_runtime','t5','t6');
  `);
  const before = Object.fromEntries(['life_goals','life_projects','life_journal_entries','ai_requests'].map(table => [table, db.prepare(`SELECT * FROM ${table} ORDER BY id`).all()]));
  apply(db, j.entries[14]);
  assert.deepEqual(Object.fromEntries(Object.keys(before).map(table => [table, db.prepare(`SELECT ${Object.keys(before[table][0]).join(',')} FROM ${table} ORDER BY id`).all()])), before);
  assert.equal(db.prepare('SELECT planned_on,target_date,archived_at FROM life_projects WHERE id=?').get('project-13').planned_on, '2030-02-01');
  assert.equal(db.prepare('SELECT archived_at FROM life_projects WHERE id=?').get('project-13').archived_at, null);
  assert.equal(db.prepare('SELECT archived_at FROM life_goals WHERE id=?').get('goal-13').archived_at, null);
  assert.equal(db.prepare('SELECT count(*) AS n FROM project_steps').get().n, 0);
  assert.doesNotMatch(readFileSync(new URL('../drizzle/0014_project_steps_execution.sql', import.meta.url), 'utf8'), /DROP TABLE|DELETE FROM|ALTER TABLE.*DROP/i);
  db.close();
});
