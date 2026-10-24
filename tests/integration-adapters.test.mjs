// Settings/calendar integration points. No network: Notion requests go to an injected fetch with contract-shaped data.
import assert from "node:assert/strict";
import test from "node:test";
import { NOT_CONNECTED, buildAppDateItems, calendarCreatePayload, monthGrid, shiftMonth, stepDate, weekDates, isIsoDate } from "../lib/integrations/calendar.mjs";
import { buildNotionSettingsModel, createNotionHttpSource, describeNotionError, OUTBOX_STATE } from "../lib/integrations/notion-settings.mjs";

test("calendar date helpers: Monday-first weeks, month clamp, view steps", () => {
  assert.deepEqual(weekDates("2026-10-08"), ["2026-10-05", "2026-10-06", "2026-10-07", "2026-10-08", "2026-10-09", "2026-10-10", "2026-10-11"]);
  const grid = monthGrid("2026-10-15");
  assert.equal(grid[0][0], "2026-09-28");
  assert.equal(grid.at(-1)[6], "2026-11-01");
  assert.equal(shiftMonth("2026-01-31", 1), "2026-02-28");
  assert.equal(stepDate("2026-10-06", "week", -1), "2026-09-29");
  assert.equal(stepDate("2026-10-06", "day", 1), "2026-10-07");
  assert.ok(isIsoDate("2026-02-28") && !isIsoDate("2026-02-30") && !isIsoDate("x"));
});

test("calendar shows only stored app dates and no Google events before IMPL-05", () => {
  assert.deepEqual(NOT_CONNECTED.events, []);
  const items = buildAppDateItems({
    goals: [{ id: "g1", title: "제출", targetDate: "2026-10-07", status: "active" }, { id: "g2", title: "날짜 없음", targetDate: null, status: "active" }, { id: "g3", title: "끝", targetDate: "2026-10-01", status: "completed" }],
    lamEntries: [{ id: "l1", topic: "CVD", reviewDate: "2026-10-06" }, { id: "l2", topic: "복습 없음", reviewDate: null }],
  });
  assert.deepEqual(items.map(i => [i.id, i.date, i.category, i.deadline, i.done]), [["goal-g3", "2026-10-01", "project", false, true], ["lam-l1", "2026-10-06", "learn", false, false], ["goal-g1", "2026-10-07", "project", true, false]]);
});

test("calendar create omits blank optional text fields while preserving entered values", () => {
  const base = { opId: "op", eventId: "event", title: "YONGJU 연결 검증 · 합성", description: "", location: "  ", start: "2026-10-19T09:00:00+09:00" };
  assert.deepEqual(calendarCreatePayload(base), { opId: "op", eventId: "event", title: "YONGJU 연결 검증 · 합성", start: "2026-10-19T09:00:00+09:00" });
  assert.deepEqual(calendarCreatePayload({ ...base, description: "검증용 설명", location: "화성" }), { ...base, description: "검증용 설명", location: "화성" });
});

test("real settings model holds stored values only and no targets/outbox", () => {
  const model = buildNotionSettingsModel({ configured: false, observed: { available: true, status: "empty", lastStoredAt: null, lastAttemptAt: "2026-10-06T00:00:00.000Z", lastFailure: "permission_error" } });
  assert.equal(model.connection.state, "not_configured");
  assert.equal(model.connection.questRead.failure, "Insufficient permission");
  assert.deepEqual([model.targets, model.outbox, model.conflicts, model.schedule.enabled], [[], null, [], false]);
});

const contract = {
  connection: { ok: true, source: "unverified", transport: "mock", liveApproved: false, writeFields: ["next_action"], scheduledRead: { state: "off", support: "unverified", registered: false } },
  targets: { ok: true, source: "mixed", items: [{ id: "t1", object_id: "0f1e2d3c-0000-4000-8000-000000000001", object_type: "data_source", status: "active", version: 3, readState: "mock_verified", lastReadAt: "2026-10-06T01:00:00.000Z", writeState: "unverified", source: "local_fixture" }] },
  outbox: { ok: true, source: "mixed", repositoryVersion: 7, items: [
    { id: "o1", targetId: "t1", itemId: "i1", state: "pending", version: 1, base: { next_action: "A" }, desired: { next_action: "B" }, source: "local_fixture" },
    { id: "o2", targetId: "t1", itemId: "i2", state: "unknown", version: 4, base: { next_action: "A" }, desired: { next_action: "C" }, source: "local_fixture" },
  ] },
  conflicts: { ok: true, source: "mixed", items: [{ id: "o3", itemId: "i3", state: "conflict", version: 2, base: { status: "active" }, desired: { status: "paused" }, notion: { status: "completed" } }] },
  mappings: { ok: true, source: "local_fixture", targetVersion: 3, mappingRevision: 1, items: [{ app_field: "status", property_id: "p1", notion_type: "status", options: { active: "x1" }, confirmed: 1 }], catalog: { p1: { name: "Status", type: "status", options: [{ id: "x1", name: "In progress" }] } } },
};

