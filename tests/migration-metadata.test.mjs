import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applySqlFile, createMigratedD1 } from "./d1-test-helper.mjs";

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
test("migration metadata is sequential and final snapshot matches the fully migrated schema", () => {
  const journal = read("../drizzle/meta/_journal.json");
  const snapshots = journal.entries.map(({ idx }) => read(`../drizzle/meta/${String(idx).padStart(4, "0")}_snapshot.json`));
  assert.deepEqual(journal.entries.map(x => x.idx), Array.from({length:journal.entries.length},(_,i)=>i));
  assert.equal(journal.entries[5].tag, "0005_marvelous_ares");
  assert.equal(journal.entries[6].tag, "0006_journal_archive");
  assert.equal(snapshots[5].id, "0078ca01-a873-4ed2-b7a7-44ab4a475d56");
  for (let i = 1; i < snapshots.length; i++) {
    assert.equal(snapshots[i].prevId, snapshots[i - 1].id);
    assert.ok(journal.entries[i].when > journal.entries[i - 1].when);
  }
  assert.ok(snapshots[5].tables.library_items);
  assert.ok(!snapshots[5].tables.life_journal_entries.columns.archived_at);
  const last = snapshots.at(-1);
  assert.ok(last.tables.library_items);
  assert.ok(last.tables.life_journal_entries.columns.archived_at);
  const { sqlite } = createMigratedD1();
  for (const { tag } of journal.entries.slice(1)) applySqlFile(sqlite, new URL(`../drizzle/${tag}.sql`, import.meta.url));
  assert.deepEqual(sqlite.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(x => x.name), Object.keys(last.tables).sort());
  for (const [name, table] of Object.entries(last.tables)) {
    const columns = sqlite.prepare(`PRAGMA table_info('${name}')`).all();
    assert.deepEqual(columns.map(x => x.name).sort(), Object.keys(table.columns).sort());
    for (const column of columns) {
      const expected = table.columns[column.name];
      assert.equal(column.type.toLowerCase(), expected.type);
      assert.equal(Boolean(column.notnull), expected.notNull);
      assert.equal(Boolean(column.pk), expected.primaryKey || Object.values(table.compositePrimaryKeys ?? {}).some(k => k.columns.includes(column.name)));
    }
    const indexes = sqlite.prepare(`PRAGMA index_list('${name}')`).all().filter(x => x.origin === "c");
    assert.deepEqual(indexes.map(x => x.name).sort(), Object.keys(table.indexes).sort());
    for (const index of indexes) {
      const expected = table.indexes[index.name];
      assert.equal(Boolean(index.unique), expected.isUnique);
      const expectedColumns = expected.columns.map(column => column.replaceAll('"', '').split(/\s+/)[0]);
      assert.deepEqual(sqlite.prepare(`PRAGMA index_info('${index.name}')`).all().map(x => x.name), expectedColumns);
      if (expected.columns.some(column => /COLLATE NOCASE/i.test(column))) {
        assert.ok(sqlite.prepare(`PRAGMA index_xinfo('${index.name}')`).all().some(column => column.name && column.coll === 'NOCASE'));
      }
    }
  }
});
