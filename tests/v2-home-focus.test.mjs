import assert from "node:assert/strict";
import test from "node:test";
import { buildFocusCandidates } from "../app/components/v2/home/focus.mjs";

const goal = (id, targetDate, status = "active") => ({ id, title: `goal ${id}`, targetDate, status });

test("orders overdue → due today/tomorrow → review due, as in D-10", () => {
  const list = buildFocusCandidates({
    todayIso: "2026-10-06",
    goals: [goal("later", "2026-10-20"), goal("tomorrow", "2026-10-07"), goal("today", "2026-10-06"), goal("old", "2026-10-01"), goal("older", "2026-09-30")],
    lamEntries: [{ id: "r", topic: "review", reviewDate: "2026-10-06" }, { id: "f", topic: "future", reviewDate: "2026-10-09" }],
  });
  assert.deepEqual(list.map(item => item.id), ["goal-older", "goal-old", "goal-today", "goal-tomorrow", "lam-r"]);
  assert.equal(list[0].badge, "지연 6일");
  assert.equal(list[2].badge, "오늘 마감");
  assert.equal(list[3].badge, "내일 마감");
});

test("ignores completed goals, goals without dates and future reviews", () => {
  const list = buildFocusCandidates({ todayIso: "2026-10-06", goals: [goal("done", "2026-10-01", "completed"), goal("nodate", null)], lamEntries: [{ id: "x", topic: "t", reviewDate: null }] });
  assert.deepEqual(list, []);
});

test("every candidate links to an existing page and states its reason", () => {
  const list = buildFocusCandidates({ todayIso: "2026-10-06", goals: [goal("a", "2026-10-01")], lamEntries: [{ id: "b", topic: "t", reviewDate: "2026-10-05" }] });
  for (const item of list) {
    assert.ok(["/life#goals", "/lam-journal"].includes(item.href));
    assert.ok(item.reason && item.source && item.badge);
  }
});
