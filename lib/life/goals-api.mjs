import { id, fields, StoreError, storageError } from "../notion/persistence-core.mjs";
import { first } from "../notion/d1-core.mjs";
import { readNotionHttpBody } from "../notion/http-api.mjs";

const reply = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const date = value => {
  if (value === null) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(`${value}T00:00:00Z`)) || new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value) throw new StoreError("invalid_contract");
  return value;
};
const requiredText = (value, max) => { if (typeof value !== "string" || !value.trim() || value.length > max) throw new StoreError("invalid_contract"); return value.trim(); };
const nullableText = (value, max) => { if (value === null) return null; if (typeof value !== "string" || value.length > max) throw new StoreError("invalid_contract"); return value; };

export function createGoalsApi({ getUser, getDb, now = Date.now }) {
  return async request => {
    try {
      const user = await getUser(); if (!user?.userId) return reply({ ok: false, code: "unauthenticated" }, 401);
      const owner = id(user.userId), db = await getDb(); if (!db) throw new StoreError("storage_unavailable");
      const url = new URL(request.url), parts = url.pathname.replace(/^\/api\/goals\/?/, "").split("/").filter(Boolean);
      if (parts.length !== 1 || !["GET", "PATCH"].includes(request.method)) return reply({ ok: false, code: "not_found" }, 404);
      const goalId = id(decodeURIComponent(parts[0]));
      if (request.method !== "PATCH") {
        const item = await first(db, "SELECT id,user_id,domain_id,title,description,target_date,status,created_at,updated_at,archived_at FROM life_goals WHERE user_id=? AND id=?", [owner, goalId]);
        if (!item) throw new StoreError("not_found");
        return reply({ ok: true, item: { id: item.id, domainId: item.domain_id, title: item.title, description: item.description, targetDate: item.target_date, status: item.status, createdAt: item.created_at, updatedAt: item.updated_at, archivedAt: item.archived_at, version: item.updated_at } });
      }
      if ((request.headers.get("origin") && request.headers.get("origin") !== url.origin) || request.headers.get("sec-fetch-site") === "cross-site") return reply({ ok: false, code: "origin_rejected" }, 403);
      const body = await readNotionHttpBody(request); fields(body, ["expectedVersion", "title", "description", "domainId", "targetDate", "status", "archived"]);
      const current = await first(db, "SELECT * FROM life_goals WHERE user_id=? AND id=?", [owner, goalId]); if (!current) throw new StoreError("not_found");
      if (body.expectedVersion !== current.updated_at) throw new StoreError("version_conflict");
      const title = body.title === undefined ? current.title : requiredText(body.title, 160);
      const description = body.description === undefined ? current.description : nullableText(body.description, 1500);
      const domainId = body.domainId === undefined ? current.domain_id : body.domainId === null || body.domainId === "" ? null : id(body.domainId);
      if (domainId && !await first(db, "SELECT id FROM life_domains WHERE user_id=? AND id=? AND archived_at IS NULL", [owner, domainId])) throw new StoreError("invalid_relation");
      const targetDate = body.targetDate === undefined ? current.target_date : date(body.targetDate);
      const status = body.status ?? current.status; if (!new Set(["active", "paused", "completed"]).has(status)) throw new StoreError("invalid_contract");
      if (body.archived !== undefined && typeof body.archived !== "boolean") throw new StoreError("invalid_contract");
      const archivedAt = body.archived === true ? current.archived_at ?? new Date(now()).toISOString() : body.archived === false ? null : current.archived_at;
      const updatedAt = new Date(Math.max(now(), Date.parse(current.updated_at) + 1 || 0)).toISOString();
      const result = await db.prepare("UPDATE life_goals SET title=?,description=?,domain_id=?,target_date=?,status=?,archived_at=?,updated_at=? WHERE user_id=? AND id=? AND updated_at=?")
        .bind(title, description, domainId, targetDate, status, archivedAt, updatedAt, owner, goalId, current.updated_at).run();
      if ((result.meta?.changes ?? result.changes ?? 0) !== 1) throw new StoreError("version_conflict");
      return reply({ ok: true, item: { id: goalId, title, description, domainId, targetDate, status, archivedAt, updatedAt, version: updatedAt } });
    } catch (error) {
      const code = (error instanceof StoreError ? error : storageError(error)).message;
      return reply({ ok: false, code }, code === "not_found" ? 404 : code === "version_conflict" ? 409 : code === "invalid_relation" ? 422 : code === "storage_unavailable" ? 503 : 400);
    }
  };
}
