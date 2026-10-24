import test from "node:test";
import assert from "node:assert/strict";
import { createD1NotionSnapshotStore } from "../lib/notion/notion-snapshot-store.mjs";
import { readNotionSnapshot, resetNotionReadStateForTests } from "../lib/notion/notion-read-adapter.mjs";
import { createMigratedD1 } from "./d1-test-helper.mjs";

const successAt = "2026-09-27T04:00:00.000Z";

function project(overrides = {}) {
  return {
    id: "YQ-20",
    name: "YONGJU OS Control Center 구축",
    status: "In progress",
    priority: "긴급",
    owner: "AI 비서실장",
    nextAction: "영속 snapshot 검증",
    evidence: "등록됨",
    updatedAt: "2026-09-27T03:00:00.000Z",
    ...overrides,
  };
}

function snapshot(at = successAt, projects = [project()]) {
  return {
    source: "notion_live",
    connection: { status: projects.length ? "connected" : "empty", checkedAt: at, lastSuccessAt: at, message: "live" },
    projects,
    approvals: [],
  };
}

function notionPage() {
  return {
    last_edited_time: "2026-09-27T03:00:00.000Z",
    properties: {
      "Quest ID": { unique_id: { prefix: "YQ", number: 20 } },
      Quest: { title: [{ plain_text: "YONGJU OS Control Center 구축" }] },
      Status: { status: { name: "In progress" } },
      Priority: { select: { name: "긴급" } },
      Owner: { select: { name: "AI 비서실장" } },
      "Next Quest": { rich_text: [{ plain_text: "영속 snapshot 검증" }] },
      Evidence: { url: "https://example.invalid/must-not-persist" },
      Updated: { last_edited_time: "2026-09-27T03:00:00.000Z" },
    },
  };
}

test.afterEach(() => resetNotionReadStateForTests());

test("persists only normalized core fields and survives a store restart", async () => {
  const { sqlite, binding } = createMigratedD1();
  const firstStore = createD1NotionSnapshotStore(binding);
  await firstStore.recordSuccess(snapshot());

  const raw = sqlite.prepare("SELECT snapshot_json FROM notion_snapshot").get().snapshot_json;
  assert.doesNotMatch(raw, /example\.invalid|Authorization|source-id|secret/);
  assert.deepEqual(Object.keys(JSON.parse(raw)[0]), [
    "id", "name", "status", "priority", "owner", "nextAction", "evidence", "updatedAt",
  ]);
  assert.equal(JSON.parse(raw)[0].evidence, true);
  await firstStore.recordSuccess(snapshot(successAt, [project({ evidence: "Registered" })]));
  assert.equal(binding.lastBatchResults[0].changes, 0, "a different display-language label serializes to the same boolean and hash");
  assert.equal(sqlite.prepare("SELECT snapshot_json FROM notion_snapshot").get().snapshot_json, raw);


  const restartedStore = createD1NotionSnapshotStore(binding);
  const restored = await restartedStore.load();
  assert.equal(restored.connection.lastSuccessAt, successAt);
  assert.equal(restored.projects[0].id, "YQ-20");
  assert.equal(restored.projects[0].evidence, "Registered");
  for (const field of ["name", "status", "priority", "owner", "nextAction", "updatedAt"]) assert.equal(restored.projects[0][field], project()[field]);
  assert.equal(sqlite.prepare("SELECT snapshot_json FROM notion_snapshot").get().snapshot_json, raw, "English presentation must not rewrite the saved snapshot");
  assert.equal(project().evidence, "등록됨", "Korean input fixture remains unmodified");
});

test("deduplicates identical writes and prevents an older success from winning", async () => {
  const { binding } = createMigratedD1();
  const store = createD1NotionSnapshotStore(binding);
  const newer = "2026-09-27T05:00:00.000Z";
  await store.recordSuccess(snapshot(newer, [project({ name: "newer" })]));
  await store.recordSuccess(snapshot(newer, [project({ name: "newer" })]));
  assert.equal(binding.lastBatchResults[0].changes, 0);

  await store.recordSuccess(snapshot(successAt, [project({ name: "older" })]));
  assert.equal((await store.load()).projects[0].name, "newer");
});

test("records a failure without overwriting the last successful snapshot", async () => {
  const { sqlite, binding } = createMigratedD1();
  const store = createD1NotionSnapshotStore(binding);
  await store.recordSuccess(snapshot());
  await store.recordFailure({
    checkedAt: "2026-09-27T05:00:00.000Z",
    failure: "permission_error",
    lastSuccessAt: successAt,
  });
  assert.equal((await store.load()).projects[0].name, project().name);
  const state = sqlite.prepare("SELECT * FROM notion_read_state").get();
  assert.equal(state.failure, "permission_error");
  assert.equal(state.last_success_at, successAt);
});

