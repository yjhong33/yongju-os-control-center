import test from "node:test";
import assert from "node:assert/strict";
import { featureStatus, normalizeExecutionBoard, normalizeFeatureStatus, verifiedRecentRuns } from "../lib/mission-control-status.mjs";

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
  assert.deepEqual(normalizeExecutionBoard([]), []);
});

test("removes unverified completed work", () => {
  assert.deepEqual(normalizeExecutionBoard([{ id: "x", title: "미검증", status: "completed", verified: false, updatedAt: "2026-09-28T06:00:00+09:00" }]), []);
});

test("requires a live source before showing approval required", () => {
  const [placeholder] = normalizeExecutionBoard([{ id: "x", title: "승인", status: "approval_required", approvalSource: "placeholder", verified: false, updatedAt: "2026-09-28T06:00:00+09:00" }]);
  const [live] = normalizeExecutionBoard([{ id: "y", title: "승인", status: "approval_required", approvalSource: "live", verified: false, updatedAt: "2026-09-28T06:00:00+09:00" }]);
  assert.equal(placeholder.status, "next");
  assert.equal(live.status, "approval_required");
});

test("prioritizes active work and sorts equal states newest first", () => {
  const board = normalizeExecutionBoard([
    { id: "old", title: "이전", status: "next", verified: false, updatedAt: "2026-09-28T05:00:00+09:00" },
    { id: "active", title: "진행", status: "in_progress", verified: false, updatedAt: "2026-09-28T04:00:00+09:00" },
    { id: "new", title: "다음", status: "next", verified: false, updatedAt: "2026-09-28T06:00:00+09:00" },
  ]);
  assert.deepEqual(board.map((item) => item.id), ["active", "new", "old"]);
});
