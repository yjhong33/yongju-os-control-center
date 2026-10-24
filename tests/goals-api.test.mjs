import test from "node:test";
import assert from "node:assert/strict";
import { harness } from "./notion-http-fixture.mjs";
import { createGoalsApi } from "../lib/life/goals-api.mjs";

async function call(api, method, id = "goal", body) {
  const response = await api(new Request(`https://app.local/api/goals/${id}`, { method, ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) }));
  return { status: response.status, ...await response.json() };
}

test("goal update is owner-scoped, versioned, validates relationships and preserves archive history", async () => {
  const h = await harness();
  try {
    await h.db().prepare("INSERT INTO life_domains(id,user_id,name,created_at,updated_at) VALUES('domain','u','학습','1','1')").run();
    await h.db().prepare("INSERT INTO life_goals(id,user_id,domain_id,title,description,target_date,status,created_at,updated_at) VALUES('goal','u','domain','기존 목표',NULL,'2026-11-01','active','1','1')").run();
    const api = createGoalsApi({ ...h.dependencies, now: () => 2000 });
    h.setUser({ userId: "other" }); assert.equal((await call(api, "GET")).status, 404);
    h.setUser({ userId: "u" });
    const edited = await call(api, "PATCH", "goal", { expectedVersion: "1", title: "수정 목표", targetDate: "2026-12-01", domainId: null });
    assert.equal(edited.status, 200); assert.equal(edited.item.title, "수정 목표"); assert.equal(edited.item.targetDate, "2026-12-01");
    assert.equal((await call(api, "PATCH", "goal", { expectedVersion: "1", title: "늦은 수정" })).status, 409);
    assert.equal((await call(api, "PATCH", "goal", { expectedVersion: edited.item.version, domainId: "foreign-domain" })).status, 422);
    const archived = await call(api, "PATCH", "goal", { expectedVersion: edited.item.version, archived: true });
    assert.ok(archived.item.archivedAt);
    const restored = await call(api, "PATCH", "goal", { expectedVersion: archived.item.version, archived: false });
    assert.equal(restored.item.archivedAt, null);
  } finally { await h.close(); }
});
