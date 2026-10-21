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

// UX-01 "지금 할 일" — project next actions, goals and reviews; calendar events are context only.
import { buildNowList, scheduleContext } from "../app/components/v2/home/focus.mjs";
import { summarizeWeather } from "../lib/integrations/weather.mjs";

const project = (id, extra = {}) => ({ id, title: `project ${id}`, status: "active", archivedAt: null, nextAction: null, plannedOn: null, pinned: false, execution: null, ...extra });

test("now list: overdue first, project actions due/planned today, pinned, reviews; nothing without a next action", () => {
  const list = buildNowList({
    todayIso: "2026-10-20",
    projects: [
      project("late", { execution: { nextStepTitle: "late step", nextStepDueOn: "2026-10-18", blockedCount: 0, overdueCount: 1 } }),
      project("today", { execution: { nextStepTitle: "today step", nextStepDueOn: "2026-10-20", blockedCount: 0, overdueCount: 0 } }),
      project("planned", { nextAction: "write draft", plannedOn: "2026-10-20" }),
      project("pinned", { nextAction: "pinned action", pinned: true }),
      project("future", { nextAction: "later", plannedOn: "2026-10-25" }),
      project("empty", { pinned: true }),
      project("paused", { status: "paused", nextAction: "x", plannedOn: "2026-10-20" }),
    ],
    goals: [{ id: "g", title: "goal tomorrow", targetDate: "2026-10-21", status: "active" }],
    lamEntries: [{ id: "r", topic: "review", reviewDate: "2026-10-20" }],
  });
  assert.deepEqual(list.map(item => item.id), ["project-late", "project-today", "project-planned", "project-pinned", "lam-r", "goal-g"]);
  assert.equal(list[0].hasStep, true);
  assert.equal(list[2].hasStep, false);
  assert.ok(list.every(item => item.reason && item.href));
});

test("schedule context never creates to-dos: current event, next within 3h, else null", () => {
  const ev = (title, start, end, allDay = false) => ({ title, start, end, allDay });
  const now = Date.parse("2026-10-20T10:30:00+09:00");
  assert.equal(scheduleContext([ev("회의", "2026-10-20T10:00:00+09:00", "2026-10-20T11:00:00+09:00")], now).kind, "current");
  assert.match(scheduleContext([ev("치과", "2026-10-20T12:00:00+09:00", "2026-10-20T13:00:00+09:00")], now).text, /12:00 치과 · 90분 남음/);
  assert.equal(scheduleContext([ev("저녁", "2026-10-20T19:00:00+09:00", "2026-10-20T20:00:00+09:00"), ev("종일", "2026-10-20", "2026-10-21", true)], now), null);
});

test("compact weather keeps the value honest and the source for attribution", () => {
  assert.equal(summarizeWeather(null).text, "Weather off");
  const w = summarizeWeather({ state: "current", location: { label: "화성시" }, data: { temperature: 18.4, feelsLike: 17, precipitation: 0, weatherCode: 0, basisAt: "2026-10-20T03:15:00Z", attribution: { name: "Open-Meteo", url: "https://open-meteo.com/" } } });
  assert.equal(w.text, "화성시 18° · Clear", "the saved place name stays as written");
  assert.match(w.detail, /Feels like 17° · Rain 0 mm · as of 12:15/);
  assert.equal(w.attribution.name, "Open-Meteo");
  assert.equal(summarizeWeather({ state: "unavailable", code: "upstream", location: { label: "화성시" } }).tone, "danger");
});
