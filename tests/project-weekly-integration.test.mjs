// Project execution sync labels and weekly concept helpers. Pure functions, no network.
import assert from "node:assert/strict";
import test from "node:test";
import { PROJECT_EXECUTION_BACKEND, SITE_SAVE, describeNotionSync, outboxForLink } from "../lib/integrations/project-execution.mjs";
import { WEEKLY_BACKEND, resolveWeek, validateConcept, weekRangeLabel, weekStartOf } from "../lib/integrations/weekly-concept.mjs";

test("site save and Notion sync are reported separately; a site save is never a Notion success", () => {
  assert.equal(PROJECT_EXECUTION_BACKEND.available, false);
  assert.match(SITE_SAVE.saved.label, /^Saved$/);
  assert.doesNotMatch(SITE_SAVE.saved.label, /Notion/);
  assert.match(describeNotionSync({ link: null }).label, /No Notion link · saved on site only/);
  assert.match(describeNotionSync({ link: undefined }).label, /Notion link unknown/);
  const link = { pageId: "p", readState: "live_verified", evidence: "notion_remote" };
  assert.match(describeNotionSync({ link: { ...link, readState: "unverified" } }).label, /read check pending/);
  assert.match(describeNotionSync({ link, approval: { liveApproved: false } }).label, /sending not approved/);
  assert.match(describeNotionSync({ link, approval: { liveApproved: true }, outbox: { state: "pending" } }).label, /Queued for Notion · preview needed/);
  assert.match(describeNotionSync({ link, outbox: { state: "applied", verificationBasis: "mock_requery" } }).label, /Mock sync · not real/);
  assert.match(describeNotionSync({ link, outbox: { state: "applied", verificationBasis: "notion_requery" } }).label, /Confirmed in Notion/);
  assert.match(describeNotionSync({ link, outbox: { state: "unknown" } }).detail, /isn’t resent automatically/);
});

test("outbox rows are not ordered by version: an old applied row never reads as the current change", () => {
  const real = { verificationBasis: "notion_requery", source: "notion_remote" };
  const link = { pageId: "p", readState: "live_verified", evidence: "notion_remote" }, approval = { liveApproved: true };
  const show = rows => { const r = outboxForLink(rows, "L"); return describeNotionSync({ link, approval, outbox: r.active, history: r.applied }); };
  // Old applied (row version 5) + new pending (row version 1): the pending change wins, the apply stays history.
  assert.deepEqual(outboxForLink([{ itemId: "L", state: "applied", version: 5, ...real }, { itemId: "L", state: "pending", version: 1 }], "L"), { active: { state: "pending", verificationBasis: null }, applied: 1 });
  assert.match(show([{ itemId: "L", state: "applied", version: 5, ...real }, { itemId: "L", state: "pending", version: 1 }]).label, /Queued for Notion · preview needed/);
  assert.match(show([{ itemId: "L", state: "applied", version: 9, ...real }, { itemId: "L", state: "conflict", version: 1 }]).label, /^Notion: conflict/);
  assert.match(show([{ itemId: "L", state: "applied", version: 9, ...real }, { itemId: "L", state: "unknown", version: 2 }]).label, /^Notion: result unknown/);
  const history = show([{ itemId: "L", state: "applied", version: 5, ...real }, { itemId: "other", state: "pending", version: 1 }]);
  assert.match(history.label, /Nothing queued · earlier applies exist/);
  assert.doesNotMatch(history.label + history.detail, /Confirmed in Notion|(?<!shown as )synced|applied successfully/);
  assert.equal(outboxForLink([{ itemId: "L", state: "applied", verificationBasis: "mock_requery", source: "local_fixture" }], "L").applied, 0, "mock applies are not history");
  assert.match(describeNotionSync({ link, approval, outboxRead: false }).label, /Notion queue unknown/);
  assert.match(describeNotionSync({ link: null, history: 3 }).label, /No Notion link/);
});

test("weekly concept: KST Monday weeks, labels, validation; no backend yet", () => {
  assert.equal(WEEKLY_BACKEND.available, false);
  assert.equal(weekStartOf("2026-10-08"), "2026-10-05");
  assert.equal(weekStartOf("2026-10-11"), "2026-10-05", "Sunday belongs to the week starting Monday");
  assert.equal(resolveWeek("2026-09-30", "2026-10-08"), "2026-09-28");
  assert.equal(resolveWeek("bad", "2026-10-08"), "2026-10-05");
  assert.equal(weekRangeLabel("2026-10-05"), "October 5 – October 11");
  assert.deepEqual(validateConcept({ title: " ", body: "" }), { title: "Enter a title." });
  assert.deepEqual(Object.keys(validateConcept({ title: "x".repeat(201), body: "", projectIds: Array(11).fill("p") })).sort(), ["projectIds", "title"]);
  assert.deepEqual(validateConcept({ title: "집중", body: "내용", projectIds: ["p1"], retrospective: "" }), {});
});

