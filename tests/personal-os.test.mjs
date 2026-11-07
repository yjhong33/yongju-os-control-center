import assert from "node:assert/strict";
import test from "node:test";
import {
  addDays, computeInsights, dayLabel, experimentDay, filterTasks, getHabitState, HABITS, isOverdue, isReflectionDirty,
  kstToday, nextOneTapState, rangeDays, reflectionFilledCount, streakBefore, tasksForDay, timeWindow,
} from "../lib/personal-os/model.mjs";
import { createDemoAdapter } from "../lib/personal-os/demo-adapter.mjs";

test("KST date ignores client time zone at the midnight boundary", () => {
  assert.equal(kstToday(new Date("2026-11-05T14:59:59Z")), "2026-11-05");
  assert.equal(kstToday(new Date("2026-11-05T15:00:00Z")), "2026-11-06");
});

test("experiment day boundaries: before, Day 1, Day 30, ended", () => {
  assert.deepEqual(experimentDay("2026-11-05"), { phase: "before", dayN: null, daysUntil: 1 });
  assert.equal(dayLabel("2026-11-06"), "Day 1 / 30");
  assert.equal(dayLabel("2026-12-05"), "Day 30 / 30");
  assert.equal(experimentDay("2026-12-06").phase, "ended");
  assert.equal(dayLabel("2026-11-03"), "D-3 · 실험 준비");
});

test("time windows follow KST hours", () => {
  assert.equal(timeWindow(6), "morning");
  assert.equal(timeWindow(12), "day");
  assert.equal(timeWindow(20), "evening");
  assert.equal(timeWindow(2), "evening");
});

test("missing habit log is unknown, never failure; one-tap toggles success ⇄ unknown", () => {
  assert.equal(getHabitState({}, "wake", "2026-11-06"), "unknown");
  assert.equal(nextOneTapState("unknown"), "success");
  assert.equal(nextOneTapState("success"), "unknown");
  assert.equal(nextOneTapState("failure"), "success");
  assert.equal(nextOneTapState("not_applicable"), "success");
});

test("overdue is derived and the task stays open", () => {
  const task = { id: "a", status: "open", dueDate: "2026-11-06", priority: false };
  assert.equal(isOverdue(task, "2026-11-07"), true);
  assert.equal(task.status, "open");
  assert.equal(isOverdue({ ...task, status: "completed" }, "2026-11-07"), false);
  assert.equal(isOverdue({ ...task, dueDate: null }, "2026-11-07"), false);
  assert.deepEqual(filterTasks([task], "overdue", "2026-11-07").map((t) => t.id), ["a"]);
});

test("today list keeps priority/overdue first and completed-that-day last", () => {
  const tasks = [
    { id: "done", status: "completed", dueDate: "2026-11-07", completedOn: "2026-11-07" },
    { id: "later", status: "open", dueDate: "2026-11-09" },
    { id: "today", status: "open", dueDate: "2026-11-07" },
    { id: "late", status: "open", dueDate: "2026-11-05" },
    { id: "star", status: "open", dueDate: null, priority: true },
    { id: "hold", status: "on_hold", dueDate: "2026-11-07" },
  ];
  assert.deepEqual(tasksForDay(tasks, "2026-11-07", "2026-11-07").map((t) => t.id), ["star", "late", "today", "done"]);
});

test("habit success rate excludes unknown and N/A; coverage reported separately", () => {
  const logs = {
    "wake:2026-11-06": { state: "success" },
    "wake:2026-11-07": { state: "failure", causes: ["피곤"] },
    "wake:2026-11-08": { state: "not_applicable" },
    "wake:2026-11-09": { state: "success" },
  };
  const insights = computeInsights({ logs, endDate: "2026-11-12", range: 7 });
  const wake = insights.habits.find((h) => h.habitId === "wake");
  assert.equal(wake.rate, 2 / 3);
  assert.equal(wake.recorded, 4);
  assert.equal(wake.coverage, 4 / 7);
  assert.equal(wake.days, 7);
  assert.equal(wake.unknown, 3);
  assert.equal(insights.recordedDays, 4);
  assert.equal(insights.ready, true);
});

test("insufficient data: rate stays null and Insights is not ready", () => {
  const insights = computeInsights({ logs: { "wake:2026-11-06": { state: "success" } }, endDate: "2026-11-07", range: 7 });
  assert.equal(insights.ready, false);
  assert.equal(insights.habits[0].rate, null);
  assert.equal(insights.causes.ready, false);
});

test("range is clipped to the experiment period", () => {
  assert.deepEqual(rangeDays("2026-11-07", 7), ["2026-11-06", "2026-11-07"]);
  assert.deepEqual(rangeDays("2026-11-01", 7), []);
  assert.equal(rangeDays("2026-12-20", 30).length, 30);
  assert.equal(rangeDays("2026-12-20", 30).at(-1), "2026-12-05");
});

