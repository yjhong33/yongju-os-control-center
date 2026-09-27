import test from "node:test";
import assert from "node:assert/strict";
import { featureStatus, normalizeFeatureStatus, verifiedRecentRuns } from "../lib/mission-control-status.mjs";

test("maps every required feature to a normalized status", () => {
  const normalized = normalizeFeatureStatus();
  assert.equal(normalized.length, 8);
  assert.deepEqual(new Set(normalized.map((item) => item.status)), new Set(["available", "planned", "disabled"]));
  assert.equal(featureStatus.find((item) => item.id === "command-run").status, "planned");
  assert.equal(featureStatus.find((item) => item.id === "notion-write").status, "disabled");
});

test("does not present invalid or unverified records as completed", () => {
  const runs = verifiedRecentRuns([
    { task: "Task 10", completedAt: "2026-09-28T02:00:00+09:00", verified: false },
    { task: "Task X", completedAt: "not-a-date", verified: true },
  ]);
  assert.deepEqual(runs, []);
});

test("sorts verified completion records newest first", () => {
  const runs = verifiedRecentRuns([
    { task: "Task 08", completedAt: "2026-09-28T01:00:00+09:00", verified: true },
    { task: "Task 09", completedAt: "2026-09-28T02:00:00+09:00", verified: true },
  ]);
  assert.deepEqual(runs.map((run) => run.task), ["Task 09", "Task 08"]);
});

test("empty states remain empty", () => {
  assert.deepEqual(normalizeFeatureStatus([]), []);
  assert.deepEqual(verifiedRecentRuns([]), []);
});

