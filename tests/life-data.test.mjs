import test from "node:test";
import assert from "node:assert/strict";
import { applyProvenanceFixture, applySqlFile, createMigratedD1 } from "./d1-test-helper.mjs";
import { createLifeDataStore, validateLifeInput } from "../lib/life/life-data-store.mjs";

function createLifeDb() {
  const migrated = createMigratedD1();
  applySqlFile(migrated.sqlite, new URL("../drizzle/0001_material_mysterio.sql", import.meta.url));
  applySqlFile(migrated.sqlite, new URL("../drizzle/0002_robust_colossus.sql", import.meta.url));
  applySqlFile(migrated.sqlite, new URL("../drizzle/0006_journal_archive.sql", import.meta.url));
  migrated.sqlite.exec("ALTER TABLE life_goals ADD COLUMN archived_at TEXT; ALTER TABLE life_projects ADD COLUMN archived_at TEXT; ALTER TABLE life_projects ADD COLUMN next_action TEXT; ALTER TABLE life_projects ADD COLUMN planned_on TEXT; ALTER TABLE life_projects ADD COLUMN target_date TEXT;");
  applySqlFile(migrated.sqlite, new URL("../drizzle/0037_project_delete.sql", import.meta.url));
  applyProvenanceFixture(migrated.sqlite);
  return migrated;
}

test("validates dates, required text, and entity types", () => {
  assert.equal(validateLifeInput({ type: "domain", name: "학습" }).ok, true);
  assert.deepEqual(validateLifeInput({ type: "journal", title: "메모", body: "기록", occurredAt: "2026-02-30" }).errors, { occurredAt: "Check the date." });
  assert.equal(validateLifeInput({ type: "unsupported" }).ok, false);
});

test("creates owner-scoped domains, goals, projects, and linked journal entries", async () => {
  const { binding } = createLifeDb();
  const store = createLifeDataStore(binding);
  const domain = await store.createDomain({ id: "domain-a", userId: "owner-a", name: "학습", now: "2026-09-29T00:00:00Z" });
  const goalInput = validateLifeInput({ type: "goal", title: "장비 이해도 높이기", domainId: domain.id, targetDate: "2026-12-31" });
  assert.equal(goalInput.ok, true);
  const goal = await store.createGoal({ id: "goal-a", userId: "owner-a", input: goalInput.value, now: "2026-09-29T00:00:00Z" });
  const projectInput = validateLifeInput({ type: "project", title: "CVD 용어 정리", goalId: goal.id });
  assert.equal(projectInput.ok, true);
  const project = await store.createProject({ id: "project-a", userId: "owner-a", input: projectInput.value, now: "2026-09-29T00:00:00Z" });
  const journalInput = validateLifeInput({ type: "journal", title: "첫 교육", body: "표면 반응의 차이를 정리했다.", occurredAt: "2026-09-29", goalId: goal.id, projectId: project.id });
  assert.equal(journalInput.ok, true);
  await store.createJournal({ id: "entry-a", userId: "owner-a", input: journalInput.value, now: "2026-09-29T00:00:00Z" });

  const ownerData = await store.listByUser("owner-a");
  assert.equal(ownerData.domains[0].name, "학습");
  assert.equal(ownerData.goals[0].title, "장비 이해도 높이기");
  assert.equal(ownerData.projects[0].goalId, goal.id);
  assert.equal(ownerData.journal[0].projectId, project.id);
  assert.equal(ownerData.journal[0].sourceType, "user_entry");
  assert.equal(ownerData.projects[0].provenance, "user_authored");
  assert.equal(ownerData.journal[0].provenance, "user_authored");
  assert.equal((await binding.prepare("SELECT count(*) AS count FROM record_provenance WHERE user_id='owner-a'").first()).count, 3);
  assert.deepEqual(await store.listByUser("owner-b"), { domains: [], goals: [], projects: [], journal: [] });
});

test("rejects cross-owner relationships and preserves database errors", async () => {
  const { binding } = createLifeDb();
  const store = createLifeDataStore(binding);
  const parsed = validateLifeInput({ type: "goal", title: "잘못된 연결", domainId: "another-owner-domain" });
  assert.equal(parsed.ok, true);
  await assert.rejects(store.createGoal({ id: "goal-x", userId: "owner-a", input: parsed.value, now: "now" }), /INVALID_RELATION/);
  const failingStore = createLifeDataStore({ prepare() { return { bind() { return { async all() { throw new Error("D1 unavailable"); } }; } }; } });
  await assert.rejects(failingStore.listByUser("owner-a"), /D1 unavailable/);
});