test("avoidance evidence is verbatim saved text only", () => {
  const reflections = { "2026-11-06": { answers: ["", "", "", "  운동을 미뤘다 ", "", ""], freeText: "" } };
  const insights = computeInsights({ reflections, endDate: "2026-11-07" });
  assert.deepEqual(insights.avoidance, [{ date: "2026-11-06", text: "운동을 미뤘다" }]);
});

test("streak counts consecutive successes before a date", () => {
  const logs = { "wake:2026-11-06": { state: "success" }, "wake:2026-11-07": { state: "success" } };
  assert.equal(streakBefore(logs, "wake", "2026-11-08"), 2);
  assert.equal(streakBefore(logs, "wake", "2026-11-07"), 1);
});

test("reflection dirty check and filled count", () => {
  const saved = { answers: ["a", "", "", "", "", ""], freeText: "" };
  assert.equal(isReflectionDirty(saved, saved), false);
  assert.equal(isReflectionDirty({ ...saved, freeText: "x" }, saved), true);
  assert.equal(isReflectionDirty({ answers: [], freeText: "" }, undefined), false);
  assert.equal(reflectionFilledCount(saved), 1);
});

test("demo adapter: unknown and failure are distinct in data", async () => {
  const adapter = createDemoAdapter({ today: "2026-11-07", latencyMs: 0 });
  await adapter.setHabitLog({ habitId: "wake", date: "2026-11-07", state: "failure", causes: ["피곤", "피곤"] });
  let snapshot = await adapter.load();
  assert.deepEqual(snapshot.habitLogs["wake:2026-11-07"], { state: "failure", causes: ["피곤"] });
  await adapter.setHabitLog({ habitId: "wake", date: "2026-11-07", state: "unknown" });
  snapshot = await adapter.load();
  assert.equal(snapshot.habitLogs["wake:2026-11-07"], undefined);
  await assert.rejects(adapter.setHabitLog({ habitId: "wake", date: "2026-11-07", state: "done" }), { code: "invalid_state" });
});

test("demo adapter: logs stay independent by date", async () => {
  const adapter = createDemoAdapter({ today: "2026-11-07", latencyMs: 0 });
  await adapter.setHabitLog({ habitId: "water", date: "2026-11-06", state: "success" });
  await adapter.setHabitLog({ habitId: "water", date: "2026-11-07", state: "not_applicable" });
  const { habitLogs } = await adapter.load();
  assert.equal(habitLogs["water:2026-11-06"].state, "success");
  assert.equal(habitLogs["water:2026-11-07"].state, "not_applicable");
});

test("demo adapter: simulated failure does not mutate data", async () => {
  const adapter = createDemoAdapter({ today: "2026-11-07", latencyMs: 0 });
  adapter.setFailMode(true);
  await assert.rejects(adapter.updateTask("demo-t1", { status: "completed", completedOn: "2026-11-07" }), { code: "demo_simulated_failure" });
  await assert.rejects(adapter.saveReflection("2026-11-07", { answers: ["x"], freeText: "" }), { code: "demo_simulated_failure" });
  const snapshot = await adapter.load();
  assert.equal(snapshot.tasks.find((t) => t.id === "demo-t1").status, "open");
  assert.equal(snapshot.reflections["2026-11-07"], undefined);
});

test("demo adapter: clientMutationId makes retries idempotent", async () => {
  let n = 0;
  const adapter = createDemoAdapter({ today: "2026-11-07", latencyMs: 0, seed: false, idFactory: () => `id-${(n += 1)}` });
  const first = await adapter.createTask({ title: "중복 방지", dueDate: "2026-11-07", clientMutationId: "m1" });
  const retry = await adapter.createTask({ title: "중복 방지", dueDate: "2026-11-07", clientMutationId: "m1" });
  assert.equal(first.id, retry.id);
  assert.equal((await adapter.load()).tasks.length, 1);
});

test("demo adapter: completion clears when reopened; validation rejects bad input", async () => {
  const adapter = createDemoAdapter({ today: "2026-11-07", latencyMs: 0 });
  await adapter.updateTask("demo-t1", { status: "completed", completedOn: "2026-11-07" });
  const reopened = await adapter.updateTask("demo-t1", { status: "open" });
  assert.equal(reopened.completedOn, null);
  await assert.rejects(adapter.createTask({ title: "  " }), { code: "invalid_title" });
  await assert.rejects(adapter.updateTask("demo-t1", { dueDate: "2026-13-01" }), { code: "invalid_date" });
  assert.equal(HABITS.length, 5);
  assert.equal(addDays("2026-11-30", 1), "2026-12-01");
});
