import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createMigratedD1, applySqlFile } from "./d1-test-helper.mjs";

test("migration creates only the bounded snapshot and read-state tables", () => {
  const { sqlite } = createMigratedD1();
  const tables = sqlite.prepare(`
    SELECT name FROM sqlite_schema
    WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
    ORDER BY name
  `).all().map(({ name }) => name);
  assert.deepEqual(tables, ["notion_read_state", "notion_snapshot"]);
});

test("rollback removes both additive tables", () => {
  const { sqlite } = createMigratedD1();
  applySqlFile(sqlite, new URL("../db/rollback/0000_notion_snapshot.sql", import.meta.url));
  const tables = sqlite.prepare(`
    SELECT name FROM sqlite_schema
    WHERE type = 'table' AND name IN ('notion_read_state', 'notion_snapshot')
  `).all();
  assert.deepEqual(tables, []);
});

test("migration and rollback scripts contain no credential or Notion payload markers", () => {
  const scripts = [
    readFileSync(new URL("../drizzle/0000_steep_millenium_guard.sql", import.meta.url), "utf8"),
    readFileSync(new URL("../db/rollback/0000_notion_snapshot.sql", import.meta.url), "utf8"),
  ].join("\n");
  assert.doesNotMatch(scripts, /NOTION_API_TOKEN|NOTION_DATA_SOURCE_ID|Authorization|Evidence URL|api\.notion\.com/i);
});
