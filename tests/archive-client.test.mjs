import assert from "node:assert/strict";
import test from "node:test";
import { ArchiveError, SAMPLE_ARCHIVED_NOTES, createArchiveHttpSource, createArchiveMockSource } from "../lib/archive/archive-client.mjs";

function fakeFetch(handler) {
  const calls = [];
  const impl = async (url, init = {}) => {
    calls.push({ url, method: init.method, body: init.body ? JSON.parse(init.body) : undefined, headers: init.headers });
    const { status = 200, body = {} } = await handler(url, init);
    return { ok: status >= 200 && status < 300, status, json: async () => body };
  };
  return { impl, calls };
}

const note = { id: "n1", occurredAt: "2026-10-01", title: "메모", snippet: "", projectId: null, archivedAt: "2026-10-02T00:00:00.000Z" };

test("http list follows the IMPL-01 contract and passes the cursor", async () => {
  const { impl, calls } = fakeFetch(() => ({ body: { items: [note], nextCursor: "c2" } }));
  const source = createArchiveHttpSource({ fetchImpl: impl });
  assert.deepEqual(await source.list(), { items: [note], nextCursor: "c2" });
  await source.list("c2");
  assert.equal(calls[0].url, "/api/life/journal/archived");
  assert.equal(calls[0].method, "GET");
  assert.equal(calls[1].url, "/api/life/journal/archived?cursor=c2");
});

test("http list rejects a response that does not match the contract", async () => {
  const { impl } = fakeFetch(() => ({ body: { items: [{ id: 1 }] } }));
  await assert.rejects(createArchiveHttpSource({ fetchImpl: impl }).list(), { code: "SCHEMA" });
});

test("restore and archive send only the archived flag via PATCH", async () => {
  const { impl, calls } = fakeFetch((url, init) => ({ body: { item: { id: "n1", archivedAt: JSON.parse(init.body).archived ? "2026-10-05T00:00:00.000Z" : null } } }));
  const source = createArchiveHttpSource({ fetchImpl: impl });
  await source.restore("n1");
  const archived = await source.archive("n1");
  assert.deepEqual(calls.map(call => [call.method, call.url, call.body]), [
    ["PATCH", "/api/life/journal/n1", { archived: false }],
    ["PATCH", "/api/life/journal/n1", { archived: true }],
  ]);
  assert.equal(archived.archivedAt, "2026-10-05T00:00:00.000Z");
});

test("archive scope excludes permanent delete: no delete method, no DELETE request", async () => {
  const { impl, calls } = fakeFetch((url, init) => ({ body: init.method === "GET" ? { items: [note], nextCursor: null } : { item: { id: "n1", archivedAt: "2026-10-05T00:00:00.000Z" } } }));
  const source = createArchiveHttpSource({ fetchImpl: impl });
  assert.equal("permanentDelete" in source, false);
  assert.equal("permanentDelete" in createArchiveMockSource(), false);
  await source.list();
  await source.restore("n1");
  await source.archive("n1");
  assert.deepEqual([...new Set(calls.map(call => call.method))].sort(), ["GET", "PATCH"]);
});

test("ids are URL-encoded", async () => {
  const { impl, calls } = fakeFetch(() => ({ body: { item: { id: "a/b", archivedAt: null } } }));
  await createArchiveHttpSource({ fetchImpl: impl }).restore("a/b");
  assert.equal(calls[0].url, "/api/life/journal/a%2Fb");
});

test("server error codes map to stable client codes without exposing bodies", async () => {
  const cases = [
    [{ status: 409, body: { code: "STATE_CONFLICT", error: "raw" } }, "STATE_CONFLICT"],
    [{ status: 404, body: { error: "raw" } }, "NOT_FOUND"],
    [{ status: 401, body: {} }, "UNAUTHORIZED"],
    [{ status: 503, body: { code: "STORE_UNAVAILABLE", error: "raw" } }, "UNAVAILABLE"],
  ];
  for (const [response, code] of cases) {
    const { impl } = fakeFetch(() => response);
    const error = await createArchiveHttpSource({ fetchImpl: impl }).restore("n1").catch(e => e);
    assert.ok(error instanceof ArchiveError);
    assert.equal(error.code, code);
    assert.ok(!String(error.message).includes("raw"));
  }
});

test("network failures become NETWORK, aborts propagate", async () => {
  const offline = createArchiveHttpSource({ fetchImpl: async () => { throw new TypeError("fetch failed"); } });
  await assert.rejects(offline.list(), { code: "NETWORK" });
  const aborted = createArchiveHttpSource({ fetchImpl: async () => { const e = new Error("aborted"); e.name = "AbortError"; throw e; } });
  await assert.rejects(aborted.list(), { name: "AbortError" });
});

test("mock source mirrors the contract: restore, then undo by re-archiving", async () => {
  const source = createArchiveMockSource({ now: () => "2026-10-06T00:00:00.000Z" });
  assert.equal(source.kind, "mock");
  const first = await source.list();
  assert.equal(first.items.length, SAMPLE_ARCHIVED_NOTES.length);
  assert.ok(first.items.every(item => item.title.includes("샘플")), "mock data is labelled as sample");
  await source.restore("sample-1");
  assert.equal((await source.list()).items.some(item => item.id === "sample-1"), false);
  const rearchived = await source.archive("sample-1");
  assert.equal(rearchived.archivedAt, "2026-10-06T00:00:00.000Z");
  const after = await source.list();
  assert.equal(after.items.length, SAMPLE_ARCHIVED_NOTES.length, "undo keeps every note");
  assert.equal(after.items[0].id, "sample-1", "re-archived note sorts first");
  assert.deepEqual(await source.archive("sample-1"), { id: "sample-1", archivedAt: "2026-10-06T00:00:00.000Z" }, "archive is idempotent");
});

test("mock scenarios cover empty, load and restore failures", async () => {
  assert.deepEqual((await createArchiveMockSource({ scenario: "empty" }).list()).items, []);
  await assert.rejects(createArchiveMockSource({ scenario: "load-error" }).list(), { code: "UNAVAILABLE" });
  await assert.rejects(createArchiveMockSource({ scenario: "restore-error" }).restore("sample-1"), { code: "UNAVAILABLE" });
  const stale = createArchiveMockSource({ scenario: "restore-stale" });
  await assert.rejects(stale.restore("sample-1"), { code: "NOT_FOUND", status: 404 });
  assert.equal((await stale.list()).items.some(item => item.id === "sample-1"), false, "a stale note is not listed after refresh");
});

test("mock source paginates with an opaque cursor", async () => {
  const source = createArchiveMockSource({ pageSize: 2 });
  const page1 = await source.list();
  assert.equal(page1.items.length, 2);
  assert.equal(typeof page1.nextCursor, "string");
  const page2 = await source.list(page1.nextCursor);
  assert.equal(page2.items.length, 1);
  assert.equal(page2.nextCursor, null);
});

test('project-scoped note archive and restore send the same project guard', async () => {
  const bodies=[];
  const source=createArchiveHttpSource({projectId:'project-a',fetchImpl:async (_url,init)=>{const body=JSON.parse(init.body);bodies.push(body);return Response.json({item:{id:'note-a',archivedAt:body.archived?'2026-10-23T00:00:00Z':null}});}});
  await source.archive('note-a');await source.restore('note-a');
  assert.deepEqual(bodies,[{archived:true,projectId:'project-a'},{archived:false,projectId:'project-a'}]);
});
