const LIMITS = Object.freeze({ domainName: 80, title: 160, description: 1500, body: 5000 });
const GOAL_STATUSES = new Set(["active", "paused", "completed"]);
const PROJECT_STATUSES = new Set(["active", "paused", "completed"]);

/** @returns {{ ok: true, value: Record<string, unknown> } | { ok: false, errors: Record<string, string> }} */
export function validateLifeInput(input) {
  const errors = {};
  const type = input?.type;
  if (!["domain", "goal", "project", "journal"].includes(type)) {
    return { ok: false, errors: { type: "저장할 항목 유형을 확인해 주세요." } };
  }

  const value = { type };
  if (type === "domain") value.name = required(input?.name, "name", LIMITS.domainName, errors);
  if (type === "goal") {
    value.title = required(input?.title, "title", LIMITS.title, errors);
    value.description = optional(input?.description, "description", LIMITS.description, errors);
    value.domainId = optionalId(input?.domainId, "domainId", errors);
    value.targetDate = optional(input?.targetDate, "targetDate", 10, errors);
    value.status = input?.status || "active";
    if (!GOAL_STATUSES.has(value.status)) errors.status = "목표 상태를 확인해 주세요.";
    if (value.targetDate && !isIsoDate(value.targetDate)) errors.targetDate = "날짜를 확인해 주세요.";
  }
  if (type === "project") {
    value.title = required(input?.title, "title", LIMITS.title, errors);
    value.description = optional(input?.description, "description", LIMITS.description, errors);
    value.goalId = optionalId(input?.goalId, "goalId", errors);
    value.status = input?.status || "active";
    if (!PROJECT_STATUSES.has(value.status)) errors.status = "프로젝트 상태를 확인해 주세요.";
  }
  if (type === "journal") {
    value.title = required(input?.title, "title", LIMITS.title, errors);
    value.body = required(input?.body, "body", LIMITS.body, errors);
    value.occurredAt = required(input?.occurredAt, "occurredAt", 10, errors);
    value.goalId = optionalId(input?.goalId, "goalId", errors);
    value.projectId = optionalId(input?.projectId, "projectId", errors);
    if (!isIsoDate(value.occurredAt)) errors.occurredAt = "날짜를 확인해 주세요.";
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}

export function createLifeDataStore(db) {
  return {
    async listByUser(userId) {
      const [domains, goals, projects, journal] = await Promise.all([
        db.prepare("SELECT id, name, created_at AS createdAt, updated_at AS updatedAt, archived_at AS archivedAt FROM life_domains WHERE user_id = ? ORDER BY archived_at IS NOT NULL, name COLLATE NOCASE").bind(userId).all(),
        db.prepare("SELECT id, domain_id AS domainId, title, description, target_date AS targetDate, status, created_at AS createdAt, updated_at AS updatedAt FROM life_goals WHERE user_id = ? ORDER BY updated_at DESC").bind(userId).all(),
        db.prepare("SELECT id, goal_id AS goalId, title, description, status, created_at AS createdAt, updated_at AS updatedAt FROM life_projects WHERE user_id = ? ORDER BY updated_at DESC").bind(userId).all(),
        db.prepare("SELECT id, occurred_at AS occurredAt, title, body, goal_id AS goalId, project_id AS projectId, source_type AS sourceType, created_at AS createdAt FROM life_journal_entries WHERE user_id = ? ORDER BY occurred_at DESC, created_at DESC LIMIT 100").bind(userId).all(),
      ]);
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
      await db.prepare("INSERT INTO life_goals (id, user_id, domain_id, title, description, target_date, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, userId, input.domainId, input.title, input.description, input.targetDate, input.status, now, now).run();
      return { id, ...input, createdAt: now, updatedAt: now };
    },

    async createProject({ id, userId, input, now }) {
      if (input.goalId && !(await ownsActive(db, "life_goals", input.goalId, userId))) throw new Error("INVALID_RELATION");
      await db.prepare("INSERT INTO life_projects (id, user_id, goal_id, title, description, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(id, userId, input.goalId, input.title, input.description, input.status, now, now).run();
      return { id, ...input, createdAt: now, updatedAt: now };
    },

    async createJournal({ id, userId, input, now }) {
      if (input.goalId && !(await ownsActive(db, "life_goals", input.goalId, userId))) throw new Error("INVALID_RELATION");
      if (input.projectId && !(await ownsActive(db, "life_projects", input.projectId, userId))) throw new Error("INVALID_RELATION");
      if (input.goalId && input.projectId && !(await ownsActiveProjectForGoal(db, input.projectId, input.goalId, userId))) throw new Error("INVALID_RELATION");
      await db.prepare("INSERT INTO life_journal_entries (id, user_id, occurred_at, title, body, goal_id, project_id, source_type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'user_entry', ?)").bind(id, userId, input.occurredAt, input.title, input.body, input.goalId, input.projectId, now).run();
      return { id, ...input, sourceType: "user_entry", createdAt: now };
    },

    async updateJournal({ id, userId, input }) {
      if (!(await ownsActive(db, "life_journal_entries", id, userId))) return false;
      if (input.goalId && !(await ownsActive(db, "life_goals", input.goalId, userId))) throw new Error("INVALID_RELATION");
      if (input.projectId && !(await ownsActive(db, "life_projects", input.projectId, userId))) throw new Error("INVALID_RELATION");
      if (input.goalId && input.projectId && !(await ownsActiveProjectForGoal(db, input.projectId, input.goalId, userId))) throw new Error("INVALID_RELATION");
      const result = await db
        .prepare("UPDATE life_journal_entries SET occurred_at = ?, title = ?, body = ?, goal_id = ?, project_id = ? WHERE id = ? AND user_id = ?")
        .bind(input.occurredAt, input.title, input.body, input.goalId, input.projectId, id, userId)
        .run();
      return (result.meta?.changes ?? result.changes ?? 0) > 0;
    },

    async deleteJournal({ id, userId }) {
      const result = await db.prepare("DELETE FROM life_journal_entries WHERE id = ? AND user_id = ?").bind(id, userId).run();
      return (result.meta?.changes ?? result.changes ?? 0) > 0;
    },
  };
}

async function ownsActive(db, table, id, userId) {
  const row = await db.prepare(`SELECT id FROM ${table} WHERE id = ? AND user_id = ?`).bind(id, userId).first();
  return Boolean(row);
}

async function ownsActiveProjectForGoal(db, projectId, goalId, userId) {
  const row = await db.prepare("SELECT id FROM life_projects WHERE id = ? AND goal_id = ? AND user_id = ?").bind(projectId, goalId, userId).first();
  return Boolean(row);
}

function required(value, field, max, errors) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) errors[field] = "필수 항목입니다.";
  else if (text.length > max) errors[field] = `${max}자 이하로 입력해 주세요.`;
  return text;
}

function optional(value, field, max, errors) {
  const text = typeof value === "string" ? value.trim() : "";
  if (text.length > max) errors[field] = `${max}자 이하로 입력해 주세요.`;
  return text || null;
}

function optionalId(value, field, errors) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.length > 100) errors[field] = "연결할 항목을 다시 선택해 주세요.";
  return value || null;
}

function isIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
