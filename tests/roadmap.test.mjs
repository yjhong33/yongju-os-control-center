import test from "node:test";
import assert from "node:assert/strict";
import { ROADMAP_ITEMS, currentFocusItem, groupRoadmapByPeriod, validateRoadmapItems } from "../lib/roadmap/roadmap.mjs";

test("the shipped roadmap items are well-formed", () => {
  assert.equal(validateRoadmapItems(ROADMAP_ITEMS), true);
  assert.ok(ROADMAP_ITEMS.length > 0);
});

test("rejects an item with an unknown status instead of silently accepting it", () => {
  assert.equal(validateRoadmapItems([{ id: "x", period: "이번 주", title: "제목", status: "shipped" }]), false);
});

test("groups items by period while preserving order", () => {
  const groups = groupRoadmapByPeriod([
    { id: "a", period: "이번 주", title: "A", status: "in_progress" },
    { id: "b", period: "다음", title: "B", status: "planned" },
    { id: "c", period: "이번 주", title: "C", status: "planned" },
  ]);
  assert.deepEqual(groups.map((group) => group.period), ["이번 주", "다음"]);
  assert.deepEqual(groups[0].items.map((item) => item.id), ["a", "c"]);
});

test("picks the in-progress item first, falls back to planned, and is null when empty", () => {
  assert.equal(currentFocusItem([{ id: "a", status: "planned" }, { id: "b", status: "in_progress" }]).id, "b");
  assert.equal(currentFocusItem([{ id: "a", status: "planned" }]).id, "a");
  assert.equal(currentFocusItem([]), null);
});
