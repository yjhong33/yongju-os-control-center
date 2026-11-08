import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applySqlFile, createMigratedD1 } from "./d1-test-helper.mjs";
import { createPersonalOsStore, validatePersonalOsMutation } from "../lib/personal-os/personal-os-store.mjs";
import { consumeOAuthState, getGmailConnection, getGmailMutation, getGmailStatuses, insertOAuthState, saveGmailConnection, setGmailStatus } from "../lib/gmail/gmail-store.mjs";

function createStore() {
  const migrated = createMigratedD1();
  for (const file of ["0001_material_mysterio.sql", "0002_robust_colossus.sql", "0003_freezing_black_panther.sql", "0004_free_madame_masque.sql", "0005_chubby_norrin_radd.sql", "0006_tiresome_marvel_zombies.sql", "0007_gmail_readonly_connector.sql"]) {
    applySqlFile(migrated.sqlite, new URL(`../drizzle/${file}`, import.meta.url));
  }
  return { ...migrated, store: createPersonalOsStore(migrated.binding) };
}

test("Gmail OAuth state is user-bound, expires, and can be consumed only once", async () => {
  const { binding, sqlite } = createStore();
  await insertOAuthState(binding, { userId: "user-a", stateHash: "state-hash-a", verifier: "encrypted-verifier", expiresAt: 5000, now: 1000 });
  assert.equal(await consumeOAuthState(binding, { userId: "user-b", stateHash: "state-hash-a", now: 2000 }), null);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM gmail_oauth_states WHERE state_hash = ?").get("state-hash-a").n, 1);
  assert.deepEqual(await consumeOAuthState(binding, { userId: "user-a", stateHash: "state-hash-a", now: 2000 }), { verifier: "encrypted-verifier" });
  assert.equal(await consumeOAuthState(binding, { userId: "user-a", stateHash: "state-hash-a", now: 2001 }), null);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM gmail_oauth_states WHERE state_hash = ?").get("state-hash-a").n, 0);
  await insertOAuthState(binding, { userId: "user-a", stateHash: "expired-hash", verifier: "expired", expiresAt: 1000, now: 0 });
  await insertOAuthState(binding, { userId: "user-a", stateHash: "fresh-hash", verifier: "fresh", expiresAt: 6000, now: 2000 });
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM gmail_oauth_states WHERE state_hash = ?").get("expired-hash").n, 0);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM gmail_oauth_states WHERE state_hash = ?").get("fresh-hash").n, 1);
});

test("Gmail tokens and message statuses remain owner-scoped and mutations are idempotent", async () => {
  const { binding, sqlite } = createStore();
  await saveGmailConnection(binding, { userId: "user-a", refreshTokenEnc: "encrypted-only", grantedScopes: ["gmail.readonly"], connectedEmail: "a@example.test", now: 100 });
  assert.equal((await getGmailConnection(binding, "user-a")).refreshTokenEnc, "encrypted-only");
  assert.equal(await getGmailConnection(binding, "user-b"), null);
  const first = await setGmailStatus(binding, { userId: "user-a", messageId: "message-1", threadId: "thread-1", status: "done", snoozedUntil: null, clientMutationId: "gmail-status-mutation-1", now: 200 });
  const replay = await setGmailStatus(binding, { userId: "user-a", messageId: "message-1", threadId: "thread-1", status: "hidden", snoozedUntil: null, clientMutationId: "gmail-status-mutation-1", now: 300 });
  assert.deepEqual(replay, first);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM gmail_attention_status WHERE user_id = ?").get("user-a").n, 1);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM gmail_attention_mutations WHERE user_id = ?").get("user-a").n, 1);
  assert.deepEqual(await getGmailStatuses(binding, "user-a", ["message-1"]), { "message-1": { status: "done", snoozedUntil: null } });
  assert.deepEqual(await getGmailStatuses(binding, "user-b", ["message-1"]), {});
  assert.deepEqual(await getGmailMutation(binding, "user-a", "gmail-status-mutation-1"), first);
  assert.equal(await getGmailMutation(binding, "user-b", "gmail-status-mutation-1"), null);
});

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
  applySqlFile(migrated.sqlite, new URL("../drizzle/0006_tiresome_marvel_zombies.sql", import.meta.url));
  applySqlFile(migrated.sqlite, new URL("../drizzle/0007_gmail_readonly_connector.sql", import.meta.url));
  assert.equal(migrated.sqlite.prepare("SELECT title FROM life_projects WHERE id = ?").get("keep-project").title, "keep");
  assert.equal(migrated.sqlite.prepare("SELECT count(*) AS n FROM notion_snapshot WHERE scope = ?").get("keep-snapshot").n, 1);
  assert.equal(migrated.sqlite.prepare("SELECT count(*) AS n FROM personal_os_tasks").get().n, 0);
  assert.equal(migrated.sqlite.prepare("SELECT count(*) AS n FROM gmail_connections").get().n, 0);
  const sql = readFileSync(new URL("../drizzle/0006_tiresome_marvel_zombies.sql", import.meta.url), "utf8");
  assert.match(sql, /ALTER TABLE `personal_os_habits` ADD `/);
  assert.match(sql, /ALTER TABLE `personal_os_tasks` ADD `/);
  assert.doesNotMatch(sql, /\b(?:DROP TABLE|DROP COLUMN|DELETE FROM|UPDATE\s+personal_os_|RENAME TO)\b/i);
  const gmailSql = readFileSync(new URL("../drizzle/0007_gmail_readonly_connector.sql", import.meta.url), "utf8");
  assert.match(gmailSql, /CREATE TABLE `gmail_connections`/);
  assert.doesNotMatch(gmailSql, /\b(?:DROP TABLE|DROP COLUMN|DELETE FROM|UPDATE\s+|RENAME TO)\b/i);
});