test("domain rename and archive affect only the authenticated owner's row", async () => {
  const { binding } = createLifeDb();
  const store = createLifeDataStore(binding);
  await store.createDomain({ id: "domain-a", userId: "owner-a", name: "기존 이름", now: "2026-09-29T00:00:00Z" });
  await store.createDomain({ id: "domain-b", userId: "owner-b", name: "다른 사람", now: "2026-09-29T00:00:00Z" });
  assert.equal(await store.updateDomain({ id: "domain-b", userId: "owner-a", name: "바뀌면 안 됨", now: "2026-09-29T01:00:00Z" }), false);
  assert.equal(await store.updateDomain({ id: "domain-a", userId: "owner-a", name: "새 이름", now: "2026-09-29T01:00:00Z" }), true);
  assert.equal(await store.updateDomain({ id: "domain-a", userId: "owner-a", archive: true, now: "2026-09-29T02:00:00Z" }), true);
  assert.equal((await store.listByUser("owner-a")).domains[0].archivedAt, "2026-09-29T02:00:00Z");
  assert.equal((await store.listByUser("owner-b")).domains[0].name, "다른 사람");
});

test("journal entries can be edited by their owner while deletion is disabled", async () => {
  const { binding } = createLifeDb();
  const store = createLifeDataStore(binding);
  const journalInput = validateLifeInput({ type: "journal", title: "첫 기록", body: "초안", occurredAt: "2026-09-29" });
  assert.equal(journalInput.ok, true);
  await store.createJournal({ id: "entry-a", userId: "owner-a", input: journalInput.value, now: "2026-09-29T00:00:00Z" });

  assert.equal(await store.updateJournal({ id: "entry-a", userId: "owner-b", input: validateLifeInput({ type: "journal", title: "탈취 시도", body: "x", occurredAt: "2026-09-29" }).value }), false);
  const updatedInput = validateLifeInput({ type: "journal", title: "수정된 제목", body: "수정된 본문", occurredAt: "2026-09-30" });
  assert.equal(updatedInput.ok, true);
  assert.equal(await store.updateJournal({ id: "entry-a", userId: "owner-a", input: updatedInput.value }), true);
  const afterUpdate = (await store.listByUser("owner-a")).journal[0];
  assert.equal(afterUpdate.title, "수정된 제목");
  assert.equal(afterUpdate.occurredAt, "2026-09-30");

  await assert.rejects(store.deleteJournal({ id: "entry-a", userId: "owner-b" }), /DELETION_DISABLED/);
  await assert.rejects(store.deleteJournal({ id: "entry-a", userId: "owner-a" }), /DELETION_DISABLED/);
  assert.equal((await store.listByUser("owner-a")).journal.length, 1);
});

test("rollback drill removes only Life Data Core tables and preserves prior records", () => {
  const { sqlite } = createLifeDb();
  sqlite.prepare("INSERT INTO notion_snapshot (scope, schema_version, snapshot_json, content_hash, success_at, expires_at, retained_until) VALUES (?, ?, ?, ?, ?, ?, ?)").run("owner", 1, "{}", "hash", "now", "later", "later");
  sqlite.prepare("INSERT INTO lam_journal_entries (id, user_id, study_date, topic, answer, created_at) VALUES (?, ?, ?, ?, ?, ?)").run("lam-a", "owner-a", "2026-09-28", "주제", "답변", "now");
  applySqlFile(sqlite, new URL("../db/rollback/0002_life_data_core.sql", import.meta.url));
  const tables = sqlite.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(({ name }) => name);
  assert.deepEqual(tables, ["lam_journal_entries", "notion_read_state", "notion_snapshot", "record_provenance"]);
  assert.equal(sqlite.prepare("SELECT count(*) AS count FROM notion_snapshot").get().count, 1);
  assert.equal(sqlite.prepare("SELECT count(*) AS count FROM lam_journal_entries").get().count, 1);
});