function fakeFetch(routes) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ method: init.method, url, body: init.body ? JSON.parse(init.body) : undefined });
    const key = `${init.method} ${url.replace("/api/notion", "")}`;
    const [status, payload] = routes[key] ?? [404, { ok: false, code: "not_found", source: "unverified" }];
    return { ok: status < 400, status, headers: new Headers({ "content-type": "application/json" }), json: async () => payload };
  };
  return { fetchImpl, calls };
}

test("missing route keeps the page on \"integration not ready\" (load → null)", async () => {
  const { fetchImpl, calls } = fakeFetch({});
  assert.equal(await createNotionHttpSource({ fetchImpl }).load(), null);
  assert.deepEqual(calls.map(c => `${c.method} ${c.url}`), ["GET /api/notion/connection"]);
});

test("a successful API response with zero targets is a real empty list, not a missing route", async () => {
  const { fetchImpl } = fakeFetch({
    "GET /connection": [200, { ...contract.connection, transport: "disabled", writeFields: [] }],
    "GET /targets": [200, { ok: true, items: [] }],
    "GET /outbox": [200, { ok: true, repositoryVersion: 0, items: [] }],
    "GET /conflicts": [200, { ok: true, items: [] }],
  });
  const model = await createNotionHttpSource({ fetchImpl }).load();
  assert.deepEqual(model.targets, []);
  assert.equal(model.connection.transport, "disabled");
});

test("Notion API status distinguishes auth, permission, route absence, HTML shell, and server errors", async () => {
  const source = response => createNotionHttpSource({ fetchImpl: async () => response });
  const json = (status, payload) => ({ ok: status < 400, status, headers: new Headers({ "content-type": "application/json; charset=utf-8" }), json: async () => payload });
  await assert.rejects(source(json(401, { ok: false, code: "unauthenticated" })).load(), e => e.code === "unauthenticated" && e.status === 401);
  await assert.rejects(source(json(403, { ok: false, code: "permission_error" })).load(), e => e.code === "permission_error" && e.status === 403);
  assert.equal(await source(json(404, { ok: false, code: "not_found" })).load(), null, "only a JSON 404 for /connection means missing API route");
  await assert.rejects(source({ ok: true, status: 200, headers: new Headers({ "content-type": "text/html" }), json: async () => { throw Error("HTML response"); } }).load(), e => e.code === "invalid_api_response" && e.status === 200);
  await assert.rejects(source(json(503, { ok: false, code: "storage_unavailable" })).load(), e => e.code === "storage_unavailable" && e.status === 503);
  const targetMissing = createNotionHttpSource({ fetchImpl: async url => url.endsWith("/connection")
    ? json(200, contract.connection)
    : url.endsWith("/targets") ? json(404, { ok: false, code: "not_found" })
      : json(200, { ok: true, items: [] }) });
  await assert.rejects(targetMissing.load(), e => e.code === "not_found" && e.status === 404);
});