test("recurring task instances are unique per day and completion never carries to the next KST day", async () => {
  const { store, sqlite } = createStore();
  const task = await store.mutate("user-a", { operation: "task.create", clientMutationId: "recurring-task-create-01", task: { title: "매일 회고", repeat: "daily" } }, "2026-11-08T15:10:00.000Z");
  const firstDay = await store.getSnapshotData("user-a", "2026-11-08T15:11:00.000Z", "2026-11-09");
  assert.equal(firstDay.snapshot.tasks.find((item) => item.id === task.id).status, "open");
  await store.mutate("user-a", { operation: "task.instance.set", clientMutationId: "recurring-task-done-01", id: task.id, date: "2026-11-09", status: "completed" }, "2026-11-09T02:00:00.000Z");
  await store.getSnapshotData("user-a", "2026-11-09T02:01:00.000Z", "2026-11-10");
  const nextDay = await store.getSnapshotData("user-a", "2026-11-09T02:02:00.000Z", "2026-11-10");
  assert.equal(nextDay.snapshot.tasks.find((item) => item.id === task.id).status, "open");
  const revisited = await store.getSnapshotData("user-a", "2026-11-09T02:03:00.000Z", "2026-11-09");
  assert.equal(revisited.snapshot.tasks.find((item) => item.id === task.id).status, "completed");
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM personal_os_task_instances WHERE user_id = ? AND task_id = ? AND day = ?").get("user-a", task.id, "2026-11-10").n, 1);
  assert.equal((await store.getSnapshotData("user-b", "2026-11-09T02:03:00.000Z", "2026-11-09")).snapshot.tasks.length, 0);
});

test("habit create, edit and deactivate are owner scoped and preserve historical logs", async () => {
  const { store, sqlite } = createStore();
  const habit = await store.mutate("user-a", { operation: "habit.create", clientMutationId: "habit-create-extra-01", habit: { name: "산책", slot: "evening", description: "퇴근 후 걷기", repeat: "weekday" } });
  await store.mutate("user-a", { operation: "habit.set", clientMutationId: "habit-extra-log-0001", habitId: habit.id, date: "2026-11-08", state: "success" });
  const edited = await store.mutate("user-a", { operation: "habit.update", clientMutationId: "habit-edit-extra-01", id: habit.id, patch: { name: "저녁 산책", active: false } });
  assert.equal(edited.name, "저녁 산책");
  assert.equal((await store.getSnapshot("user-a")).habits.some((item) => item.id === habit.id), false);
  assert.equal(sqlite.prepare("SELECT state FROM personal_os_habit_logs WHERE user_id = ? AND habit_id = ? AND day = ?").get("user-a", habit.id, "2026-11-08").state, "success");
  await assert.rejects(store.mutate("user-b", { operation: "habit.update", clientMutationId: "habit-edit-foreign-01", id: habit.id, patch: { active: true } }), /NOT_FOUND/);
});

test("weekly reflection persists exact user content and remains owner isolated", async () => {
  const { store } = createStore();
  const reflection = { weekStart: "2026-11-02", goal: "목표", achievements: "성취", failures: "실패 원인", nextActions: "다음 주 행동", freeText: "주간 원문\n 공백 보존" };
  await store.mutate("user-a", { operation: "weekly_reflection.save", clientMutationId: "weekly-reflection-0001", reflection });
  assert.deepEqual((await store.getSnapshotData("user-a")).snapshot.weeklyReflections[reflection.weekStart], reflection);
  assert.equal((await store.getSnapshotData("user-b")).snapshot.weeklyReflections[reflection.weekStart], undefined);
});
