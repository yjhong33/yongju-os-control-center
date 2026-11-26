import { provenanceStatement } from "../records/provenance.mjs";
import { fields, id, integer, fail, StoreError, storageError } from "../notion/persistence-core.mjs";
import { first, rows, statement, batch, changedGuard, conditionGuard } from "../notion/d1-core.mjs";
import { readNotionHttpBody } from "../notion/http-api.mjs";
import { dateOnly } from "./project-execution-api.mjs";

const json = (value, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
export function currentWeek(now) {
  const kst = new Date(now + 9 * 60 * 60 * 1000);
  kst.setUTCHours(0, 0, 0, 0);
  kst.setUTCDate(kst.getUTCDate() - (kst.getUTCDay() + 6) % 7);
  return kst.toISOString().slice(0, 10);
}
const week = value => {
  dateOnly(value);
  if (value === null || new Date(`${value}T00:00:00Z`).getUTCDay() !== 1) fail("invalid_contract");
  return value;
};
const publicRow = row => row ? {
  weekStart: row.week_start, title: row.title, body: row.body, retrospective: row.retrospective ?? "",
  version: row.version, createdAt: row.created_at, updatedAt: row.updated_at,
} : null;

export function createWeeklyConceptApi({ getUser, getDb, now = Date.now }) {
  return async request => {
    try {
      const user = await getUser();
      if (!user?.userId) return json({ ok: false, code: "unauthenticated" }, 401);
      const owner = id(user.userId), binding = await getDb();
      if (!binding) fail("storage_unavailable");
      const db = binding.withSession?.("first-primary") ?? binding;
      const url = new URL(request.url);
      const shape = async row => {
        if (!row) return null;
        const [projectRows, provenance] = await Promise.all([
          rows(db, "SELECT project_id FROM weekly_concept_projects WHERE user_id=? AND week_start=? AND active=1 ORDER BY project_id", [owner, row.week_start]),
          first(db, "SELECT classification FROM record_provenance WHERE user_id=? AND record_type='weekly' AND record_id=?", [owner, row.week_start]),
        ]);
        return { ...publicRow(row), projectIds: projectRows.map(item => item.project_id), provenance: provenance?.classification ?? "unknown" };
      };

      if (request.method === "GET") {
        if ([...url.searchParams.keys()].some(key => !["weekStart", "history"].includes(key))) fail("invalid_contract");
        const visible = "NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=w.user_id AND r.record_type='weekly' AND r.record_id=w.week_start AND r.classification='synthetic_confirmed')";
        if (url.searchParams.get("history") === "1") {
          const items = await rows(db, `SELECT w.* FROM weekly_concepts w WHERE w.user_id=? AND ${visible} ORDER BY w.week_start DESC LIMIT 100`, [owner]);
          return json({ ok: true, items: await Promise.all(items.map(shape)) });
        }
        const start = week(url.searchParams.get("weekStart") ?? currentWeek(now()));
        const item = await first(db, `SELECT w.* FROM weekly_concepts w WHERE w.user_id=? AND w.week_start=? AND ${visible}`, [owner, start]);
        return json({ ok: true, item: await shape(item), weekStart: start });
      }
      if (request.method !== "PUT") return json({ ok: false, code: "not_found" }, 404);
      if ((request.headers.get("origin") && request.headers.get("origin") !== url.origin) || request.headers.get("sec-fetch-site") === "cross-site") return json({ ok: false, code: "origin_rejected" }, 403);

      const body = await readNotionHttpBody(request);
      fields(body, ["weekStart", "title", "body", "expectedVersion", "projectIds", "retrospective"]);
      const start = week(body.weekStart);
      integer(body.expectedVersion);
      if (typeof body.title !== "string" || !body.title.trim() || body.title.length > 200 || typeof body.body !== "string" || body.body.length > 10000) fail("invalid_contract");
      const old = await first(db, "SELECT * FROM weekly_concepts WHERE user_id=? AND week_start=?", [owner, start]);
      const retrospective = body.retrospective ?? old?.retrospective ?? "";
      if (typeof retrospective !== "string" || retrospective.length > 4000) fail("invalid_contract");
      const projectIds = body.projectIds ?? (await rows(db, "SELECT project_id FROM weekly_concept_projects WHERE user_id=? AND week_start=? AND active=1", [owner, start])).map(row => row.project_id);
      if (!Array.isArray(projectIds) || projectIds.length > 10 || new Set(projectIds).size !== projectIds.length) fail("invalid_contract");
      for (const projectId of projectIds) {
        id(projectId);
        const project = await first(db, "SELECT p.id FROM life_projects p WHERE p.deleted_at IS NULL AND p.user_id=? AND p.id=? AND (p.archived_at IS NULL OR EXISTS (SELECT 1 FROM weekly_concept_projects wcp WHERE wcp.user_id=p.user_id AND wcp.week_start=? AND wcp.project_id=p.id AND wcp.active=1)) AND NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=p.user_id AND r.record_type='project' AND r.record_id=p.id AND r.classification='synthetic_confirmed')", [owner, projectId, start]);
        if (!project) fail("invalid_relation");
      }
      const timestamp = new Date(now()).toISOString();
      const writes = [
        conditionGuard(db, "COALESCE((SELECT version FROM weekly_concepts WHERE user_id=? AND week_start=?),0)=?", [owner, start, body.expectedVersion]),
        statement(db, "INSERT INTO weekly_concepts(user_id,week_start,title,body,version,created_at,updated_at,retrospective) VALUES(?,?,?,?,1,?,?,?) ON CONFLICT(user_id,week_start) DO UPDATE SET title=excluded.title,body=excluded.body,retrospective=excluded.retrospective,version=weekly_concepts.version+1,updated_at=excluded.updated_at WHERE weekly_concepts.version=?", [owner, start, body.title.trim(), body.body, timestamp, timestamp, retrospective, body.expectedVersion]),
        changedGuard(db),
        statement(db, "UPDATE weekly_concept_projects SET active=0 WHERE user_id=? AND week_start=?", [owner, start]),
        ...projectIds.map(projectId => statement(db, "INSERT INTO weekly_concept_projects VALUES(?,?,?,1) ON CONFLICT(user_id,week_start,project_id) DO UPDATE SET active=1", [owner, start, projectId])),
      ];
      if (body.expectedVersion === 0) writes.push(provenanceStatement(db, { userId: owner, recordType: "weekly", recordId: start, createdAt: timestamp }));
      await batch(db, writes);
      const saved = await first(db, "SELECT * FROM weekly_concepts WHERE user_id=? AND week_start=?", [owner, start]);
      return json({ ok: true, item: await shape(saved) });
    } catch (error) {
      const code = (error instanceof StoreError ? error : storageError(error)).message;
      return json({ ok: false, code }, code === "version_conflict" ? 409 : code === "storage_unavailable" ? 503 : 400);
    }
  };
}
