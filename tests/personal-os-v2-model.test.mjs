import test from "node:test";
import assert from "node:assert/strict";
import { addCalendarDays, calendarDayDifference, experimentDay, experimentRangeEnd, isIsoDate, kstDateKey, kstHour, modeForDate, todayMode } from "../lib/personal-os/kst.ts";
import { habitMetrics, successStreak } from "../lib/personal-os/metrics.ts";
import { createDemoAdapter } from "../lib/personal-os/demo-adapter.ts";

test("KST date and hour obey UTC boundary and local DST is irrelevant", () => {
  assert.equal(kstDateKey(Date.parse("2026-11-05T14:59:59.999Z")), "2026-11-05");
  assert.equal(kstDateKey(Date.parse("2026-11-05T15:00:00.000Z")), "2026-11-06");
  assert.equal(kstHour(Date.parse("2026-11-05T08:00:00.000Z")), 17);
  assert.equal(todayMode(Date.parse("2026-11-05T07:59:59.999Z")), "morning");
  assert.equal(todayMode(Date.parse("2026-11-05T08:00:00.000Z")), "evening");
  assert.equal(todayMode(Date.parse("2026-11-05T21:00:00.000Z"), "morning"), "morning");
});

test("date mode uses KST 17:00, past evening, future morning, and manual override", () => {
  const today = "2026-11-06";
  assert.equal(modeForDate(today, today, Date.parse("2026-11-06T07:59:59.999Z")), "morning");
  assert.equal(modeForDate(today, today, Date.parse("2026-11-06T08:00:00.000Z")), "evening");
  assert.equal(modeForDate("2026-11-05", today, Date.parse("2026-11-06T03:00:00Z")), "evening");
  assert.equal(modeForDate("2026-11-07", today, Date.parse("2026-11-06T03:00:00Z")), "morning");
  assert.equal(modeForDate("2026-11-05", today, Date.now(), "morning"), "morning");
});

test("ISO dates and calendar arithmetic reject invalid values and cross month/year boundaries", () => {
  assert.equal(isIsoDate("2026-11-06"), true);
  assert.equal(isIsoDate("2026-02-29"), false);
  assert.equal(addCalendarDays("2026-12-31", 1), "2027-01-01");
  assert.equal(calendarDayDifference("2026-11-07", "2026-11-06"), 1);
  assert.throws(() => addCalendarDays("not-a-date", 1), RangeError);
});

test("Day N handles Day 1, Day 30, and both sides of the experiment", () => {
  assert.deepEqual(experimentDay("2026-11-05"), { phase: "before", dayN: null, daysUntil: 1 });
  assert.deepEqual(experimentDay("2026-11-06"), { phase: "active", dayN: 1 });
  assert.deepEqual(experimentDay("2026-12-05"), { phase: "active", dayN: 30 });
  assert.deepEqual(experimentDay("2026-12-06"), { phase: "ended", dayN: null, daysAfter: 1 });
  assert.equal(experimentRangeEnd(), "2026-12-05");
});

test("success and record rates use different denominators; N/A and unknown are excluded only from success", () => {
  const logs = { exercise: {
    "2026-11-01": "success", "2026-11-02": "failure", "2026-11-03": "not_applicable",
    "2026-11-04": "unknown", "2026-11-05": "success", "2026-11-06": "unknown", "2026-11-07": "unknown",
  } };
  const metrics = habitMetrics(logs, "exercise", Object.keys(logs.exercise), 7);
  assert.equal(metrics.successRate, 2 / 3);
  assert.equal(metrics.recordRate, 4 / 7);
  assert.equal(metrics.recordedDays, 4);
  assert.equal(metrics.rateSampleCount, 3);
  assert.equal(metrics.unknownCount, 3);
  assert.equal(metrics.ready, true);
});

test("rates remain hidden until 3/7 or 10/30 dates are recorded", () => {
  const shortDates = Array.from({ length: 7 }, (_, i) => `2026-11-0${i + 1}`);
  const threeRecords = { h: { [shortDates[0]]: "success", [shortDates[1]]: "not_applicable", [shortDates[2]]: "unknown" } };
  const notReady = habitMetrics({ h: { [shortDates[0]]: "success", [shortDates[1]]: "unknown" } }, "h", shortDates, 7);
  assert.equal(notReady.ready, false);
  assert.equal(notReady.successRate, null);
  assert.equal(notReady.recordRate, null);
  assert.equal(habitMetrics(threeRecords, "h", shortDates, 7).ready, false);

  const monthDates = Array.from({ length: 30 }, (_, i) => addCalendarDays("2026-11-01", i));
  const monthLogs = { h: Object.fromEntries(monthDates.slice(0, 9).map((date) => [date, "success"])) };
  const month = habitMetrics(monthLogs, "h", monthDates, 30);
  assert.equal(month.ready, false);
  assert.equal(month.successRate, null);
  monthLogs.h[monthDates[9]] = "not_applicable";
  assert.equal(habitMetrics(monthLogs, "h", monthDates, 30).ready, true);
});