test("prevents an older concurrent attempt from replacing newer audit state", async () => {
  const { sqlite, binding } = createMigratedD1();
  const store = createD1NotionSnapshotStore(binding);
  await store.recordFailure({ checkedAt: "2026-09-27T06:00:00.000Z", failure: "timeout" });
  await store.recordFailure({ checkedAt: "2026-09-27T05:00:00.000Z", failure: "schema_error" });
  const state = sqlite.prepare("SELECT * FROM notion_read_state").get();
  assert.equal(state.last_attempt_at, "2026-09-27T06:00:00.000Z");
  assert.equal(state.failure, "timeout");
});

test("deletes the snapshot after the seven day retention boundary", async () => {
  const { binding } = createMigratedD1();
  const store = createD1NotionSnapshotStore(binding);
  await store.recordSuccess(snapshot());
  await store.cleanup("2026-10-04T04:00:00.001Z");
  assert.equal(await store.load(), null);
});

test("uses persisted data after memory reset and marks it stale on live failure", async () => {
  const { binding } = createMigratedD1();
  const persistence = createD1NotionSnapshotStore(binding);
  await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source-id",
    persistence,
    now: () => successAt,
    fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ results: [notionPage()] }) }),
  });
  resetNotionReadStateForTests();

  const restored = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source-id",
    persistence: createD1NotionSnapshotStore(binding),
    now: () => "2026-09-27T05:00:00.000Z",
    fetchImpl: async () => ({ ok: false, status: 403, json: async () => ({}) }),
  });
  assert.equal(restored.connection.status, "stale");
  assert.equal(restored.connection.lastSuccessAt, successAt);
  assert.equal(restored.projects[0].id, "YQ-20");
});

test("marks an old persisted snapshot expired without showing its projects", async () => {
  const { binding } = createMigratedD1();
  const persistence = createD1NotionSnapshotStore(binding);
  await persistence.recordSuccess(snapshot());
  const result = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source-id",
    persistence,
    now: () => "2026-09-28T04:00:00.001Z",
    fetchImpl: async () => ({ ok: false, status: 403, json: async () => ({}) }),
  });
  assert.equal(result.connection.status, "expired");
  assert.equal(result.connection.failure, "permission_error");
  assert.deepEqual(result.projects, []);
});

test("isolates storage read and write failures from a successful live query", async () => {
  const explodingPersistence = {
    load: async () => { throw new Error("private storage details"); },
    cleanup: async () => { throw new Error("private storage details"); },
    recordSuccess: async () => { throw new Error("private storage details"); },
  };
  const result = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source-id",
    persistence: explodingPersistence,
    now: () => successAt,
    fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ results: [notionPage()] }) }),
  });
  assert.equal(result.connection.status, "connected");
  assert.doesNotMatch(JSON.stringify(result), /private storage details/);
});

test("keeps the memory success as fallback when persistence is unavailable", async () => {
  const unavailable = {
    load: async () => { throw new Error("unavailable"); },
    cleanup: async () => {},
    recordSuccess: async () => { throw new Error("unavailable"); },
    recordFailure: async () => { throw new Error("unavailable"); },
  };
  await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source-id",
    persistence: unavailable,
    now: () => successAt,
    fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ results: [notionPage()] }) }),
  });
  const result = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source-id",
    persistence: unavailable,
    now: () => "2026-09-27T04:00:31.000Z",
    fetchImpl: async () => ({ ok: false, status: 403, json: async () => ({}) }),
  });
  assert.equal(result.connection.status, "stale");
  assert.equal(result.connection.lastSuccessAt, successAt);
  assert.equal(result.projects[0].id, "YQ-20");
});

// Compatibility with a historical string-valued row is read-only; the existing normalizer only exposes presence.
test("reading an English evidence label never overwrites legacy Korean snapshot JSON", async () => {
  const {sqlite,binding}=createMigratedD1();
  try {
    const raw=JSON.stringify([project({evidence:"사용자가 남긴 한국어 근거"})]);
    sqlite.prepare("INSERT INTO notion_snapshot (scope,schema_version,snapshot_json,content_hash,success_at,expires_at,retained_until) VALUES ('core-quests',1,?,'legacy-hash',?,?,?)").run(raw,successAt,"2026-09-28T04:00:00.000Z","2026-10-04T04:00:00.000Z");
    const before=sqlite.prepare("SELECT * FROM notion_snapshot").get();
    const result=await createD1NotionSnapshotStore(binding).load();
    assert.equal(result.projects[0].evidence,"Registered");
    assert.equal(result.projects[0].name,project().name);
    assert.deepEqual(sqlite.prepare("SELECT * FROM notion_snapshot").get(),before);
  } finally {sqlite.close();}
});
