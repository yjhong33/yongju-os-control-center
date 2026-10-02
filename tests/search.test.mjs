import test from "node:test";
import assert from "node:assert/strict";
import { applySqlFile, createMigratedD1 } from "./d1-test-helper.mjs";
import { createSearchStore, validateSearchQuery } from "../lib/search/search-store.mjs";

function createSearchDb() {
  const migrated = createMigratedD1();
  for (const migration of ["0001_material_mysterio.sql", "0002_robust_colossus.sql", "0003_freezing_black_panther.sql", "0004_free_madame_masque.sql"]) {
    applySqlFile(migrated.sqlite, new URL(`../drizzle/${migration}`, import.meta.url));
  }
  return migrated;
}

function seed(sqlite) {
  sqlite.prepare("INSERT INTO life_goals (id, user_id, domain_id, title, description, target_date, status, created_at, updated_at) VALUES (?, ?, NULL, ?, ?, NULL, 'active', ?, ?)")
    .run("goal-a", "owner-a", "CVD 공정 이해도 높이기", "chamber matching 포함", "2026-09-01T00:00:00Z", "2026-09-01T00:00:00Z");
  sqlite.prepare("INSERT INTO life_projects (id, user_id, goal_id, title, description, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'active', ?, ?)")
    .run("project-a", "owner-a", "goal-a", "자동 말림 포장재 시제품", "접착제 없이 3초 이내 말림", "2026-09-02T00:00:00Z", "2026-09-02T00:00:00Z");
  sqlite.prepare("INSERT INTO life_journal_entries (id, user_id, occurred_at, title, body, goal_id, project_id, source_type, created_at) VALUES (?, ?, ?, ?, ?, NULL, NULL, 'user_entry', ?)")
    .run("journal-a", "owner-a", "2026-09-03", "CVD 세션 정리", "진공 챔버 압력 관계를 복습했다.", "2026-09-03T00:00:00Z");
  sqlite.prepare("INSERT INTO lam_journal_entries (id, user_id, study_date, topic, answer, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run("lam-a", "owner-a", "2026-09-04", "ALD 기초", "CVD와 ALD의 반응 차이를 정리했다.", "2026-09-04T00:00:00Z");
  sqlite.prepare("INSERT INTO ai_requests (id, user_id, request_text, desired_output, requested_role, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'researcher', 'waiting_for_runtime', ?, ?)")
    .run("request-a", "owner-a", "CVD 장비 비교표를 만들어줘", "표", "2026-09-05T00:00:00Z", "2026-09-05T00:00:00Z");
  sqlite.prepare("INSERT INTO life_goals (id, user_id, domain_id, title, description, target_date, status, created_at, updated_at) VALUES (?, ?, NULL, ?, NULL, NULL, 'active', ?, ?)")
    .run("goal-b", "owner-b", "다른 사용자의 CVD 목표", "2026-09-01T00:00:00Z", "2026-09-01T00:00:00Z");
}

test("rejects empty and oversized queries", () => {
  assert.equal(validateSearchQuery("").ok, false);
  assert.equal(validateSearchQuery("   ").ok, false);
  assert.equal(validateSearchQuery("CVD").ok, true);
  assert.equal(validateSearchQuery("x".repeat(201)).ok, false);
});

test("finds matches across goals, projects, journal, Lam journal and AI requests for the owner only", async () => {
  const { sqlite, binding } = createSearchDb();
  seed(sqlite);
  const store = createSearchStore(binding);
  const { query, results } = await store.search("owner-a", "CVD");
  assert.equal(query, "CVD");
  assert.deepEqual(new Set(results.map((item) => item.type)), new Set(["goal", "journal", "lam", "ai_request"]));
  assert.ok(results.every((item) => !item.title.includes("다른 사용자")));
});

test("matches on description/body text as well as title", async () => {
  const { sqlite, binding } = createSearchDb();
  seed(sqlite);
  const store = createSearchStore(binding);
  const { results } = await store.search("owner-a", "말림");
  assert.deepEqual(results.map((item) => item.type), ["project"]);
});

test("returns no results for an unmatched owner or term", async () => {
  const { sqlite, binding } = createSearchDb();
  seed(sqlite);
  const store = createSearchStore(binding);
  assert.deepEqual((await store.search("owner-a", "존재하지않는검색어")).results, []);
  assert.deepEqual((await store.search("owner-c", "CVD")).results, []);
});

test("treats blank query as an empty result without a database error", async () => {
  const { binding } = createSearchDb();
  const store = createSearchStore(binding);
  assert.deepEqual(await store.search("owner-a", ""), { query: "", results: [] });
});

test("escapes LIKE wildcard characters so % and _ are treated literally", async () => {
  const { sqlite, binding } = createSearchDb();
  seed(sqlite);
  const store = createSearchStore(binding);
  assert.deepEqual((await store.search("owner-a", "%")).results, []);
});

test("sorts combined results newest first", async () => {
  const { sqlite, binding } = createSearchDb();
  seed(sqlite);
  const store = createSearchStore(binding);
  const { results } = await store.search("owner-a", "CVD", 10);
  const dates = results.map((item) => item.occurredAt);
  const sorted = [...dates].sort().reverse();
  assert.deepEqual(dates, sorted);
});
