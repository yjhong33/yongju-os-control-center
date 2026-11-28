import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createD1NotionSnapshotStore } from "../lib/notion/notion-snapshot-store.mjs";
import { readNotionSnapshot, resetNotionReadStateForTests } from "../lib/notion/notion-read-adapter.mjs";
import { applySqlFile, createMigratedD1 } from "./d1-test-helper.mjs";

const successAt = "2026-09-28T00:00:00.000Z";

function project() {
  return {
    id: "YQ-20",
    name: "YONGJU OS Control Center 구축",
    status: "In progress",
    priority: "긴급",
    owner: "AI 비서실장",
    nextAction: "복구 drill 검증",
    evidence: "등록됨",
    updatedAt: "2026-09-27T23:00:00.000Z",
  };
}

function snapshot(at = successAt) {
  return {
    source: "notion_live",
    connection: { status: "connected", checkedAt: at, lastSuccessAt: at, message: "live" },
    projects: [project()],
    approvals: [],
  };
}

function notionPage() {
  return {
    last_edited_time: "2026-09-27T23:00:00.000Z",
    properties: {
      "Quest ID": { unique_id: { prefix: "YQ", number: 20 } },
      Quest: { title: [{ plain_text: "YONGJU OS Control Center 구축" }] },
      Status: { status: { name: "In progress" } },
      Priority: { select: { name: "긴급" } },
      Owner: { select: { name: "AI 비서실장" } },
      "Next Quest": { rich_text: [{ plain_text: "복구 drill 검증" }] },
      Evidence: { url: "https://example.invalid/private-evidence" },
      Updated: { last_edited_time: "2026-09-27T23:00:00.000Z" },
    },
  };
}

function response(status, payload = {}) {
  return { status, ok: status >= 200 && status < 300, json: async () => payload };
}

test.afterEach(() => resetNotionReadStateForTests());

test("observes an empty migrated database without reading Quest content", async () => {
  const { binding } = createMigratedD1();
  const health = await createD1NotionSnapshotStore(binding).observe(successAt);
  assert.deepEqual(health, {
    available: true,
    status: "empty",
    schemaVersion: null,
    lastStoredAt: null,
    lastAttemptAt: null,
    lastFailure: null,
  });
  assert.doesNotMatch(JSON.stringify(health), /Quest|Evidence|Authorization|secret|source-id/);
});

test("separates available, stale and expired persistence states", async () => {
  const { binding } = createMigratedD1();
  const store = createD1NotionSnapshotStore(binding);
  await store.recordSuccess(snapshot());
  assert.equal((await store.observe(successAt)).status, "available");

  await store.recordFailure({
    checkedAt: "2026-09-28T01:00:00.000Z",
    failure: "timeout",
    lastSuccessAt: successAt,
  });
  const stale = await store.observe("2026-09-28T01:00:00.000Z");
  assert.equal(stale.status, "stale");
  assert.equal(stale.lastFailure, "timeout");
  assert.equal(stale.schemaVersion, 1);

  const expired = await store.observe("2026-09-29T00:00:00.001Z");
  assert.equal(expired.status, "expired");
});

test("isolates an unsupported snapshot schema version", async () => {
  const { sqlite, binding } = createMigratedD1();
  const store = createD1NotionSnapshotStore(binding);
  await store.recordSuccess(snapshot());
  sqlite.prepare("UPDATE notion_snapshot SET schema_version = 99 WHERE scope = ?").run("core-quests");

  const health = await store.observe(successAt);
  assert.equal(health.status, "schema_mismatch");
  assert.equal(health.schemaVersion, 99);
  await assert.rejects(() => store.load(), /Unsupported snapshot schema/);
});

