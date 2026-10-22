import test from "node:test";
import assert from "node:assert/strict";
import { harness } from "./notion-http-fixture.mjs";
import { createProjectExecutionApi } from "../lib/life/project-execution-api.mjs";

const call = async (api, method, path, body) => {
  const response = await api(new Request(`https://app.local/api/projects/${path}`, {
    method,
    headers: body === undefined ? {} : { "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }));
  return { status: response.status, ...await response.json() };
};

test("project steps are owner-scoped, idempotent, single-next, CAS protected and soft-archived", async () => {
  const h = await harness();
  try {
    const api = createProjectExecutionApi(h.dependencies);
    const add = await call(api, "POST", "project/steps", { clientId: "client-a", title: "첫 단계", makeNext: true, dueOn: "2026-10-20" });
    assert.equal(add.status, 201);
    assert.equal(add.item.isNext, true);
    assert.equal(add.item.dueOn, "2026-10-20");
    assert.equal((await call(api, "GET", "project")).item.nextAction, "첫 단계");
    await assert.rejects(h.db().prepare("INSERT INTO project_steps(id,user_id,project_id,client_id,title,status,is_next,position,created_at,updated_at) VALUES('direct-next','u','project','direct','제약 확인','todo',1,99,'1','1')").run(), /UNIQUE constraint/);
    const replay = await call(api, "POST", "project/steps", { clientId: "client-a", title: "중복 제출" });
    assert.equal(replay.status, 200);
    assert.equal(replay.replayed, true);
    assert.equal(replay.item.id, add.item.id);

    const second = await call(api, "POST", "project/steps", { clientId: "client-b", title: "두 번째" });
    assert.equal(second.status, 201);
    const races = await Promise.all([add.item.id, second.item.id].map(stepId => call(api, "POST", `project/steps/${stepId}/make-next`, {})));
    assert.ok(races.every(result => result.status === 200));
    const madeNext = races.find(result => result.item.id === second.item.id);
    assert.equal(madeNext.item.isNext, true);
    assert.equal((await call(api, "GET", "project")).item.nextAction, "두 번째");
    const list = await call(api, "GET", "project/steps");
    assert.equal(list.items.filter(item => item.isNext && !item.archivedAt).length, 1);
    assert.equal(list.nextStep.id, second.item.id);

    const invalidWait = await call(api, "PATCH", `project/steps/${second.item.id}`, { expectedUpdatedAt: madeNext.item.version, status: "waiting" });
    assert.equal(invalidWait.status, 400);
    const waiting = await call(api, "PATCH", `project/steps/${second.item.id}`, { expectedUpdatedAt: madeNext.item.version, status: "waiting", waitReason: "회신 대기", revisitOn: "2026-10-22" });
    assert.equal(waiting.status, 200);
    assert.equal(waiting.item.isNext, true);
    assert.equal(waiting.item.revisitOn, "2026-10-22");
    const stale = await call(api, "PATCH", `project/steps/${second.item.id}`, { expectedUpdatedAt: madeNext.item.version, title: "늦은 저장" });
    assert.equal(stale.status, 409);

    const done = await call(api, "PATCH", `project/steps/${second.item.id}`, { expectedUpdatedAt: waiting.item.version, status: "done", evidence: { kind: "text", note: "fixture 확인" } });
    assert.equal(done.item.isNext, false);
    assert.equal(done.item.evidence.kind, "text");
    assert.equal((await call(api, "GET", "project")).item.nextAction, null);
    const beforeOrder = await call(api, "GET", "project/steps");
    const expectedVersions = Object.fromEntries(beforeOrder.items.map(item => [item.id, item.version]));
    const order = [second.item.id, add.item.id];
    assert.equal((await call(api, "POST", "project/steps/reorder", { order, expectedVersions })).status, 200);
    const staleOrder = await call(api, "POST", "project/steps/reorder", { order: [...order].reverse(), expectedVersions });
    assert.equal(staleOrder.status, 409);
    const latest = await call(api, "GET", "project/steps");
    assert.deepEqual(latest.items.filter(item => !item.archivedAt).map(item => item.id), order);
    const refreshedFirst = latest.items.find(item => item.id === add.item.id);
    const archived = await call(api, "PATCH", `project/steps/${add.item.id}`, { expectedUpdatedAt: refreshedFirst.version, archived: true });
    assert.ok(archived.item.archivedAt);
    const archivedList = await call(api, "GET", "project/steps");
    assert.equal(archivedList.items.length, 2);
  } finally { await h.close(); }
});

test("step references and project owner are checked; invalid evidence never persists", async () => {
  const h = await harness();
  try {
    const api = createProjectExecutionApi(h.dependencies);
    h.setUser({ userId: "other" });
    assert.equal((await call(api, "GET", "project/steps")).status, 404);
    h.setUser({ userId: "u" });
    const step = await call(api, "POST", "project/steps", { clientId: "client-c", title: "Evidence check" });
    const invalid = await call(api, "PATCH", `project/steps/${step.item.id}`, { expectedUpdatedAt: step.item.version, evidence: { kind: "note", ref: "foreign-note" } });
    assert.equal(invalid.status, 422);
    const current = await call(api, "GET", "project");
    assert.equal(current.steps[0].evidence, null);
  } finally { await h.close(); }
});


test("reopen restores next action without stealing another selected task", async () => {
 const h=await harness();try {
  const api=createProjectExecutionApi(h.dependencies);
  const a=await call(api,"POST","project/steps",{clientId:"reopen-a",title:"Reopened patent task",makeNext:true});
  const done=await call(api,"PATCH",`project/steps/${a.item.id}`,{expectedUpdatedAt:a.item.version,status:"done"});
  assert.equal((await call(api,"GET","project")).item.nextAction,null);
  const reopened=await call(api,"PATCH",`project/steps/${a.item.id}`,{expectedUpdatedAt:done.item.version,status:"todo"});
  assert.equal(reopened.status,200);assert.equal(reopened.item.isNext,true);assert.equal(reopened.item.doneAt,null);
  assert.equal((await call(api,"GET","project/steps")).nextStep.id,a.item.id);
  assert.equal((await call(api,"GET","project")).item.nextAction,"Reopened patent task");
  const completed=await call(api,"PATCH",`project/steps/${a.item.id}`,{expectedUpdatedAt:reopened.item.version,status:"done"});
  const b=await call(api,"POST","project/steps",{clientId:"reopen-b",title:"Selected other task",makeNext:true});
  const again=await call(api,"PATCH",`project/steps/${a.item.id}`,{expectedUpdatedAt:completed.item.version,status:"todo"});
  assert.equal(again.status,200);assert.equal(again.item.isNext,false);
  assert.equal((await call(api,"GET","project/steps")).nextStep.id,b.item.id);
  assert.equal((await call(api,"GET","project")).item.nextAction,"Selected other task");
  assert.equal((await call(api,"PATCH",`project/steps/${a.item.id}`,{expectedUpdatedAt:completed.item.version,status:"todo"})).status,409);
 }finally{await h.close();}
});
