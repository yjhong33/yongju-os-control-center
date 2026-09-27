import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCapability, verifiedCompletionHistory } from "../lib/mission-control-status.mjs";

test("keeps only the four normalized capability states", () => {
  const states = ["available", "limited", "planned", "disabled", "unknown"].map((status) =>
    normalizeCapability({ status }, new Date("2026-09-28T00:00:00Z")).status,
  );
  assert.deepEqual(states, ["limited", "limited", "planned", "disabled", "planned"]);
});

test("requires fresh verification evidence before marking a capability available", () => {
  const now = new Date("2026-09-28T00:00:00Z");
  assert.equal(normalizeCapability({ status: "available", verifiedAt: "2026-09-27T23:00:00Z", evidence: true }, now).status, "available");
  assert.equal(normalizeCapability({ status: "available", verifiedAt: "2026-09-27T23:00:00Z" }, now).status, "limited");
  assert.equal(normalizeCapability({ status: "available", verifiedAt: "2026-09-26T23:00:00Z", evidence: true }, now).status, "limited");
});

test("sorts verified completions newest first and rejects false completion", () => {
  const result = verifiedCompletionHistory([
    { task: "old", completedAt: "2026-09-26T00:00:00Z", summary: "old", verified: true },
    { task: "false", completedAt: "2026-09-29T00:00:00Z", summary: "missing evidence", verified: false },
    { task: "new", completedAt: "2026-09-28T00:00:00Z", summary: "new", verified: true },
    { task: "empty", verified: true },
  ]);
  assert.deepEqual(result.map((item) => item.task), ["new", "old"]);
});