test("quarantines corrupt snapshot JSON while preserving the live failure state", async () => {
  const { sqlite, binding } = createMigratedD1();
  sqlite.prepare(`
    INSERT INTO notion_snapshot
      (scope, schema_version, snapshot_json, content_hash, success_at, expires_at, retained_until)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    "core-quests", 1, "private-corrupt-payload", "hash", successAt,
    "2026-09-29T00:00:00.000Z", "2026-10-05T00:00:00.000Z",
  );
  const result = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source-id",
    persistence: createD1NotionSnapshotStore(binding),
    now: () => "2026-09-28T01:00:00.000Z",
    fetchImpl: async () => response(403),
  });
  assert.equal(result.connection.status, "permission_error");
  assert.equal(result.persistence.status, "unavailable");
  assert.deepEqual(result.projects, []);
  assert.doesNotMatch(JSON.stringify(result), /private-corrupt-payload|secret|source-id/);
});

test("keeps live connected when persistence observation fails", async () => {
  const failing = {
    load: async () => { throw new Error("private storage detail"); },
    cleanup: async () => { throw new Error("private storage detail"); },
    recordSuccess: async () => { throw new Error("private storage detail"); },
    observe: async () => { throw new Error("private storage detail"); },
  };
  const result = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source-id",
    persistence: failing,
    now: () => successAt,
    fetchImpl: async () => response(200, { results: [notionPage()] }),
  });
  assert.equal(result.connection.status, "connected");
  assert.equal(result.persistence.status, "unavailable");
  assert.equal(result.persistence.available, false);
  assert.doesNotMatch(JSON.stringify(result), /private storage detail|example\.invalid|secret|source-id/);
});

test("repairs a corrupt older snapshot only after a live success", async () => {
  const { sqlite, binding } = createMigratedD1();
  sqlite.prepare(`
    INSERT INTO notion_snapshot
      (scope, schema_version, snapshot_json, content_hash, success_at, expires_at, retained_until)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    "core-quests", 1, "corrupt", "hash", "2026-09-27T22:00:00.000Z",
    "2026-09-28T22:00:00.000Z", "2026-10-04T22:00:00.000Z",
  );
  const persistence = createD1NotionSnapshotStore(binding);
  const result = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source-id",
    persistence,
    now: () => successAt,
    fetchImpl: async () => response(200, { results: [notionPage()] }),
  });
  assert.equal(result.connection.status, "connected");
  assert.equal(result.persistence.status, "unavailable");
  const restored = await persistence.load();
  assert.equal(restored.projects[0].id, "YQ-20");
});

test("keeps destructive rollback isolated to an explicit local drill database", () => {
  const control = createMigratedD1();
  const drill = createMigratedD1();
  applySqlFile(drill.sqlite, new URL("../db/rollback/0000_notion_snapshot.sql", import.meta.url));

  const countTables = (sqlite) => sqlite.prepare(`
    SELECT count(*) AS count FROM sqlite_schema
    WHERE type = 'table' AND name IN ('notion_read_state', 'notion_snapshot')
  `).get().count;
  assert.equal(countTables(drill.sqlite), 0);
  assert.equal(countTables(control.sqlite), 2);

  const rollback = readFileSync(new URL("../db/rollback/0000_notion_snapshot.sql", import.meta.url), "utf8");
  assert.match(rollback, /Destructive rollback/);
});

test("keeps existing migrations first and appends new workflow migrations without rewriting history", () => {
  const journal = JSON.parse(readFileSync(new URL("../drizzle/meta/_journal.json", import.meta.url), "utf8"));
  assert.deepEqual(journal.entries.map(({ tag }) => tag), [
    "0000_steep_millenium_guard",
    "0001_material_mysterio",
    "0002_robust_colossus",
    "0003_freezing_black_panther",
    "0004_free_madame_masque",
    "0005_marvelous_ares",
    "0006_journal_archive",
    "0007_notion_registry",
    "0008_notion_coordination",
    "0009_notion_outbox",
    "0010_notion_app_api_evidence",
    "0011_project_execution_weekly",
    "0012_personal_integrations",
    "0013_weekly_insight_relations",
    "0014_project_steps_execution",
    "0015_record_provenance",
    "0016_confirmed_trial_provenance",
    "0017_ux_03_gmail_project_links",
    "0018_ux_03_gmail_sync_cursor",
    "0019_ux_04_project_workspaces",
    "0020_ux_04_patent_workspace_profile",
    "0021_ux_06_gmail_refresh_leases",
    "0022_ux_08_lam_reviews",
    "0023_ux_09_mail_metadata",
    "0024_ux_18_account_display_settings",
    "0025_mail_confirmation",
    "0026_personal_os",
    "0027_gmail_attention_inbox",
    "0028_gmail_attention_history_cursor",
    "0029_personal_os_weekly_reflections",
    "0030_nappy_mole_man",
    "0031_lush_jocasta",
    "0032_gmail_attention_promotions",
    "0033_calendar_event_checks",
    "0034_weather_daily",
    "0035_thirty_days_item_schedules",
    "0036_projects_v2",
    "0037_project_delete",
    "0038_thirty_days_misses",
    "0039_calendar_local_events",
  ]);
  assert.deepEqual(journal.entries.map(({ idx }) => idx), Array.from({ length: 40 }, (_, index) => index));
});
