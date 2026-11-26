import test from "node:test";
import assert from "node:assert/strict";
import { applyProvenanceFixture, applySqlFile, createMigratedD1 } from "./d1-test-helper.mjs";
import { createAiRequestStore, validateAiRequestInput, validateAiReviewInput } from "../lib/ai/ai-request-store.mjs";
import { createLifeDataStore, validateLifeInput } from "../lib/life/life-data-store.mjs";

function createAiDb() {
  const migrated = createMigratedD1();
  for (const migration of ["0001_material_mysterio.sql", "0002_robust_colossus.sql", "0003_freezing_black_panther.sql", "0004_free_madame_masque.sql"]) {
    applySqlFile(migrated.sqlite, new URL(`../drizzle/${migration}`, import.meta.url));
  }
  applySqlFile(migrated.sqlite, new URL("../drizzle/0037_project_delete.sql", import.meta.url));
  applyProvenanceFixture(migrated.sqlite);
  return migrated;
}

test("defaults the role to a single internal assistant since the UI has no role picker", () => {
  assert.equal(validateAiRequestInput({ requestText: "조사해줘" }).value.requestedRole, "general_assistant");
  assert.equal(validateAiRequestInput({ requestText: "조사해줘", requestedRole: "invented" }).value.requestedRole, "general_assistant");
  assert.equal(validateAiRequestInput({ requestText: "조사해줘", requestedRole: "researcher" }).value.requestedRole, "researcher");
});

test("requires request text and bounds its length and the desired-output length", () => {
  assert.deepEqual(validateAiRequestInput({ requestText: " ", desiredOutput: "x".repeat(2001) }).errors, {
    requestText: "This field is required.",
    desiredOutput: "Enter no more than 2,000 characters.",
  });
  assert.equal(validateAiRequestInput({ requestText: "x".repeat(12001) }).ok, false);
});

test("validates review decisions and requires a revision note", () => {
  assert.deepEqual(validateAiReviewInput({ decision: "revise", note: " " }).errors, { note: "Enter at least one character describing the changes." });
  assert.equal(validateAiReviewInput({ decision: "approve" }).ok, true);
  assert.equal(validateAiReviewInput({ decision: "revise", note: "마감일을 추가해줘" }).ok, true);
  assert.equal(validateAiReviewInput({ decision: "unknown" }).ok, false);
});

test("stores requests per user and keeps their state at waiting_for_runtime", async () => {
  const { binding } = createAiDb();
  const store = createAiRequestStore(binding);
  const inputA = validateAiRequestInput({ requestText: "출처가 있는 공개자료 비교표를 작성해줘", desiredOutput: "표와 출처", requestedRole: "researcher" });
  const inputB = validateAiRequestInput({ requestText: "학습 내용 요약", requestedRole: "learning_coach" });
  assert.equal(inputA.ok, true);assert.equal(inputB.ok, true);
  await store.create({ id: "request-a1", userId: "owner-a", input: inputA.value, now: "2026-09-29T01:00:00.000Z" });
  await store.create({ id: "request-a2", userId: "owner-a", input: inputB.value, now: "2026-09-29T02:00:00.000Z" });
  await store.create({ id: "request-b", userId: "owner-b", input: inputA.value, now: "2026-09-29T03:00:00.000Z" });
  const ownerRows = await store.listByUser("owner-a");
  assert.deepEqual(ownerRows.map(({ id }) => id), ["request-a2", "request-a1"]);
  assert.equal(ownerRows[0].status, "waiting_for_runtime");
  assert.equal((await store.listByUser("owner-b")).length, 1);
  assert.deepEqual(await store.listByUser("unknown"), []);
});

test("validates relationship ownership and rejects mismatched project-goal links", async () => {
  const { binding } = createAiDb();
  const life = createLifeDataStore(binding);
  const ai = createAiRequestStore(binding);
  await life.createGoal({ id: "goal-a", userId: "owner-a", input: validateLifeInput({ type: "goal", title: "목표 A" }).value, now: "now" });
  await life.createGoal({ id: "goal-b", userId: "owner-a", input: validateLifeInput({ type: "goal", title: "목표 B" }).value, now: "now" });
  await life.createProject({ id: "project-b", userId: "owner-a", input: validateLifeInput({ type: "project", title: "프로젝트 B", goalId: "goal-b" }).value, now: "now" });
  await life.createGoal({ id: "goal-other", userId: "owner-b", input: validateLifeInput({ type: "goal", title: "타인 목표" }).value, now: "now" });
  const crossOwner = validateAiRequestInput({ requestText: "요청", requestedRole: "project_manager", goalId: "goal-other" });
  const mismatched = validateAiRequestInput({ requestText: "요청", requestedRole: "project_manager", goalId: "goal-a", projectId: "project-b" });
  assert.equal(crossOwner.ok, true);assert.equal(mismatched.ok, true);
  await assert.rejects(ai.create({ id: "cross", userId: "owner-a", input: crossOwner.value, now: "now" }), /INVALID_RELATION/);
  await assert.rejects(ai.create({ id: "mismatch", userId: "owner-a", input: mismatched.value, now: "now" }), /INVALID_RELATION/);
});