function fake(routes) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ method: init.method, url, body: init.body ? JSON.parse(init.body) : undefined });
    const [status, payload] = routes[`${init.method} ${url}`] ?? [404, null];
    return { ok: status < 400, status, json: async () => { if (payload === null) throw new Error("html"); return payload; } };
  };
  return { fetchImpl, calls };
}

test("project execution source follows project-execution-weekly.md and never sends desired/base/owner", async () => {
  const { createProjectExecutionSource, changedFields } = await import("../lib/integrations/project-execution.mjs");
  const item = { id: "p1", status: "active", nextAction: null, plannedOn: null, version: "2026-10-08T00:00:00.000Z" };
  const { fetchImpl, calls } = fake({
    "GET /api/projects": [200, { ok: true, items: [item] }],
    "PATCH /api/projects/p1": [200, { ok: true, item: { ...item, nextAction: "A", version: "2026-10-08T00:00:01.000Z" }, dispatched: 0 }],
    "GET /api/notion/outbox": [200, { ok: true, items: [], repositoryVersion: 7 }],
    "POST /api/projects/p1/notion-pending": [428, { ok: false, code: "unverified" }],
  });
  const source = createProjectExecutionSource({ fetchImpl });
  assert.deepEqual(await source.list(), [item]);
  await source.update("p1", { expectedVersion: item.version, nextAction: "A" });
  await assert.rejects(source.enqueueNotion("p1", { expectedVersion: "v2", fields: ["next_action"] }), e => e.code === "unverified" && e.status === 428);
  assert.deepEqual(calls.filter(c => c.body).map(c => [c.method, c.url, c.body]), [
    ["PATCH", "/api/projects/p1", { expectedVersion: item.version, nextAction: "A" }],
    ["POST", "/api/projects/p1/notion-pending", { expectedVersion: "v2", expectedRevision: 7, fields: ["next_action"], confirmed: true }],
  ]);
  assert.equal(await createProjectExecutionSource({ fetchImpl: fake({}).fetchImpl }).list(), null, "absent route → read-only panel");
  assert.deepEqual(changedFields({ status: "active", nextAction: null, plannedOn: null }, { status: "paused", nextAction: "B", plannedOn: null }), ["status", "next_action"]);
});

test("weekly source: projects/retrospective saved per contract, history filtered before the week, conflict code kept", async () => {
  const { createWeeklyHttpSource, CAPABILITIES } = await import("../lib/integrations/weekly-concept.mjs");
  const row = { weekStart: "2026-09-28", title: "지난 주", body: "b", version: 2, createdAt: "x", updatedAt: "y" };
  const { fetchImpl, calls } = fake({
    "GET /api/weekly-concepts?weekStart=2026-10-05": [200, { ok: true, item: null, weekStart: "2026-10-05" }],
    "GET /api/weekly-concepts?history=1": [200, { ok: true, items: [{ ...row, weekStart: "2026-10-05" }, row] }],
    "PUT /api/weekly-concepts": [409, { ok: false, code: "version_conflict" }],
  });
  const source = createWeeklyHttpSource({ fetchImpl });
  assert.deepEqual(CAPABILITIES, { projects: true, retrospective: true });
  assert.equal(await source.load("2026-10-05"), null);
  assert.deepEqual((await source.listBefore("2026-10-05")).map(i => i.weekStart), ["2026-09-28"]);
  await assert.rejects(source.save({ weekStart: "2026-10-05", title: "t", body: "b", projectIds: ["p"], retrospective: "r", expectedVersion: 0 }), e => e.code === "version_conflict");
  assert.deepEqual(calls.at(-1).body, { weekStart: "2026-10-05", title: "t", body: "b", expectedVersion: 0, projectIds: ["p"], retrospective: "r" });
  await assert.rejects(createWeeklyHttpSource({ fetchImpl: fake({}).fetchImpl }).load("2026-10-05"), e => e.code === "route_missing");
});

test("weather line: real value with basis, skipped lookup is not a failure, error stays an error", async () => {
  const { describeWeather } = await import("../lib/integrations/weather.mjs");
  assert.equal(describeWeather({ state: "not_connected", location: null }).text, "Weather off");
  assert.match(describeWeather({ state: "unavailable", location: { label: "서울" }, data: null, code: null }).text, /^Waiting for 서울 weather$/);
  assert.match(describeWeather({ state: "unavailable", location: { label: "서울" }, data: null, code: "weather_unavailable" }).text, /^서울 weather unavailable$/);
  const live = describeWeather({ state: "current", location: { label: "서울" }, data: { temperature: 12.4, feelsLike: 11.2, precipitation: 0, weatherCode: 0, basisAt: "2026-10-15T16:45:00+09:00", source: "open_meteo", attribution: { name: "Open-Meteo", url: "https://open-meteo.com/" } } });
  assert.equal(live.text, "서울 12° Clear", "the saved place name stays as written");
  assert.match(live.detail, /as of 16:45/);
});
