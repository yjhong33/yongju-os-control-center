import { provenanceStatement } from "../records/provenance.mjs";

const LIMITS = Object.freeze({ domainName: 80, title: 160, description: 1500, body: 5000 });
const GOAL_STATUSES = new Set(["active", "paused", "completed"]);
const PROJECT_STATUSES = new Set(["active", "paused", "completed"]);

/** @returns {{ ok: true, value: Record<string, unknown> } | { ok: false, errors: Record<string, string> }} */
export function validateLifeInput(input) {
  const errors = {};
  const type = input?.type;
  if (!["domain", "goal", "project", "journal"].includes(type)) {
    return { ok: false, errors: { type: "Check the item type." } };
  }

  const value = { type };
  if (type === "domain") value.name = required(input?.name, "name", LIMITS.domainName, errors);
  if (type === "goal") {
    value.title = required(input?.title, "title", LIMITS.title, errors);
    value.description = optional(input?.description, "description", LIMITS.description, errors);
    value.domainId = optionalId(input?.domainId, "domainId", errors);
    value.targetDate = optional(input?.targetDate, "targetDate", 10, errors);
    value.status = input?.status || "active";
    if (!GOAL_STATUSES.has(value.status)) errors.status = "Check the goal status.";
    if (value.targetDate && !isIsoDate(value.targetDate)) errors.targetDate = "Check the date.";
  }
  if (type === "project") {
    value.title = required(input?.title, "title", LIMITS.title, errors);
    value.description = optional(input?.description, "description", LIMITS.description, errors);
    value.goalId = optionalId(input?.goalId, "goalId", errors);
    value.status = input?.status || "active";
    if (!PROJECT_STATUSES.has(value.status)) errors.status = "Check the project status.";
  }
  if (type === "journal") {
    value.title = required(input?.title, "title", LIMITS.title, errors);
    value.body = required(input?.body, "body", LIMITS.body, errors);
    value.occurredAt = required(input?.occurredAt, "occurredAt", 10, errors);
    value.goalId = optionalId(input?.goalId, "goalId", errors);
    value.projectId = optionalId(input?.projectId, "projectId", errors);
    if (!isIsoDate(value.occurredAt)) errors.occurredAt = "Check the date.";
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}

export function createLifeDataStore(db) {
  // Before 0037 no tombstones can exist. Keep the established legacy read-only path.
  async function projectRows(sql,userId) {
    try { return await db.prepare(sql).bind(userId).all(); }
    catch(error) {
      if(!/no such column: deleted_at/i.test(String(error?.message)))throw error;
      return db.prepare(sql.replace('deleted_at IS NULL AND ', '')).bind(userId).all();
    }
  }
  return {
    async listByUser(userId) {
      const [domains, journal] = await Promise.all([
        db.prepare("SELECT id, name, created_at AS createdAt, updated_at AS updatedAt, archived_at AS archivedAt FROM life_domains WHERE user_id = ? ORDER BY archived_at IS NOT NULL, name COLLATE NOCASE").bind(userId).all(),
        db.prepare("SELECT id, occurred_at AS occurredAt, title, body, goal_id AS goalId, project_id AS projectId, source_type AS sourceType, created_at AS createdAt, COALESCE((SELECT classification FROM record_provenance r WHERE r.user_id=life_journal_entries.user_id AND r.record_type='journal' AND r.record_id=life_journal_entries.id),'unknown') AS provenance FROM life_journal_entries WHERE user_id = ? AND archived_at IS NULL AND NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=life_journal_entries.user_id AND r.record_type='journal' AND r.record_id=life_journal_entries.id AND r.classification='synthetic_confirmed') ORDER BY occurred_at DESC, created_at DESC LIMIT 100").bind(userId).all(),
      ]);
      let goals, projects;
      try {
        try {
        [goals, projects] = await Promise.all([
          db.prepare("SELECT id, domain_id AS domainId, title, description, target_date AS targetDate, status, created_at AS createdAt, updated_at AS updatedAt, archived_at AS archivedAt, COALESCE((SELECT classification FROM record_provenance r WHERE r.user_id=life_goals.user_id AND r.record_type='goal' AND r.record_id=life_goals.id),'unknown') AS provenance FROM life_goals WHERE user_id = ? AND NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=life_goals.user_id AND r.record_type='goal' AND r.record_id=life_goals.id AND r.classification='synthetic_confirmed') ORDER BY archived_at IS NOT NULL,updated_at DESC").bind(userId).all(),
          projectRows("SELECT id, kind, why, goal_id AS goalId, title, description, status, target_date AS targetDate, next_action AS nextAction, planned_on AS plannedOn, created_at AS createdAt, updated_at AS updatedAt, archived_at AS archivedAt, COALESCE((SELECT classification FROM record_provenance r WHERE r.user_id=life_projects.user_id AND r.record_type='project' AND r.record_id=life_projects.id),'unknown') AS provenance FROM life_projects WHERE deleted_at IS NULL AND user_id = ? AND NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=life_projects.user_id AND r.record_type='project' AND r.record_id=life_projects.id AND r.classification='synthetic_confirmed') ORDER BY archived_at IS NOT NULL,updated_at DESC", userId),
        ]);
        } catch (error) {
          if(!/no such column: (?:kind|why)/i.test(String(error?.message)))throw error;
          [goals,projects]=await Promise.all([
            db.prepare("SELECT id, domain_id AS domainId, title, description, target_date AS targetDate, status, created_at AS createdAt, updated_at AS updatedAt, archived_at AS archivedAt, COALESCE((SELECT classification FROM record_provenance r WHERE r.user_id=life_goals.user_id AND r.record_type='goal' AND r.record_id=life_goals.id),'unknown') AS provenance FROM life_goals WHERE user_id = ? AND NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=life_goals.user_id AND r.record_type='goal' AND r.record_id=life_goals.id AND r.classification='synthetic_confirmed') ORDER BY archived_at IS NOT NULL,updated_at DESC").bind(userId).all(),
            projectRows("SELECT id, CASE WHEN id LIKE 'experiment-%' THEN 'habit' ELSE 'goal' END AS kind, NULL AS why, goal_id AS goalId, title, description, status, target_date AS targetDate, next_action AS nextAction, planned_on AS plannedOn, created_at AS createdAt, updated_at AS updatedAt, archived_at AS archivedAt, COALESCE((SELECT classification FROM record_provenance r WHERE r.user_id=life_projects.user_id AND r.record_type='project' AND r.record_id=life_projects.id),'unknown') AS provenance FROM life_projects WHERE deleted_at IS NULL AND user_id = ? AND NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=life_projects.user_id AND r.record_type='project' AND r.record_id=life_projects.id AND r.classification='synthetic_confirmed') ORDER BY archived_at IS NOT NULL,updated_at DESC", userId),
          ]);
        }
      } catch (error) {
        if (!/no such column: (?:archived_at|target_date|next_action|planned_on)/i.test(String(error?.message))) throw error;
        // Old read-only schemas remain viewable until the append-only migration is applied.
        [goals, projects] = await Promise.all([
          db.prepare("SELECT id, domain_id AS domainId, title, description, target_date AS targetDate, status, created_at AS createdAt, updated_at AS updatedAt, NULL AS archivedAt, 'unknown' AS provenance FROM life_goals WHERE user_id = ? ORDER BY updated_at DESC").bind(userId).all(),
          projectRows("SELECT id, goal_id AS goalId, title, description, status, NULL AS targetDate, NULL AS nextAction, NULL AS plannedOn, created_at AS createdAt, updated_at AS updatedAt, NULL AS archivedAt, 'unknown' AS provenance FROM life_projects WHERE deleted_at IS NULL AND user_id = ? ORDER BY updated_at DESC", userId),
        ]);
      }
      return { domains: domains.results ?? [], goals: goals.results ?? [], projects: projects.results ?? [], journal: journal.results ?? [] };
    },

    async createDomain({ id, userId, name, now }) {
      await db.prepare("INSERT INTO life_domains (id, user_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)").bind(id, userId, name, now, now).run();
      return { id, name, createdAt: now, updatedAt: now, archivedAt: null };
    },

    async updateDomain({ id, userId, name, archive, now }) {
      if (archive) {
        const result = await db.prepare("UPDATE life_domains SET archived_at = ?, updated_at = ? WHERE id = ? AND user_id = ? AND archived_at IS NULL").bind(now, now, id, userId).run();
        return (result.meta?.changes ?? result.changes ?? 0) > 0;
      }
      const normalized = String(name ?? "").trim();
      if (!normalized || normalized.length > LIMITS.domainName) return false;
      const result = await db.prepare("UPDATE life_domains SET name = ?, updated_at = ? WHERE id = ? AND user_id = ? AND archived_at IS NULL").bind(normalized, now, id, userId).run();
      return (result.meta?.changes ?? result.changes ?? 0) > 0;
    },

    async createGoal({ id, userId, input, now }) {
      if (input.domainId && !(await ownsActive(db, "life_domains", input.domainId, userId))) throw new Error("INVALID_RELATION");
      await db.batch([db.prepare("INSERT INTO life_goals (id, user_id, domain_id, title, description, target_date, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, userId, input.domainId, input.title, input.description, input.targetDate, input.status, now, now), provenanceStatement(db, { userId, recordType: "goal", recordId: id, createdAt: now })]);
      return { id, ...input, createdAt: now, updatedAt: now, provenance: "user_authored" };
    },

    async createProject({ id, userId, input, now }) {
      if (input.goalId && !(await ownsActive(db, "life_goals", input.goalId, userId))) throw new Error("INVALID_RELATION");
      await db.batch([db.prepare("INSERT INTO life_projects (id, user_id, goal_id, title, description, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(id, userId, input.goalId, input.title, input.description, input.status, now, now), provenanceStatement(db, { userId, recordType: "project", recordId: id, createdAt: now })]);
      return { id, ...input, kind:"goal",why:null,createdAt: now, updatedAt: now, provenance: "user_authored" };
    },

    async createJournal({ id, userId, input, now }) {
      if (input.goalId && !(await ownsActive(db, "life_goals", input.goalId, userId))) throw new Error("INVALID_RELATION");
      if (input.projectId && !(await ownsActive(db, "life_projects", input.projectId, userId))) throw new Error("INVALID_RELATION");
      if (input.goalId && input.projectId && !(await ownsActiveProjectForGoal(db, input.projectId, input.goalId, userId))) throw new Error("INVALID_RELATION");
      await db.batch([db.prepare("INSERT INTO life_journal_entries (id, user_id, occurred_at, title, body, goal_id, project_id, source_type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'user_entry', ?)").bind(id, userId, input.occurredAt, input.title, input.body, input.goalId, input.projectId, now), provenanceStatement(db, { userId, recordType: "journal", recordId: id, createdAt: now })]);
      return { id, ...input, sourceType: "user_entry", createdAt: now, provenance: "user_authored" };
    },

    async updateJournal({ id, userId, input }) {
      const current = await journalState(db, id, userId);
      if (!current) return false;
      if (current.archivedAt !== null) throw new Error("STATE_CONFLICT");
      if (input.goalId && !(await ownsActive(db, "life_goals", input.goalId, userId))) throw new Error("INVALID_RELATION");
      if (input.projectId && !(await ownsActive(db, "life_projects", input.projectId, userId))) throw new Error("INVALID_RELATION");
      if (input.goalId && input.projectId && !(await ownsActiveProjectForGoal(db, input.projectId, input.goalId, userId))) throw new Error("INVALID_RELATION");
      const result = await db
        .prepare("UPDATE life_journal_entries SET occurred_at = ?, title = ?, body = ?, goal_id = ?, project_id = ? WHERE id = ? AND user_id = ? AND archived_at IS NULL")
        .bind(input.occurredAt, input.title, input.body, input.goalId, input.projectId, id, userId)
        .run();
      if ((result.meta?.changes ?? result.changes ?? 0) > 0) return true;
      if (await journalState(db, id, userId)) throw new Error("STATE_CONFLICT");
      return false;
    },

    async archiveJournal({ id, userId, now, projectId }) {
      // RETURNING keeps the mutation and its response in one atomic statement.
      return await db.prepare("UPDATE life_journal_entries SET archived_at = COALESCE(archived_at, ?) WHERE id = ? AND user_id = ? AND (? IS NULL OR project_id = ?) RETURNING id, archived_at AS archivedAt").bind(now, id, userId, projectId ?? null, projectId ?? null).first();
    },

    async restoreJournal({ id, userId, projectId }) {
      return await db.prepare("UPDATE life_journal_entries SET archived_at = NULL WHERE id = ? AND user_id = ? AND (? IS NULL OR project_id = ?) RETURNING id, archived_at AS archivedAt").bind(id, userId, projectId ?? null, projectId ?? null).first();
    },

    async listArchivedJournal({ userId, cursor = null }) {
      const after = decodeJournalCursor(cursor);
      const rows = await db.prepare(`SELECT id, occurred_at AS occurredAt, title, substr(body, 1, 200) AS snippet, project_id AS projectId, archived_at AS archivedAt FROM life_journal_entries WHERE user_id = ? AND archived_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=life_journal_entries.user_id AND r.record_type='journal' AND r.record_id=life_journal_entries.id AND r.classification='synthetic_confirmed') ${after ? "AND (archived_at < ? OR (archived_at = ? AND id < ?))" : ""} ORDER BY archived_at DESC, id DESC LIMIT 31`)
        .bind(...(after ? [userId, after.archivedAt, after.archivedAt, after.id] : [userId])).all();
      const items = (rows.results ?? []).slice(0, 30);
      const last = items.at(-1);
      return { items, nextCursor: (rows.results ?? []).length > 30 ? encodeJournalCursor(last) : null };
    },

    async deleteJournal() {
      // Permanent deletion is outside this backend-only archive/restore scope.
      throw new Error("DELETION_DISABLED");
    },
  };
}

async function ownsActive(db, table, id, userId) {
  const row = await db.prepare(`SELECT id FROM ${table} WHERE ${table === 'life_projects' ? 'deleted_at IS NULL AND ' : ''}id = ? AND user_id = ?`).bind(id, userId).first();
  return Boolean(row);
}

async function ownsActiveProjectForGoal(db, projectId, goalId, userId) {
  const row = await db.prepare("SELECT id FROM life_projects WHERE deleted_at IS NULL AND id = ? AND goal_id = ? AND user_id = ?").bind(projectId, goalId, userId).first();
  return Boolean(row);
}

function required(value, field, max, errors) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) errors[field] = "This field is required.";
  else if (text.length > max) errors[field] = `Enter no more than ${max.toLocaleString("en-US")} characters.`;
  return text;
}

function optional(value, field, max, errors) {
  const text = typeof value === "string" ? value.trim() : "";
  if (text.length > max) errors[field] = `Enter no more than ${max.toLocaleString("en-US")} characters.`;
  return text || null;
}

function optionalId(value, field, errors) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.length > 100) errors[field] = "Select the linked item again.";
  return value || null;
}

function isIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

async function journalState(db, id, userId) {
  return db.prepare("SELECT id, archived_at AS archivedAt FROM life_journal_entries WHERE id = ? AND user_id = ?").bind(id, userId).first();
}

function encodeJournalCursor({ id, archivedAt }) {
  return encodeURIComponent(JSON.stringify({ id, archivedAt }));
}

function decodeJournalCursor(cursor) {
  if (cursor === null || cursor === "") return null;
  try {
    if (typeof cursor !== "string" || cursor.length > 1000) throw new Error();
    const value = JSON.parse(decodeURIComponent(cursor));
    if (typeof value?.id !== "string" || !value.id || value.id.length > 100 ||
        typeof value.archivedAt !== "string" || !Number.isFinite(Date.parse(value.archivedAt)) ||
        new Date(value.archivedAt).toISOString() !== value.archivedAt) throw new Error();
    return value;
  } catch {
    throw new Error("INVALID_CURSOR");
  }
}
