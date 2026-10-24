const SCOPE = "core-quests";
const SCHEMA_VERSION = 1;
const CORE_QUEST_IDS = new Set(["YQ-20", "YQ-14", "YQ-8"]);
const DISPLAY_TTL_MS = 24 * 60 * 60 * 1000;
const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
const FAILURES = new Set(["permission_error", "schema_error", "timeout", "error"]);

const SELECT_SNAPSHOT_SQL = `
  SELECT schema_version, snapshot_json, success_at
  FROM notion_snapshot
  WHERE scope = ?
`;

const UPSERT_SNAPSHOT_SQL = `
  INSERT INTO notion_snapshot (
    scope, schema_version, snapshot_json, content_hash, success_at, expires_at, retained_until
  ) VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(scope) DO UPDATE SET
    schema_version = excluded.schema_version,
    snapshot_json = excluded.snapshot_json,
    content_hash = excluded.content_hash,
    success_at = excluded.success_at,
    expires_at = excluded.expires_at,
    retained_until = excluded.retained_until
  WHERE notion_snapshot.success_at < excluded.success_at
     OR (notion_snapshot.success_at = excluded.success_at
         AND notion_snapshot.content_hash <> excluded.content_hash)
`;

const UPSERT_STATE_SQL = `
  INSERT INTO notion_read_state (
    scope, last_attempt_at, result, failure, last_success_at
  ) VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(scope) DO UPDATE SET
    last_attempt_at = excluded.last_attempt_at,
    result = excluded.result,
    failure = excluded.failure,
    last_success_at = COALESCE(excluded.last_success_at, notion_read_state.last_success_at)
  WHERE notion_read_state.last_attempt_at <= excluded.last_attempt_at
`;

const DELETE_EXPIRED_SNAPSHOT_SQL = `
  DELETE FROM notion_snapshot
  WHERE scope = ? AND retained_until < ?
`;

const DELETE_OLD_STATE_SQL = `
  DELETE FROM notion_read_state
  WHERE scope = ? AND last_attempt_at < ?
`;

const OBSERVE_HEALTH_SQL = `
  SELECT
    (SELECT schema_version FROM notion_snapshot WHERE scope = ?) AS schema_version,
    (SELECT success_at FROM notion_snapshot WHERE scope = ?) AS success_at,
    (SELECT expires_at FROM notion_snapshot WHERE scope = ?) AS expires_at,
    (SELECT last_attempt_at FROM notion_read_state WHERE scope = ?) AS last_attempt_at,
    (SELECT failure FROM notion_read_state WHERE scope = ?) AS failure
`;