test("contract responses map to the view: mock is not shown as real, unknown/conflict kept", async () => {
  const { fetchImpl } = fakeFetch({ "GET /connection": [200, contract.connection], "GET /targets": [200, contract.targets], "GET /outbox": [200, contract.outbox], "GET /conflicts": [200, contract.conflicts], "GET /targets/t1/mappings": [200, contract.mappings], "GET /targets/t1/links": [200, { ok: true, source: "mixed", items: [{ id: "l1", target_id: "t1", project_id: "p1", page_id: "0f1e2d3c-0000-4000-8000-0000000000aa", version: 1, source: "local_fixture" }] }] });
  const model = await createNotionHttpSource({ fetchImpl }).load();
  assert.deepEqual(model.links.t1, [{ id: "l1", projectId: "p1", pageId: "0f1e2d3c-0000-4000-8000-0000000000aa", version: 1, evidence: "local_fixture" }]);
  assert.equal(model.connection.transport, "mock");
  assert.match(model.connection.capabilities, /Mock \(not real Notion\)/);
  assert.equal(model.targets[0].access, "read", "mock transport never grants limited write");
  assert.match(model.targets[0].note, /mock read only/);
  assert.deepEqual(model.outbox.items.map(i => [i.state, i.before, i.after]), [["pending", "A", "B"], ["unknown", "A", "C"]]);
  assert.match(OUTBOX_STATE.unknown.detail, /isn’t resent automatically/);
  assert.deepEqual([model.conflicts[0].app.value, model.conflicts[0].notion.value], ["Paused", "Completed"]);
  const status = model.mappings.t1.find(m => m.field === "status");
  assert.equal(status.state, "ok", "partial option mapping is allowed; only unmapped values are not written");
  assert.match(status.options, /1\/3 mapped · unmapped statuses aren’t written/);
  assert.deepEqual(model.statusOptions.t1.map(o => o.notion), ["In progress", null, null]);
});

test("action requests use contract URLs and bodies, never owner/permission fields", async () => {
  const ok = [200, { ok: true, source: "unverified" }];
  const { fetchImpl, calls } = fakeFetch({ "POST /targets": [201, { ok: true, source: "unverified", target: {} }], "POST /targets/t1/verify": ok, "POST /outbox/apply": ok, "POST /outbox/o2/retry": ok, "POST /conflicts/o3/resolve": ok, "POST /targets/t1/pull": [428, { ok: false, code: "live_approval_required", source: "unverified" }] });
  const source = createNotionHttpSource({ fetchImpl });
  await source.registerTarget("0f1e2d3c-0000-4000-8000-000000000001", "data_source");
  await source.verifyTarget("t1", 3);
  await source.apply({ previewId: "pv", previewVersion: 2, ids: ["o1"], expectedVersions: { o1: 2 }, requestKey: "k1" });
  await source.retry("o2", 4);
  await source.resolve("o3", 2, "deferred");
  await assert.rejects(source.pull("t1", 3), error => error.code === "live_approval_required" && error.status === 428);
  assert.deepEqual(calls.map(c => [c.method, c.url, c.body]), [
    ["POST", "/api/notion/targets", { objectId: "0f1e2d3c-0000-4000-8000-000000000001", objectType: "data_source" }],
    ["POST", "/api/notion/targets/t1/verify", { expectedVersion: 3, confirmed: true }],
    ["POST", "/api/notion/outbox/apply", { previewId: "pv", previewVersion: 2, ids: ["o1"], expectedVersions: { o1: 2 }, requestKey: "k1" }],
    ["POST", "/api/notion/outbox/o2/retry", { expectedVersion: 4 }],
    ["POST", "/api/notion/conflicts/o3/resolve", { expectedVersion: 2, choice: "deferred", confirmed: true }],
    ["POST", "/api/notion/targets/t1/pull", { expectedVersion: 3 }],
  ]);
  assert.ok(calls.every(c => !c.body || !["ownerId", "userId", "permission", "transport", "mock"].some(k => k in c.body)));
  assert.match(describeNotionError("live_approval_required"), /approved/);
});

test("mapping editor offers only server catalog properties of the right type; suggestions stay unconfirmed", async () => {
  const { mapApiToModel } = await import("../lib/integrations/notion-settings.mjs");
  const base = { connection: { transport: "disabled", writeFields: [] }, targets: [{ id: "t1", object_id: "0f1e2d3c-0000-4000-8000-000000000001", object_type: "data_source", status: "active", version: 2, readState: "unverified", source: "unverified" }], outbox: { items: [], repositoryVersion: 0 }, conflicts: [] };
  const empty = mapApiToModel({ ...base, mappings: { t1: { targetVersion: 2, mappingRevision: 0, items: [], catalog: {}, suggestedMappings: [] } } });
  assert.equal(empty.editors.t1.catalogEmpty, true, "no invented properties before an approved read");
  assert.deepEqual(empty.approval, { readApproved: false, liveApproved: false });
  assert.equal(empty.targets[0].readState, "unverified");
  const catalog = { s1: { name: "Status", type: "status", options: [{ id: "o1", name: "In progress" }, { id: "o2", name: "Done" }] }, r1: { name: "Next Quest", type: "rich_text" }, d1: { name: "Due", type: "date" }, x: { name: "Owner", type: "select" } };
  const model = mapApiToModel({ ...base, mappings: { t1: { targetVersion: 2, mappingRevision: 1, items: [{ app_field: "next_action", property_id: "r1", notion_type: "rich_text", options: {}, confirmed: 1 }], catalog, suggestedMappings: [{ field: "status", propertyId: "s1", options: { active: "o1", completed: "o2" }, confirmed: false }] } } });
  const fields = Object.fromEntries(model.editors.t1.fields.map(f => [f.field, f]));
  assert.deepEqual(fields.status.properties.map(p => p.id), ["s1"]);
  assert.deepEqual(fields.next_action.properties.map(p => p.id), ["r1"]);
  assert.deepEqual(fields.planned_on.properties.map(p => p.id), ["d1"]);
  assert.equal(fields.status.current, null, "suggestion is not a saved mapping");
  assert.deepEqual(fields.status.suggested, { propertyId: "s1", options: { active: "o1", completed: "o2" } });
  assert.equal(fields.next_action.current.confirmed, true);
});

