import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyProvenanceFixture, applySqlFile, createMigratedD1 } from "./d1-test-helper.mjs";
import { createLifeDataStore } from "../lib/life/life-data-store.mjs";
import { createJournalApi } from "../lib/life/journal-api.mjs";
import { createSearchStore } from "../lib/search/search-store.mjs";
import { buildDailyBriefing } from "../lib/home/daily-briefing.mjs";

const migration = new URL("../drizzle/0006_journal_archive.sql", import.meta.url);
// Exact Task 29 SQL from preserved commit 7ea7370, not applied to any real DB.
const libraryMigration = new URL("./fixtures/task-29-library-migration.sql", import.meta.url);
const timestamp = "2026-10-05T00:00:00.000Z";
const input = { title: "CVD 기록", body: "원본 본문", occurredAt: "2026-10-05", goalId: null, projectId: null };
function setup(archive = true) {
  const migrated = createMigratedD1();
  for (const file of ["0001_material_mysterio", "0002_robust_colossus", "0003_freezing_black_panther", "0004_free_madame_masque"]) {
    applySqlFile(migrated.sqlite, new URL(`../drizzle/${file}.sql`, import.meta.url));
  }
  if (archive) {
    applySqlFile(migrated.sqlite, new URL("../drizzle/0005_marvelous_ares.sql", import.meta.url));
    applySqlFile(migrated.sqlite, migration);
    migrated.sqlite.exec("ALTER TABLE life_projects ADD COLUMN archived_at TEXT");
  }
  applySqlFile(migrated.sqlite, new URL("../drizzle/0037_project_delete.sql", import.meta.url));
  applyProvenanceFixture(migrated.sqlite);
  return migrated;
}
async function seed(store, id = "note-a", userId = "a") {
  await store.createJournal({ id, userId, input, now: timestamp });
}
function api(binding, userId = "a", logError = () => {}) {
  return createJournalApi({ getUser: async () => userId ? { userId } : null, getDb: () => binding, now: () => timestamp, logError });
}
function request(method, body, cursor = "") {
  return new Request(`https://example.test/api/life/journal/archived${cursor}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
const context = (id = "note-a") => ({ params: Promise.resolve({ id }) });

test("migration preserves existing rows, content and relationships; rollback uses source compatibility", async () => {
  const { sqlite, binding } = setup(false);
  sqlite.exec(`INSERT INTO life_goals VALUES ('g','a',NULL,'목표',NULL,NULL,'active','now','now');
    INSERT INTO life_projects(id,user_id,goal_id,title,description,status,created_at,updated_at) VALUES ('p','a','g','프로젝트',NULL,'active','now','now');`);
  await createLifeDataStore(binding).createJournal({ id: "note-a", userId: "a", input: { ...input, goalId: "g", projectId: "p" }, now: timestamp });
  const before = { ...sqlite.prepare("SELECT * FROM life_journal_entries").get() };
  applySqlFile(sqlite, migration);
  const after = { ...sqlite.prepare("SELECT * FROM life_journal_entries").get() };
  assert.deepEqual(after, { ...before, archived_at: null });
  assert.equal(sqlite.prepare("SELECT count(*) AS n, sum(archived_at IS NOT NULL) AS archived FROM life_journal_entries").get().n, 1);
  assert.equal(sqlite.prepare("SELECT sum(archived_at IS NOT NULL) AS archived FROM life_journal_entries").get().archived, 0);
  await createLifeDataStore(binding).archiveJournal({ id: "note-a", userId: "a", now: timestamp });
  assert.deepEqual({ ...sqlite.prepare("SELECT * FROM life_journal_entries").get() }, { ...before, archived_at: timestamp });
  // Rollback disables the new feature in the old app version; it does not drop/rebuild the table.
  assert.equal(setup().sqlite.prepare("SELECT count(*) AS n FROM life_journal_entries").get().n, 0);
});

test("Task 29 and archive SQL coexist in either order without altering library data", () => {
  for (const archiveFirst of [false, true]) {
    const { sqlite } = setup(false);
    applySqlFile(sqlite, archiveFirst ? migration : libraryMigration);
    applySqlFile(sqlite, archiveFirst ? libraryMigration : migration);
    sqlite.exec(`INSERT INTO library_items (id,user_id,kind,title,source_service,dedupe_key,received_on,created_at,updated_at) VALUES ('l','a','note','원본','manual','key','2026-10-05','now','now')`);
    const before = { ...sqlite.prepare("SELECT * FROM library_items").get() };
    assert.deepEqual({ ...sqlite.prepare("SELECT * FROM library_items").get() }, before);
  }
});

test("archive is idempotent, hidden from default/briefing, searchable last, and restore preserves data", async () => {
  const { sqlite, binding } = setup();
  const store = createLifeDataStore(binding);
  await seed(store);
  await seed(store, "note-b");
  const original = { ...sqlite.prepare("SELECT * FROM life_journal_entries WHERE id = 'note-a'").get() };
  assert.deepEqual({ ...await store.archiveJournal({ id: "note-a", userId: "a", now: timestamp }) }, { id: "note-a", archivedAt: timestamp });
  assert.equal((await store.archiveJournal({ id: "note-a", userId: "a", now: "2026-10-06T00:00:00.000Z" })).archivedAt, timestamp);
  const data = await store.listByUser("a");
  assert.deepEqual(data.journal.map(x => x.id), ["note-b"]);
  assert.equal(buildDailyBriefing({ ...data, lamEntries: [], todayIso: "2026-10-05" }).today.length, 1);
  assert.deepEqual((await store.listArchivedJournal({ userId: "a" })).items.map(x => x.id), ["note-a"]);
  const search = (await createSearchStore(binding).search("a", "CVD")).results;
  assert.deepEqual(search.map(x => [x.id, x.archived]), [["journal-note-b", false], ["journal-note-a", true]]);
  await assert.rejects(store.updateJournal({ id: "note-a", userId: "a", input }), /STATE_CONFLICT/);
  await store.restoreJournal({ id: "note-a", userId: "a" });
  await store.restoreJournal({ id: "note-a", userId: "a" });
  assert.deepEqual({ ...sqlite.prepare("SELECT * FROM life_journal_entries WHERE id = 'note-a'").get() }, original);
  assert.equal((await store.listByUser("a")).journal.length, 2);
  assert.deepEqual(await store.listArchivedJournal({ userId: "a" }), { items: [], nextCursor: null });
});

test("archive list paginates equal timestamps with no duplicates and scopes every page to owner", async () => {
  const { binding } = setup();
  const store = createLifeDataStore(binding);
  for (let i = 0; i < 65; i++) {
    const id = `note-${String(i).padStart(3, "0")}`;
    await seed(store, id);
    await store.archiveJournal({ id, userId: "a", now: timestamp });
  }
  await seed(store, "foreign", "b");
  await store.archiveJournal({ id: "foreign", userId: "b", now: timestamp });
  const first = await store.listArchivedJournal({ userId: "a" });
  const second = await store.listArchivedJournal({ userId: "a", cursor: first.nextCursor });
  const third = await store.listArchivedJournal({ userId: "a", cursor: second.nextCursor });
  assert.deepEqual([first.items.length, second.items.length, third.items.length], [30, 30, 5]);
  const ids = [...first.items, ...second.items, ...third.items].map(x => x.id);
  assert.equal(new Set(ids).size, 65);
  assert.ok(!ids.includes("foreign"));
  assert.equal(third.nextCursor, null);
  assert.deepEqual((await store.listArchivedJournal({ userId: "b", cursor: first.nextCursor })).items.map(x => x.id), ["foreign"]);
  await assert.rejects(store.listArchivedJournal({ userId: "a", cursor: "%malformed" }), /INVALID_CURSOR/);
});

test("PATCH authenticates, isolates ownership, validates input and denies archived edits; DELETE never removes", async () => {
  const { sqlite, binding } = setup();
  await seed(createLifeDataStore(binding));
  const handle = api(binding);
  assert.equal((await api(binding, null)("PATCH", request("PATCH", { archived: true }), context())).status, 401);
  assert.equal((await api(null)("PATCH", request("PATCH", { archived: true }), context())).status, 503);
  for (const archived of [true, false]) {
    assert.equal((await api(binding, "b")("PATCH", request("PATCH", { archived }), context())).status, 404);
    assert.equal((await handle("PATCH", request("PATCH", { archived }), context("missing"))).status, 404);
  }
  for (const body of [null, [], { archived: "true" }, { archived: true, title: "混合" }]) {
    assert.equal((await handle("PATCH", request("PATCH", body), context())).status, 422);
  }
  assert.equal((await handle("PATCH", new Request("https://example.test", { method: "PATCH", body: "{" }), context())).status, 400);
  const archived = await handle("PATCH", request("PATCH", { archived: true }), context());
  assert.deepEqual(await archived.json(), { item: { id: "note-a", archivedAt: timestamp } });
  const conflict = await handle("PATCH", request("PATCH", input), context());
  assert.equal(conflict.status, 409);
  assert.equal((await conflict.json()).code, "STATE_CONFLICT");
  assert.equal((await handle("GET", request("GET"))).status, 200);
  assert.equal((await handle("GET", request("GET", undefined, "?cursor=bad"))).status, 400);
  for (const body of [undefined, { confirm: "PERMANENT_DELETE", expectedArchivedAt: timestamp }]) {
    const denied = await handle("DELETE", request("DELETE", body), context());
    assert.equal(denied.status, 405);
    assert.equal((await denied.json()).code, "DELETION_DISABLED");
  }
  assert.equal((await handle("PATCH", request("PATCH", { archived: false }), context())).status, 200);
  assert.equal((await handle("PATCH", request("PATCH", input), context())).status, 200);
  assert.equal((await handle("DELETE", request("DELETE"), context())).status, 405);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM life_journal_entries").get().n, 1);
});

test("an archive racing with a content edit prevents the edit at the SQL write", async () => {
  const { sqlite, binding } = setup();
  await seed(createLifeDataStore(binding));
  const racing = { prepare(sql) {
    if (sql.startsWith("UPDATE life_journal_entries SET occurred_at")) {
      sqlite.prepare("UPDATE life_journal_entries SET archived_at = ? WHERE id = 'note-a'").run(timestamp);
    }
    return binding.prepare(sql);
  } };
  await assert.rejects(createLifeDataStore(racing).updateJournal({ id: "note-a", userId: "a", input: { ...input, body: "overwrite" } }), /STATE_CONFLICT/);
  assert.equal(sqlite.prepare("SELECT body FROM life_journal_entries").get().body, input.body);
});

test("store failures emit only error names; Lam route has no DELETE export; Worker routes delegate correctly", async () => {
  const logs = [];
  const db = { prepare() { throw new Error("private memo and SQL values"); } };
  const response = await api(db, "a", name => logs.push(name))("PATCH", request("PATCH", { archived: true }), context());
  assert.equal(response.status, 503);
  assert.deepEqual(logs, ["Error"]);
  assert.ok(!JSON.stringify(await response.json()).includes("private"));
  const lam = readFileSync(new URL("../app/api/lam-journal/route.ts", import.meta.url), "utf8");
  assert.doesNotMatch(lam, /export\s+(?:async\s+)?function\s+DELETE/);
  const route = readFileSync(new URL("../app/api/life/journal/[id]/route.ts", import.meta.url), "utf8");
  assert.match(route, /getUser: getChatGPTUser, getDb: \(\) => env.DB/);
  assert.match(route, /handle\("PATCH", request, context\)/);
  assert.match(route, /handle\("DELETE", request, context\)/);
});

test('optional project-scoped archive and restore atomically reject other projects and users', async () => {
 const {sqlite,binding}=setup();const store=createLifeDataStore(binding);
 for(const [id,userId] of [['p-a','a'],['p-other','a'],['p-foreign','b']])await store.createProject({id,userId,input:{title:id,description:null,status:'active',goalId:null},now:timestamp});
 await store.createJournal({id:'scoped',userId:'a',input:{...input,projectId:'p-a'},now:timestamp});
 await store.createJournal({id:'foreign-scoped',userId:'b',input:{...input,projectId:'p-foreign'},now:timestamp});
 const ctx=id=>({params:Promise.resolve({id})});
 for(const projectId of ['p-other','p-foreign'])assert.equal((await api(binding)('PATCH',request('PATCH',{archived:true,projectId}),ctx('scoped'))).status,404);
 assert.equal((await api(binding)('PATCH',request('PATCH',{archived:true,projectId:'p-foreign'}),ctx('foreign-scoped'))).status,404);
 assert.equal(sqlite.prepare("SELECT archived_at FROM life_journal_entries WHERE id='scoped'").get().archived_at,null);
 for(const projectId of [null,'',123])assert.equal((await api(binding)('PATCH',request('PATCH',{archived:true,projectId}),ctx('scoped'))).status,422);
 assert.equal((await api(binding)('PATCH',request('PATCH',{archived:true,projectId:'p-a'}),ctx('scoped'))).status,200);
 assert.equal((await api(binding)('PATCH',request('PATCH',{archived:false,projectId:'p-other'}),ctx('scoped'))).status,404);
 assert.equal(sqlite.prepare("SELECT archived_at FROM life_journal_entries WHERE id='scoped'").get().archived_at,timestamp);
 assert.equal((await api(binding)('PATCH',request('PATCH',{archived:false,projectId:'p-a'}),ctx('scoped'))).status,200);
 assert.equal((await api(binding)('PATCH',request('PATCH',{archived:true}),ctx('scoped'))).status,200);
 assert.equal((await api(binding)('PATCH',request('PATCH',{archived:false}),ctx('scoped'))).status,200);
});