export function createD1NotionSnapshotStore(db) {
  if (!db?.prepare || !db?.batch) {
    throw new TypeError("A D1 binding is required");
  }

  return {
    async load() {
      const row = await db.prepare(SELECT_SNAPSHOT_SQL).bind(SCOPE).first();
      if (!row) return null;
      if (Number(row.schema_version) !== SCHEMA_VERSION) {
        throw new TypeError("Unsupported snapshot schema");
      }
      const projects = deserializeProjects(row.snapshot_json);
      return {
        source: "notion_cache",
        connection: {
          status: "cached",
          checkedAt: String(row.success_at),
          lastSuccessAt: String(row.success_at),
          message: "Last successful Notion snapshot · Sites D1",
        },
        projects,
        approvals: [],
      };
    },

    async recordSuccess(snapshot) {
      const successAt = requiredTimestamp(snapshot?.connection?.lastSuccessAt);
      const checkedAt = requiredTimestamp(snapshot?.connection?.checkedAt);
      const result = snapshot?.connection?.status;
      if (!['connected', 'empty'].includes(result)) {
        throw new TypeError("Only successful live snapshots may be persisted");
      }
      const serialized = JSON.stringify(sanitizeProjects(snapshot.projects));
      const expiresAt = addMs(successAt, DISPLAY_TTL_MS);
      const retainedUntil = addMs(successAt, RETENTION_MS);
      await db.batch([
        db.prepare(UPSERT_SNAPSHOT_SQL).bind(
          SCOPE,
          SCHEMA_VERSION,
          serialized,
          stableHash(serialized),
          successAt,
          expiresAt,
          retainedUntil,
        ),
        db.prepare(UPSERT_STATE_SQL).bind(SCOPE, checkedAt, result, null, successAt),
      ]);
    },

    async recordFailure({ checkedAt, failure, lastSuccessAt }) {
      const safeFailure = FAILURES.has(failure) ? failure : "error";
      await db.prepare(UPSERT_STATE_SQL)
        .bind(
          SCOPE,
          requiredTimestamp(checkedAt),
          safeFailure,
          safeFailure,
          lastSuccessAt ? requiredTimestamp(lastSuccessAt) : null,
        )
        .run();
    },

    async cleanup(now) {
      const checkedAt = requiredTimestamp(now);
      await db.batch([
        db.prepare(DELETE_EXPIRED_SNAPSHOT_SQL).bind(SCOPE, checkedAt),
        db.prepare(DELETE_OLD_STATE_SQL).bind(SCOPE, addMs(checkedAt, -RETENTION_MS)),
      ]);
    },

    async observe(now) {
      const checkedAt = requiredTimestamp(now);
      let row;
      try {
        row = await db.prepare(OBSERVE_HEALTH_SQL)
          .bind(SCOPE, SCOPE, SCOPE, SCOPE, SCOPE)
          .first();
      } catch (error) {
        if (isMissingMigration(error)) {
          return {
            available: false,
            status: "migration_missing",
            schemaVersion: null,
            lastStoredAt: null,
            lastAttemptAt: null,
            lastFailure: null,
          };
        }
        throw error;
      }
      const schemaVersion = row?.schema_version == null ? null : Number(row.schema_version);
      const lastStoredAt = optionalTimestamp(row?.success_at);
      const expiresAt = optionalTimestamp(row?.expires_at);
      const lastAttemptAt = optionalTimestamp(row?.last_attempt_at);
      const lastFailure = row?.failure == null ? null : normalizeFailure(row.failure);

      let status = "available";
      if (schemaVersion != null && schemaVersion !== SCHEMA_VERSION) {
        status = "schema_mismatch";
      } else if (!lastStoredAt) {
        status = "empty";
      } else if (!expiresAt || Date.parse(checkedAt) > Date.parse(expiresAt)) {
        status = "expired";
      } else if (lastFailure) {
        status = "stale";
      }

      return {
        available: true,
        status,
        schemaVersion,
        lastStoredAt,
        lastAttemptAt,
        lastFailure,
      };
    },
  };
}

function sanitizeProjects(projects) {
  if (!Array.isArray(projects)) throw new TypeError("Snapshot projects must be an array");
  return projects
    .filter((project) => CORE_QUEST_IDS.has(project?.id))
    .map((project) => ({
      id: requiredText(project.id),
      name: requiredText(project.name),
      status: requiredText(project.status),
      priority: requiredText(project.priority),
      owner: requiredText(project.owner),
      nextAction: requiredText(project.nextAction),
      evidence: Boolean(project.evidence),
      updatedAt: requiredTimestamp(project.updatedAt),
    }));
}

function deserializeProjects(value) {
  const parsed = JSON.parse(String(value));
  return sanitizeProjects(parsed).map((project) => ({
    ...project,
    evidence: project.evidence ? "Registered" : null,
  }));
}

function requiredText(value) {
  if (typeof value !== "string" || !value.trim()) throw new TypeError("Invalid snapshot field");
  return value.trim();
}

function requiredTimestamp(value) {
  const timestamp = requiredText(value);
  if (!Number.isFinite(Date.parse(timestamp))) throw new TypeError("Invalid snapshot timestamp");
  return timestamp;
}

function optionalTimestamp(value) {
  if (value == null) return null;
  return requiredTimestamp(String(value));
}

function normalizeFailure(value) {
  return FAILURES.has(value) ? value : "error";
}

function isMissingMigration(error) {
  const message = typeof error?.message === "string" ? error.message.toLowerCase() : "";
  return message.includes("no such table") || message.includes("no such column");
}

function addMs(value, delta) {
  return new Date(Date.parse(value) + delta).toISOString();
}

function stableHash(value) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export const persistencePolicy = Object.freeze({
  scope: SCOPE,
  schemaVersion: SCHEMA_VERSION,
  displayTtlMs: DISPLAY_TTL_MS,
  retentionMs: RETENTION_MS,
});