test("setMapping and removeTarget send only contract fields", async () => {
  const { fetchImpl, calls } = fakeFetch({ "PUT /targets/t1/mappings": [200, { ok: true, source: "unverified" }], "DELETE /targets/t1": [200, { ok: true, source: "unverified" }] });
  const source = createNotionHttpSource({ fetchImpl });
  await source.setMapping("t1", { expectedVersion: 2, field: "status", propertyId: "s1", options: { active: "o1" } });
  await source.removeTarget("t1", 2);
  assert.deepEqual(calls.map(c => [c.method, c.url, c.body]), [
    ["PUT", "/api/notion/targets/t1/mappings", { expectedVersion: 2, field: "status", propertyId: "s1", options: { active: "o1" }, confirmed: true }],
    ["DELETE", "/api/notion/targets/t1", { expectedVersion: 2 }],
  ]);
});

test("project links: contract body, lookup by project, URL and block reasons from server state", async () => {
  const { linkBlockReason, notionPageUrl } = await import("../lib/integrations/notion-settings.mjs");
  const { fetchImpl, calls } = fakeFetch({
    "POST /targets/t1/links": [428, { ok: false, code: "live_approval_required", source: "unverified" }],
    "GET /targets": [200, contract.targets], "GET /targets/t1/links": [200, { ok: true, source: "mixed", items: [{ id: "l1", project_id: "p1", page_id: "0f1e2d3c-0000-4000-8000-0000000000aa" }] }],
  });
  const source = createNotionHttpSource({ fetchImpl });
  await assert.rejects(source.linkProject("t1", { expectedVersion: 3, projectId: "p1", pageId: "0f1e2d3c-0000-4000-8000-0000000000aa" }), e => e.code === "live_approval_required");
  assert.deepEqual(calls[0].body, { expectedVersion: 3, projectId: "p1", pageId: "0f1e2d3c-0000-4000-8000-0000000000aa", confirmed: true });
  assert.deepEqual(await source.projectLinks(), { p1: { targetId: "t1", pageId: "0f1e2d3c-0000-4000-8000-0000000000aa", readState: "mock_verified", evidence: "local_fixture" } });
  assert.equal(await createNotionHttpSource({ fetchImpl: fakeFetch({}).fetchImpl }).projectLinks(), null, "absent API → unknown, not empty");
  assert.equal(notionPageUrl("0f1e2d3c-0000-4000-8000-0000000000aa"), "https://www.notion.so/0f1e2d3c0000400080000000000000aa");
  assert.equal(notionPageUrl("javascript:alert(1)"), null);
  const target = { status: "active", objectType: "data_source", readState: "unverified" };
  assert.match(linkBlockReason({ target, approval: { readApproved: false }, mappingCount: 0 }), /after the real connection is approved/);
  assert.match(linkBlockReason({ target, approval: { readApproved: true }, mappingCount: 0 }), /read check/);
  assert.match(linkBlockReason({ target: { ...target, readState: "live_verified" }, approval: { readApproved: true }, mappingCount: 0 }), /property mapping/);
  assert.equal(linkBlockReason({ target: { ...target, readState: "live_verified" }, approval: { readApproved: true }, mappingCount: 1 }), null);
  assert.match(linkBlockReason({ target: { ...target, objectType: "page" }, approval: { readApproved: true }, mappingCount: 1 }), /read only/);
});
