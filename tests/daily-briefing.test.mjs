import test from "node:test";
import assert from "node:assert/strict";
import { buildDailyBriefing } from "../lib/home/daily-briefing.mjs";

const goals = [{ id: "g1", title: "월간 리포트 제출", targetDate: "2026-10-03" }];
const journal = [{ id: "j1", title: "장비 교육 메모", occurredAt: "2026-10-02" }];
const lamEntries = [{ id: "l1", topic: "CVD 기초", studyDate: "2026-10-02", reviewDate: "2026-10-05" }];

test("collects today's and tomorrow's items from goals, journal, and Lam entries", () => {
  const briefing = buildDailyBriefing({ goals, journal, lamEntries, todayIso: "2026-10-02" });
  assert.deepEqual(briefing.today.map((item) => item.type), ["journal", "lam"]);
  assert.deepEqual(briefing.tomorrow.map((item) => item.type), ["goal"]);
});

test("builds a day strip spanning the requested past and future window with item counts", () => {
  const briefing = buildDailyBriefing({ goals, journal, lamEntries, todayIso: "2026-10-02", pastDays: 2, futureDays: 3 });
  assert.equal(briefing.days.length, 6);
  assert.deepEqual(briefing.days.map((day) => day.date), ["2026-09-30", "2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04", "2026-10-05"]);
  const today = briefing.days.find((day) => day.isToday);
  assert.equal(today.date, "2026-10-02");
  assert.equal(today.hasItems, true);
  assert.equal(briefing.days.find((day) => day.date === "2026-10-05").hasItems, true);
  assert.equal(briefing.days.find((day) => day.date === "2026-09-30").hasItems, false);
});

test("returns empty lists when nothing is recorded for a date, never inventing items", () => {
  const briefing = buildDailyBriefing({ goals: [], journal: [], lamEntries: [], todayIso: "2026-10-02" });
  assert.deepEqual(briefing.today, []);
  assert.deepEqual(briefing.tomorrow, []);
  assert.equal(briefing.days.every((day) => day.hasItems === false), true);
});

test("rejects a malformed date instead of silently producing a wrong window", () => {
  assert.throws(() => buildDailyBriefing({ todayIso: "not-a-date" }), /INVALID_DATE/);
  assert.throws(() => buildDailyBriefing({ todayIso: undefined }), /INVALID_DATE/);
});
