import test from "node:test";
import assert from "node:assert/strict";
import { applySqlFile, createMigratedD1 } from "./d1-test-helper.mjs";
import { createPersonalOsStore, validatePersonalOsMutation } from "../lib/personal-os/personal-os-store.mjs";

function createStore() {
  const migrated = createMigratedD1();
  for (const file of ["0001_material_mysterio.sql", "0002_robust_colossus.sql", "0003_freezing_black_panther.sql", "0004_free_madame_masque.sql", "0005_chubby_norrin_radd.sql"]) {
    applySqlFile(migrated.sqlite, new URL(`../drizzle/${file}`, import.meta.url));
  }
  return { ...migrated, store: createPersonalOsStore(migrated.binding) };
}

test("Personal OS validation rejects malformed dates, states and duplicate-free mutation IDs", () => {
  const valid = { operation: "habit.set", clientMutationId: "mutation-12345678", habitId: "wake", date: "2026-11-08", state: "failure", causes: ["피곤함"] };
  assert.equal(validatePersonalOsMutation(valid).ok, true);
  assert.deepEqual(validatePersonalOsMutation({ ...valid, date: "2026-02-30" }).errors, { date: "실험 기간 안의 오늘 또는 지난 날짜를 선택해 주세요." });
  assert.equal(validatePersonalOsMutation({ ...valid, state: "failed" }).ok, false);
  assert.equal(validatePersonalOsMutation({ ...valid, clientMutationId: "short" }).ok, false);
  assert.equal(validatePersonalOsMutation({ ...valid, date: "2026-12-06" }, { today: "2026-12-10" }).ok, false);
  assert.equal(validatePersonalOsMutation({ ...valid, date: "2026-11-09" }, { today: "2026-11-08" }).ok, false);
});

test("snapshot initialization is idempotent, user scoped, and uses only real empty records", async () => {
  const { store, sqlite } = createStore();
  const first = await store.getSnapshot("user-a", "2026-11-08T02:00:00.000Z");
  await store.getSnapshot("user-a", "2026-11-08T02:01:00.000Z");
  const other = await store.getSnapshot("user-b", "2026-11-08T02:00:00.000Z");
  assert.equal(first.source, "persistent");
  assert.equal(first.habits.length, 5);
  assert.equal(first.tasks.length, 0);
  assert.equal(first.decisions.length, 1);
  assert.deepEqual(first.habitLogs, {});
  assert.equal(other.habitLogs["wake:2026-11-08"], undefined);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM personal_os_habits WHERE user_id = ?").get("user-a").n, 5);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM personal_os_habits WHERE user_id = ?").get("user-b").n, 5);
});

test("habit upsert is unique by owner, habit, date; unknown removes the record", async () => {
  const { store, sqlite } = createStore();
  const base = { clientMutationId: "habit-mutation-0001", operation: "habit.set", habitId: "wake", date: "2026-11-08", state: "failure", causes: ["피곤함"] };
  await store.mutate("user-a", base, "2026-11-08T00:00:00.000Z");
  await store.mutate("user-a", { ...base, clientMutationId: "habit-mutation-0002", state: "success", causes: [] }, "2026-11-08T00:01:00.000Z");
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM personal_os_habit_logs WHERE user_id = ? AND habit_id = ? AND day = ?").get("user-a", "wake", "2026-11-08").n, 1);
  const snapshot = await store.getSnapshot("user-a");
  assert.deepEqual(snapshot.habitLogs["wake:2026-11-08"], { state: "success", causes: [] });
  assert.equal((await store.getSnapshot("user-b")).habitLogs["wake:2026-11-08"], undefined);
  await store.mutate("user-a", { ...base, clientMutationId: "habit-mutation-0003", state: "unknown", causes: [] });
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM personal_os_habit_logs WHERE user_id = ? AND habit_id = ? AND day = ?").get("user-a", "wake", "2026-11-08").n, 0);
});

test("clientMutationId replay returns the original task and does not duplicate it", async () => {
  const { store, sqlite } = createStore();
  const input = { operation: "task.create", clientMutationId: "create-task-mutation-1", task: { title: "다음 행동", dueDate: "2026-11-09", priority: true, source: "회고에서 추가", repeat: "weekday" } };
  const first = await store.mutate("user-a", input, "2026-11-08T10:00:00.000Z");
  const replay = await store.mutate("user-a", input, "2026-11-08T10:01:00.000Z");
  assert.deepEqual(replay, first);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM personal_os_tasks WHERE user_id = ?").get("user-a").n, 1);
  assert.equal((await store.getSnapshot("user-a")).tasks[0].repeat, "weekday");
  assert.equal((await store.getSnapshot("user-b")).tasks.length, 0);
});

