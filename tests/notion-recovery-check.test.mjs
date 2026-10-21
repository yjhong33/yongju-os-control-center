import test from "node:test";
import assert from "node:assert/strict";
import { deriveRecoveryCheck } from "../lib/notion/recovery-check.mjs";
import { createD1NotionSnapshotStore } from "../lib/notion/notion-snapshot-store.mjs";
import { readNotionSnapshot, resetNotionReadStateForTests } from "../lib/notion/notion-read-adapter.mjs";

const cases = [
  ["available", "healthy", "Keep the current state", false],
  ["empty", "waiting", "Wait for a live re-read", false],
  ["stale", "waiting", "Wait for a live re-read", false],
  ["expired", "attention", "Wait for a live re-read", false],
  ["schema_mismatch", "blocked", "Review the previous Worker version", true],
  ["migration_missing", "blocked", "Check migrations", true],
  ["unavailable", "attention", "Check D1 availability", true],
];

for (const [status, verdict, action, approvalRequired] of cases) {
  test(`maps ${status} to a non-destructive recommendation`, () => {
    const check = deriveRecoveryCheck({ status }, "connected");
    assert.deepEqual(check, {
      mode: "inspection_only",
      verdict,
      recommendedAction: action,
      approvalRequired,
      livePathAvailable: true,
      automaticAction: false,
    });
  });
}

test("classifies a missing migration without exposing the raw SQLite error", async () => {
  const missing = {
    prepare() {
      return { bind() { return { first: async () => { throw new Error("no such table: private_name"); } }; } };
    },
    batch: async () => [],
  };
  const health = await createD1NotionSnapshotStore(missing).observe("2026-09-28T00:00:00.000Z");
  assert.equal(health.status, "migration_missing");
  assert.doesNotMatch(JSON.stringify(health), /private_name|no such table/);
});

test("keeps live connected while a missing migration is reported separately", async () => {
  const persistence = {
    load: async () => { throw new Error("no such table: secret"); },
    cleanup: async () => { throw new Error("no such table: secret"); },
    recordSuccess: async () => { throw new Error("no such table: secret"); },
    observe: async () => ({
      available: false,
      status: "migration_missing",
      schemaVersion: null,
      lastStoredAt: null,
      lastAttemptAt: null,
      lastFailure: null,
    }),
  };
  const result = await readNotionSnapshot({
    token: "secret-token",
    dataSourceId: "private-source",
    persistence,
    now: () => "2026-09-28T00:00:00.000Z",
    fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ results: [] }) }),
  });
  assert.equal(result.connection.status, "empty");
  assert.equal(result.persistence.status, "migration_missing");
  assert.equal(result.recoveryCheck.recommendedAction, "Check migrations");
  assert.equal(result.recoveryCheck.automaticAction, false);
  assert.doesNotMatch(JSON.stringify(result), /secret-token|private-source|no such table/);
});

test.afterEach(() => resetNotionReadStateForTests());