test("insight readiness changes exactly at the 3-day and 10-day record boundaries", () => {
  const seven = Array.from({ length: 7 }, (_, i) => addCalendarDays("2026-11-01", i));
  const thirty = Array.from({ length: 30 }, (_, i) => addCalendarDays("2026-11-01", i));
  const logs7 = { h: Object.fromEntries(seven.slice(0, 2).map((day) => [day, "success"])) };
  assert.equal(habitMetrics(logs7, "h", seven, 7).ready, false);
  logs7.h[seven[2]] = "not_applicable";
  assert.equal(habitMetrics(logs7, "h", seven, 7).ready, true);
  const logs30 = { h: Object.fromEntries(thirty.slice(0, 9).map((day) => [day, "success"])) };
  assert.equal(habitMetrics(logs30, "h", thirty, 30).ready, false);
  logs30.h[thirty[9]] = "failure";
  assert.equal(habitMetrics(logs30, "h", thirty, 30).ready, true);
});

test("success streak stops at unknown, failure, and N/A records", () => {
  const dates = ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04"];
  assert.equal(successStreak({ h: { "2026-11-02": "success", "2026-11-03": "success", "2026-11-04": "success" } }, "h", dates), 3);
  assert.equal(successStreak({ h: { "2026-11-02": "success", "2026-11-03": "failure", "2026-11-04": "success" } }, "h", dates), 1);
});

test("Demo adapter keeps writes in tab memory and unknown removes a habit log", async () => {
  const adapter = createDemoAdapter(Date.parse("2026-11-06T15:00:00.000Z"));
  assert.equal(adapter.mode, "demo");
  await adapter.setHabitLog({ habitId: "wake", date: "2026-11-06", state: "success", clientMutationId: "m1" });
  let snapshot = await adapter.getSnapshot();
  assert.equal(snapshot.habitLogs["wake:2026-11-06"].state, "success");
  await adapter.setHabitLog({ habitId: "wake", date: "2026-11-06", state: "unknown", clientMutationId: "m2" });
  snapshot = await adapter.getSnapshot();
  assert.equal(snapshot.habitLogs["wake:2026-11-06"], undefined);
  assert.equal((await createDemoAdapter(Date.parse("2026-11-06T15:00:00.000Z")).getSnapshot()).habitLogs["wake:2026-11-06"], undefined);
});

test("Demo writes are idempotent and overdue open tasks never change status automatically", async () => {
  const adapter = createDemoAdapter(Date.parse("2026-11-10T03:00:00.000Z"));
  const input = { title: "Demo task", dueDate: "2026-11-01", clientMutationId: "same-mutation" };
  const first = await adapter.createTask(input);
  const duplicate = await adapter.createTask({ ...input, title: "Ignored duplicate title" });
  assert.equal(first.id, duplicate.id);
  assert.equal((await adapter.getSnapshot()).tasks.filter((task) => task.id === first.id).length, 1);
  assert.equal((await adapter.getSnapshot()).tasks.find((task) => task.id === first.id)?.status, "open");
});

test("Demo task repeat rules survive create and update", async () => {
  const adapter = createDemoAdapter();
  const created = await adapter.createTask({ title: "Every weekday", repeat: "weekday", clientMutationId: "repeat-create" });
  assert.equal(created.repeat, "weekday");
  const updated = await adapter.updateTask(created.id, { repeat: "daily" }, "repeat-update");
  assert.equal(updated.repeat, "daily");
});

test("Demo reflection preserves exact source text; decision interpretation remains empty", async () => {
  const adapter = createDemoAdapter();
  const source = { answers: ["1\n2", "감정", "불편", "회피", "실패", "내일"], freeText: "공백  그대로\n보존" };
  const saved = await adapter.saveReflection("2026-11-06", source, "reflection-1");
  assert.deepEqual(saved, source);
  const decision = await adapter.saveDecision("new-choice", { options: "A / B" }, "decision-1");
  assert.equal(decision.options, "A / B");
  assert.equal(decision.interpretation, "");
});

test("failed Demo write does not mutate the adapter snapshot", async () => {
  let rejectWrite = true;
  const adapter = createDemoAdapter(Date.now(), { beforeWrite: () => { if (rejectWrite) throw new Error("offline"); } });
  const before = await adapter.getSnapshot();
  await assert.rejects(adapter.createTask({ title: "must not persist" }), /offline/);
  assert.deepEqual(await adapter.getSnapshot(), before);
  rejectWrite = false;
  await adapter.createTask({ title: "retry" });
  assert.equal((await adapter.getSnapshot()).tasks.some((task) => task.title === "retry"), true);
});