test("task edit and delete are durable and remain owner scoped", async () => {
  const { store } = createStore();
  const task = await store.mutate("user-a", { operation: "task.create", clientMutationId: "create-task-for-edit", task: { title: "기록" } });
  const edited = await store.mutate("user-a", { operation: "task.update", clientMutationId: "edit-task-owner-a", id: task.id, patch: { title: "수정된 기록", status: "on_hold" } });
  assert.equal(edited.title, "수정된 기록");
  assert.equal(edited.status, "on_hold");
  await assert.rejects(store.mutate("user-b", { operation: "task.delete", clientMutationId: "delete-task-owner-b", id: task.id }), /NOT_FOUND/);
  await store.mutate("user-a", { operation: "task.delete", clientMutationId: "delete-task-owner-a", id: task.id });
  assert.equal((await store.getSnapshot("user-a")).tasks.length, 0);
});

test("reflection preserves exact user text and stores by day", async () => {
  const { store } = createStore();
  const reflection = { answers: ["  원문 그대로  ", "", "", "", "", "내일 할 일"], freeText: "줄바꿈\n공백  보존" };
  await store.mutate("user-a", { operation: "reflection.save", clientMutationId: "reflection-mutation-01", date: "2026-11-08", reflection });
  const snapshot = await store.getSnapshot("user-a");
  assert.deepEqual(snapshot.reflections["2026-11-08"], reflection);
  assert.equal((await store.getSnapshot("user-b")).reflections["2026-11-08"], undefined);
});

test("decision journal is separate from reflections and never writes an interpretation", async () => {
  const { store } = createStore();
  await store.mutate("user-a", { operation: "decision.save", clientMutationId: "decision-mutation-001", id: "career-transition", patch: { options: "직접 적은 선택지", learned: "직접 적은 배움" } });
  const snapshot = await store.getSnapshot("user-a");
  assert.equal(snapshot.decisions[0].options, "직접 적은 선택지");
  assert.equal(snapshot.decisions[0].learned, "직접 적은 배움");
  assert.equal(snapshot.decisions[0].interpretation, "");
  assert.deepEqual(snapshot.reflections, {});
});

test("task ownership, completion KST date, and expired incomplete preservation", async () => {
  const { store } = createStore();
  const created = await store.mutate("user-a", { operation: "task.create", clientMutationId: "task-create-2026-11", task: { title: "기한 지난 일", dueDate: "2026-11-06", status: "open" } }, "2026-11-08T14:59:00.000Z");
  assert.equal(created.completedOn, null);
  await assert.rejects(store.mutate("user-b", { operation: "task.update", clientMutationId: "task-upd-foreign-01", id: created.id, patch: { status: "completed" } }), /NOT_FOUND/);
  const completed = await store.mutate("user-a", { operation: "task.update", clientMutationId: "task-upd-owner-01", id: created.id, patch: { status: "completed" } }, "2026-11-08T15:01:00.000Z");
  assert.equal(completed.completedOn, "2026-11-09");
});

test("Personal OS can link only a Life project owned by the session user and returns its goal", async () => {
  const { store, sqlite } = createStore();
  sqlite.prepare("INSERT INTO life_goals (id, user_id, title, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run("goal-a", "user-a", "10년 목표", "active", "now", "now");
  sqlite.prepare("INSERT INTO life_projects (id, user_id, goal_id, title, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run("project-a", "user-a", "goal-a", "첫 30일 실험", "active", "now", "now");
  sqlite.prepare("INSERT INTO life_projects (id, user_id, title, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run("project-b", "user-b", "user-b goal", "active", "now", "now");
  await assert.rejects(store.mutate("user-a", { operation: "experiment.link_project", clientMutationId: "link-project-foreign", projectId: "project-b" }), /INVALID_RELATION/);
  await store.mutate("user-a", { operation: "experiment.link_project", clientMutationId: "link-project-owner-1", projectId: "project-a" });
  const context = (await store.getSnapshotData("user-a")).context;
  assert.equal(context.project.title, "첫 30일 실험");
  assert.equal(context.goal.title, "10년 목표");
  assert.equal((await store.getSnapshotData("user-b")).context.project, null);
});

test("additive migration preserves pre-existing Life and application rows", () => {
  const migrated = createMigratedD1();
  for (const file of ["0001_material_mysterio.sql", "0002_robust_colossus.sql", "0003_freezing_black_panther.sql", "0004_free_madame_masque.sql"]) {
    applySqlFile(migrated.sqlite, new URL(`../drizzle/${file}`, import.meta.url));
  }
  migrated.sqlite.prepare("INSERT INTO life_projects (id, user_id, title, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run("keep-project", "owner", "keep", "active", "now", "now");
  migrated.sqlite.prepare("INSERT INTO notion_snapshot (scope, schema_version, snapshot_json, content_hash, success_at, expires_at, retained_until) VALUES (?, ?, ?, ?, ?, ?, ?)").run("keep-snapshot", 1, "{}", "hash", "now", "later", "later");
  applySqlFile(migrated.sqlite, new URL("../drizzle/0005_chubby_norrin_radd.sql", import.meta.url));
  assert.equal(migrated.sqlite.prepare("SELECT title FROM life_projects WHERE id = ?").get("keep-project").title, "keep");
  assert.equal(migrated.sqlite.prepare("SELECT count(*) AS n FROM notion_snapshot WHERE scope = ?").get("keep-snapshot").n, 1);
  assert.equal(migrated.sqlite.prepare("SELECT count(*) AS n FROM personal_os_tasks").get().n, 0);
});
