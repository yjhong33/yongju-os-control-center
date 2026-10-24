// Actual Drizzle migrator against local, in-memory D1. No credentials or remote DB.
import { createRequire } from "node:module";
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { drizzle } from "drizzle-orm/d1";
import { migrate } from "drizzle-orm/d1/migrator";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { createLifeDataStore } from "../lib/life/life-data-store.mjs";
const require = createRequire(import.meta.url);
const { Miniflare } = createRequire(require.resolve("wrangler/package.json"))("miniflare");
const folder = fileURLToPath(new URL("../drizzle", import.meta.url));
const journal = JSON.parse(readFileSync(join(folder, "meta/_journal.json"), "utf8"));
const migrations = readMigrationFiles({ migrationsFolder: folder });
assert.equal(journal.entries.length, 7);
assert.deepEqual(journal.entries.map(x => x.idx), [0, 1, 2, 3, 4, 5, 6]);
assert.ok(journal.entries.every((x, i, all) => i === 0 || x.when > all[i - 1].when));

const prefix = mkdtempSync(join(tmpdir(), "yongju-migration-prefix-"));
try {
  for (const startCount of [0, 5, 6]) {
    const mf = new Miniflare({ modules: true, script: 'export default { fetch() { return new Response("local test"); } }', compatibilityDate: "2026-05-15", d1Databases: ["DB"] });
    try {
      const binding = await mf.getD1Database("DB");
      const db = drizzle(binding);
      if (startCount) {
        mkdirSync(join(prefix, "meta"), { recursive: true });
        writeFileSync(join(prefix, "meta/_journal.json"), JSON.stringify({ ...journal, entries: journal.entries.slice(0, startCount) }));
        for (const { tag } of journal.entries.slice(0, startCount)) writeFileSync(join(prefix, `${tag}.sql`), readFileSync(join(folder, `${tag}.sql`)));
        await migrate(db, { migrationsFolder: prefix });
        await binding.prepare("INSERT INTO life_goals (id,user_id,title,status,created_at,updated_at) VALUES ('g','owner','goal','active','now','now')").run();
        await binding.prepare("INSERT INTO life_projects (id,user_id,goal_id,title,status,created_at,updated_at) VALUES ('p','owner','g','project','active','now','now')").run();
        await binding.prepare("INSERT INTO life_journal_entries (id,user_id,occurred_at,title,body,goal_id,project_id,source_type,created_at) VALUES ('existing','owner','2026-10-05','note','preserve','g','p','user_entry','now')").run();
        if (startCount === 6) await binding.prepare("INSERT INTO library_items (id,user_id,kind,title,source_service,dedupe_key,received_on,body,created_at,updated_at) VALUES ('existing-library','owner','other','source','manual','key','2026-10-05','original','now','now')").run();
      }
      const beforeNotes = startCount ? await binding.prepare("SELECT * FROM life_journal_entries").first() : null;
      const beforeLibrary = startCount === 6 ? await binding.prepare("SELECT * FROM library_items").first() : null;
      await migrate(db, { migrationsFolder: folder });
      const history = (await binding.prepare("SELECT hash, created_at FROM __drizzle_migrations ORDER BY created_at").all()).results;
      assert.deepEqual(history.map(x => Number(x.created_at)), migrations.map(x => x.folderMillis));
      assert.deepEqual(history.map(x => x.hash), migrations.map(x => x.hash));
      if (beforeNotes) assert.deepEqual(await binding.prepare("SELECT * FROM life_journal_entries WHERE id='existing'").first(), { ...beforeNotes, archived_at: null });
      if (beforeLibrary) assert.deepEqual(await binding.prepare("SELECT * FROM library_items WHERE id='existing-library'").first(), beforeLibrary);
      const schemaBefore = (await binding.prepare("SELECT name, sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY name").all()).results;
      await migrate(db, { migrationsFolder: folder });
      assert.deepEqual((await binding.prepare("SELECT hash, created_at FROM __drizzle_migrations ORDER BY created_at").all()).results, history);
      assert.deepEqual((await binding.prepare("SELECT name, sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY name").all()).results, schemaBefore);
      const store = createLifeDataStore(binding);
      await store.createJournal({ id: "local-note", userId: "local-owner", input: { title: "local", body: "preserve", occurredAt: "2026-10-05", goalId: null, projectId: null }, now: "2026-10-05T00:00:00.000Z" });
      const archivedAt = "2026-10-05T01:00:00.000Z";
      assert.equal((await store.archiveJournal({ id: "local-note", userId: "local-owner", now: archivedAt })).archivedAt, archivedAt);
      assert.equal((await store.archiveJournal({ id: "local-note", userId: "local-owner", now: "2026-10-05T02:00:00.000Z" })).archivedAt, archivedAt);
      assert.equal(await store.restoreJournal({ id: "local-note", userId: "foreign-owner" }), null);
      assert.equal((await store.listByUser("local-owner")).journal.length, 0);
      assert.equal((await store.listArchivedJournal({ userId: "local-owner" })).items.length, 1);
      await assert.rejects(store.updateJournal({ id: "local-note", userId: "local-owner", input: {} }), /STATE_CONFLICT/);
      assert.equal((await store.restoreJournal({ id: "local-note", userId: "local-owner" })).archivedAt, null);
      assert.equal((await store.listByUser("local-owner")).journal[0].body, "preserve");
      await store.archiveJournal({ id: "local-note", userId: "local-owner", now: archivedAt });
      const allNotes = (await binding.prepare("SELECT * FROM life_journal_entries ORDER BY id").all()).results;
      const allLibrary = (await binding.prepare("SELECT * FROM library_items ORDER BY id").all()).results;
      // Only the archive rollback is exercised. Task 29 DROP TABLE rollback is never loaded.
      for (const sql of readFileSync(new URL("../db/rollback/0006_journal_archive.sql", import.meta.url), "utf8").replace(/^--.*$/gm, "").split(";").filter(x => x.trim())) await binding.prepare(sql).run();
      assert.deepEqual((await binding.prepare("SELECT * FROM life_journal_entries ORDER BY id").all()).results, allNotes.map(({ archived_at, ...row }) => row));
      assert.deepEqual((await binding.prepare("SELECT * FROM library_items ORDER BY id").all()).results, allLibrary);
      console.log(`Local D1 start=${startCount === 0 ? "empty" : `000${startCount - 1}`} -> 0006: actual migrator first/repeat, ordered history, data preservation, archive/restore and archive rollback passed.`);
    } finally { await mf.dispose(); }
  }
} finally { rmSync(prefix, { recursive: true, force: true }); }