test("persists internal runs, review decisions, revisions, and owner boundaries", async () => {
  const { sqlite, binding } = createAiDb();
  const store = createAiRequestStore(binding);
  const request = validateAiRequestInput({ requestText: "포장재 비교표를 준비해줘", desiredOutput: "비교표 초안", requestedRole: "researcher" });
  assert.equal(request.ok, true);
  await store.create({ id: "request-flow", userId: "owner-a", input: request.value, now: "2026-10-02T00:00:00.000Z" });

  const firstRun = await store.startInternalRun({ id: "run-1", userId: "owner-a", requestId: "request-flow", now: "2026-10-02T00:01:00.000Z" });
  assert.equal(firstRun.status, "review_required");
  assert.match(firstRun.outputText, /AI 모델 호출, 외부 발송, 비용 발생은 없습니다/);
  await assert.rejects(store.startInternalRun({ id: "run-duplicate", userId: "owner-a", requestId: "request-flow", now: "later" }), /REVIEW_PENDING/);
  await assert.rejects(store.startInternalRun({ id: "run-other", userId: "owner-b", requestId: "request-flow", now: "later" }), /NOT_FOUND/);

  const revision = validateAiReviewInput({ decision: "revise", note: "담당자와 마감일을 추가해줘" });
  assert.equal(revision.ok, true);
  await store.reviewRun({ id: "review-1", userId: "owner-a", requestId: "request-flow", input: revision.value, now: "2026-10-02T00:02:00.000Z" });
  assert.equal(sqlite.prepare("SELECT status FROM ai_requests WHERE id = ?").get("request-flow").status, "revision_requested");

  const secondRun = await store.startInternalRun({ id: "run-2", userId: "owner-a", requestId: "request-flow", now: "2026-10-02T00:03:00.000Z" });
  assert.match(secondRun.outputText, /이전 검토의 수정 요청: 담당자와 마감일을 추가해줘/);
  const approval = validateAiReviewInput({ decision: "approve" });
  assert.equal(approval.ok, true);
  await store.reviewRun({ id: "review-2", userId: "owner-a", requestId: "request-flow", input: approval.value, now: "2026-10-02T00:04:00.000Z" });

  const [listed] = await store.listByUser("owner-a");
  assert.equal(listed.status, "completed");
  assert.equal(listed.runId, "run-2");
  assert.equal(listed.reviewDecision, "approve");
  assert.equal(sqlite.prepare("SELECT count(*) AS count FROM ai_runs").get().count, 2);
  assert.equal(sqlite.prepare("SELECT count(*) AS count FROM ai_reviews").get().count, 2);
  await assert.rejects(store.startInternalRun({ id: "run-after-complete", userId: "owner-a", requestId: "request-flow", now: "later" }), /ALREADY_COMPLETED/);
});

test("deletes a request and its runs/reviews only for the owner", async () => {
  const { sqlite, binding } = createAiDb();
  const store = createAiRequestStore(binding);
  const request = validateAiRequestInput({ requestText: "CVD와 ALD 차이를 다섯 문장으로", requestedRole: "learning_coach" });
  assert.equal(request.ok, true);
  await store.create({ id: "request-del", userId: "owner-a", input: request.value, now: "2026-10-02T00:00:00.000Z" });
  await store.startInternalRun({ id: "run-del", userId: "owner-a", requestId: "request-del", now: "2026-10-02T00:01:00.000Z" });
  await store.reviewRun({ id: "review-del", userId: "owner-a", requestId: "request-del", input: { decision: "approve", note: null }, now: "2026-10-02T00:02:00.000Z" });

  assert.equal(await store.deleteRequest({ id: "request-del", userId: "owner-b" }), false);
  assert.equal(await store.deleteRequest({ id: "request-del", userId: "owner-a" }), true);
  assert.deepEqual(await store.listByUser("owner-a"), []);
  assert.equal(sqlite.prepare("SELECT count(*) AS count FROM ai_runs").get().count, 0);
  assert.equal(sqlite.prepare("SELECT count(*) AS count FROM ai_reviews").get().count, 0);
  assert.equal(await store.deleteRequest({ id: "missing", userId: "owner-a" }), false);
});

test("rollback removes AI workflow tables and leaves Life and legacy records", async () => {
  const { sqlite, binding } = createAiDb();
  const life = createLifeDataStore(binding);
  const ai = createAiRequestStore(binding);
  await life.createDomain({ id: "domain-a", userId: "owner-a", name: "영역", now: "now" });
  await life.createGoal({ id: "goal-a", userId: "owner-a", input: validateLifeInput({ type: "goal", title: "목표", domainId: "domain-a" }).value, now: "now" });
  const request = validateAiRequestInput({ requestText: "문서 초안을 작성해줘", requestedRole: "document_writer", goalId: "goal-a" });
  assert.equal(request.ok, true);
  await ai.create({ id: "request-a", userId: "owner-a", input: request.value, now: "now" });
  sqlite.prepare("INSERT INTO lam_journal_entries (id, user_id, study_date, topic, answer, created_at) VALUES (?, ?, ?, ?, ?, ?)").run("lam-a", "owner-a", "2026-09-28", "주제", "답", "now");
  applySqlFile(sqlite, new URL("../db/rollback/0004_internal_run_review.sql", import.meta.url));
  applySqlFile(sqlite, new URL("../db/rollback/0003_ai_requests.sql", import.meta.url));
  const tables = sqlite.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(({ name }) => name);
  assert.deepEqual(tables, ["lam_journal_entries", "life_domains", "life_goals", "life_journal_entries", "life_projects", "notion_read_state", "notion_snapshot", "record_provenance"]);
  assert.equal(sqlite.prepare("SELECT count(*) AS count FROM life_goals").get().count, 1);
  assert.equal(sqlite.prepare("SELECT count(*) AS count FROM lam_journal_entries").get().count, 1);
});
