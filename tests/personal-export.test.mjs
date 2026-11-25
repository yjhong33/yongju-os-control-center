import test from "node:test";
import assert from "node:assert/strict";
import { buildPersonalRecordsExport, PersonalExportError } from "../lib/records/personal-export.mjs";

function fakeDb(rowsByTable) {
  const queries = [];
  return {
    queries,
    prepare(sql) {
      const db=this;
      return { bind(...args) { return { sql, args, all:async()=>(await db.batch([{sql,args}]))[0] }; } };
    },
    async batch(statements) { return statements.map(({ sql, args }) => {
      queries.push({ sql, args });
      const table = sql.match(/FROM "([^"]+)"/)?.[1];
      const [userId, limit] = args;
      return { results: (rowsByTable[table] ?? []).filter(row => row.user_id === userId).slice(0, limit) };
    }); },
  };
}

test("personal export is owner-scoped, preserves record IDs/relations/archive fields, and excludes owner ID", async () => {
  const db = fakeDb({
    life_projects: [
      { user_id: "owner-a", id: "p1", title: "own", archived_at: null },
      { user_id: "owner-b", id: "p2", title: "other", archived_at: null },
    ],
    library_items: [{ user_id: "owner-a", id: "l1", body: "private content", project_id: "p1", archived_at: "2026-01-01" }],
    lam_insight_links: [{ user_id: "owner-a", lam_id: "a1", library_id: "l1" }],
  });
  const result = await buildPersonalRecordsExport(db, "owner-a", { now: () => new Date("2026-10-19T00:00:00.000Z") });
  const archive = JSON.parse(result.body);
  assert.equal(archive.records.projects.length, 1);
  assert.equal(archive.records.projects[0].id, "p1");
  assert.equal("user_id" in archive.records.projects[0], false);
  assert.equal(archive.records.library_items[0].body, "private content");
  assert.equal(archive.records.library_items[0].project_id, "p1");
  assert.equal(archive.records.library_items[0].archived_at, "2026-01-01");
  assert.deepEqual(archive.records.lam_insight_links, [{ lam_id: "a1", library_id: "l1" }]);
  assert.ok(db.queries.every(q => q.sql.includes("WHERE user_id = ?") && q.args[0] === "owner-a"));
  assert.ok(db.queries.every(q => !/calendar_connection|notion_outbox|weather_cache/i.test(q.sql)));
});

test("personal export includes complete small tables and preserves unknown provenance explicitly", async () => {
  const rows = Array.from({ length: 260 }, (_, i) => ({ user_id: "owner", id: `p${i}`, title: "record" }));
  const db = fakeDb({ life_projects: rows });
  const { body } = await buildPersonalRecordsExport(db, "owner");
  const archive = JSON.parse(body);
  assert.equal(archive.records.projects.length, 260);
  assert.match(archive.datasetNote, /without provenance are unknown/);
  assert.equal(db.queries.filter(q => q.sql.includes('FROM "life_projects"')).length, 1);
});

test("download handler uses only authenticated server identity and rejects unauthenticated requests", async () => {
  const db = fakeDb({ life_projects: [{ user_id: "session-owner", id: "own", title: "private" }] });
  let dbReads = 0;
  const { createPersonalExportHandler } = await import("../lib/records/personal-export.mjs");
  const unauthorized = createPersonalExportHandler({ getUser: async () => null, getDb: () => { dbReads++; return db; } });
  const denied = await unauthorized(new Request("https://example.test/api/account/export?userId=attacker"));
  assert.equal(denied.status, 401);
  assert.match(denied.headers.get("cache-control"), /no-store/);
  assert.equal(dbReads, 0);
  const authorized = createPersonalExportHandler({ getUser: async () => ({ userId: "session-owner" }), getDb: () => db, now: () => new Date("2026-10-19T00:00:00.000Z") });
  const response = await authorized(new Request("https://example.test/api/account/export?userId=attacker"));
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-disposition"), /attachment/);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const archive = await response.json();
  assert.equal(archive.records.projects[0].id, "own");
  assert.equal(db.queries[0].args[0], "session-owner");
});

test("personal export fails closed and reports oversized records without partial data", async () => {
  await assert.rejects(buildPersonalRecordsExport({}, "owner"), PersonalExportError);
  const large = fakeDb({ life_journal_entries: [{ user_id: "owner", id: "j1", body: "x".repeat(8 * 1024 * 1024 + 1) }] });
  await assert.rejects(buildPersonalRecordsExport(large, "owner"), e => e instanceof PersonalExportError && e.code === "export_limit_exceeded");
});


test("new project backup tables tolerate only missing-schema errors, never silently omit storage failures",async()=>{
 for(const missing of [false,true]) {
  const db=fakeDb({}),prepare=db.prepare.bind(db);
  db.prepare=sql=>sql.includes('FROM "project_milestones"')?{bind(){return {all:async()=>{throw Error(missing?'no such table: project_milestones':'daily read limit exceeded');}};}}:prepare(sql);
  if(missing)assert.equal(JSON.parse((await buildPersonalRecordsExport(db,'owner')).body).records.project_milestones,undefined);
  else await assert.rejects(buildPersonalRecordsExport(db,'owner'),/daily read limit exceeded/);
 }
});
