import { currentKstWeekWindow } from "../home/arrival-window.mjs";
import { provenanceStatement } from "../records/provenance.mjs";

// AI 자료함: learning sheets, briefings and research the owner receives. Gmail Lam lessons are imported only after explicit OAuth consent and manual sync.
// The original text (`body`) is written once at capture and never overwritten; `summary` is a separate, editable field.

const LIMITS = Object.freeze({ title: 200, sourceRef: 2000, topic: 80, summary: 4000, body: 40000 });

export const LIBRARY_KINDS = Object.freeze({
  learning_sheet: "Learning sheet",
  briefing: "Briefing",
  research: "Research",
  other: "Other",
});

export const LIBRARY_SOURCES = Object.freeze({ manual: "Saved manually", gmail: "Gmail read" });

const LIST_STATUSES = new Set(["active", "unread", "archived"]);
const TRACKING_PARAMS = /^(utm_[a-z]+|fbclid|gclid|mc_cid|mc_eid)$/i;

export function validateLibraryInput(input) {
  const errors = {};
  const kind = typeof input?.kind === "string" && input.kind in LIBRARY_KINDS ? input.kind : null;
  if (!kind) errors.kind = "Select a material type.";
  const title = requiredText(input?.title, "title", LIMITS.title, errors);
  const receivedOn = typeof input?.receivedOn === "string" ? input.receivedOn.trim() : "";
  if (!isIsoDate(receivedOn)) errors.receivedOn = "Check the received date.";
  const sourceRef = optionalText(input?.sourceRef, "sourceRef", LIMITS.sourceRef, errors);
  if (sourceRef && !normalizeSourceUrl(sourceRef)) errors.sourceRef = "Enter an original link starting with http or https.";
  const topic = optionalText(input?.topic, "topic", LIMITS.topic, errors);
  const summary = optionalText(input?.summary, "summary", LIMITS.summary, errors);
  const body = optionalText(input?.body, "body", LIMITS.body, errors);
  if (!body && !sourceRef && !errors.body && !errors.sourceRef) errors.body = "Paste the original text or enter its link.";
  const goalId = optionalId(input?.goalId, "goalId", errors);
  const projectId = optionalId(input?.projectId, "projectId", errors);
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { kind, title, receivedOn, sourceRef, topic, summary, body, goalId, projectId, sourceService: "manual" } };
}

export function validateLibraryPatch(input) {
  const errors = {};
  const value = {};
  if (input?.read !== undefined) {
    if (typeof input.read !== "boolean") errors.read = "Check the read status.";
    else value.read = input.read;
  }
  if (input?.archived !== undefined) {
    if (typeof input.archived !== "boolean") errors.archived = "Check the archive status.";
    else value.archived = input.archived;
  }
  if (input?.title !== undefined) value.title = requiredText(input.title, "title", LIMITS.title, errors);
  if (input?.topic !== undefined) value.topic = optionalText(input.topic, "topic", LIMITS.topic, errors);
  if (input?.summary !== undefined) value.summary = optionalText(input.summary, "summary", LIMITS.summary, errors);
  if (input?.goalId !== undefined) value.goalId = optionalId(input.goalId, "goalId", errors);
  if (input?.projectId !== undefined) value.projectId = optionalId(input.projectId, "projectId", errors);
  if (input?.body !== undefined) errors.body = "The original text cannot be edited after saving.";
  if (!Object.keys(value).length && !Object.keys(errors).length) errors.patch = "There are no changes to save.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value };
}

/**
 * Lower-cased host, no tracking params, no trailing slash. Returns null for non-http(s) values.
 * Fragments are dropped unless they look like an app route (`#inbox/<id>`), because hash-routed apps such as
 * Gmail identify the message only in the fragment — dropping it would collapse every mail link into one.
 */
export function normalizeSourceUrl(raw) {
  let url;
  try {
    url = new URL(String(raw).trim());
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  const route = url.hash.includes("/") ? url.hash : "";
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) if (TRACKING_PARAMS.test(key)) url.searchParams.delete(key);
  url.searchParams.sort();
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : "";
  const search = url.searchParams.toString();
  return `${url.protocol}//${url.host.toLowerCase()}${path}${search ? `?${search}` : ""}${route}`;
}

/** Gmail shows one message under several folder routes (#inbox/ID, #all/ID, #label/x/ID); the id is the last segment. */
function gmailMessageId(raw) {
  try{const url=new URL(raw);if(url.protocol!=='https:'||url.hostname!=='mail.google.com'||url.username||url.password||url.port||!/^\/mail(?:\/u\/\d+)?\/?$/.test(url.pathname))return null;return /\/([A-Za-z0-9_-]{8,200})$/.exec(url.hash)?.[1]??null;}catch{return null;}
}

export function libraryDedupeKey({ kind, receivedOn, title, sourceRef }) {
  const url = sourceRef ? normalizeSourceUrl(sourceRef) : null;
  const gmailId = url ? gmailMessageId(url) : null;
  if (gmailId) return `gmail:${gmailId}`;
  // A Gmail link without a message id (e.g. just the inbox) identifies nothing, so fall back to the title key.
  if (url && !url.startsWith("https://mail.google.com/")) return `url:${url}`;
  const normalizedTitle = String(title).trim().toLowerCase().replace(/\s+/g, " ");
  return `title:${kind}|${receivedOn}|${normalizedTitle}`;
}

// Gmail diary-section lessons (lib/gmail/import-store.mjs) keep their import record — JSON.stringify of
// {version:1, sourceKind:'morning_diary_lam_section', …}, key order fixed — in `summary`. That record is not text for a
// person: reads expose `summary` as NULL for those rows (plus `lesson` facts on detail), snippets and search use the
// body, and PATCH may not overwrite it (the importer reads sourceBodyHash back from it). Stored data is unchanged.
const SECTION_META_PREFIX = '{"version":1,"sourceKind":"morning_diary_lam_section"';
const sectionMetaSql = (table = "library_items") =>
  `(${table}.dedupe_key LIKE 'gmail-section:%' AND substr(${table}.summary, 1, ${SECTION_META_PREFIX.length}) = '${SECTION_META_PREFIX}')`;
/** `summary` as a person should see it: NULL when the column holds a diary-section import record. */
export const visibleSummarySql = (table = "library_items") => `(CASE WHEN ${sectionMetaSql(table)} THEN NULL ELSE ${table}.summary END)`;
export class ProvenanceSummaryError extends Error { constructor() { super("PROVENANCE_SUMMARY"); } }

/** Day / lesson date / heading from a diary-section import record, or null for any other summary. */
export function sectionLessonFacts(summary) {
  if (typeof summary !== "string" || !summary.startsWith(SECTION_META_PREFIX)) return null;
  let meta;
  try { meta = JSON.parse(summary); } catch { return null; }
  if (meta?.version !== 1 || meta.sourceKind !== "morning_diary_lam_section") return null;
  return {
    lessonDate: typeof meta.lessonDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(meta.lessonDate) ? meta.lessonDate : null,
    dayNumber: Number.isSafeInteger(meta.dayNumber) && meta.dayNumber > 0 ? meta.dayNumber : null,
    sourceHeading: typeof meta.sourceHeading === "string" && meta.sourceHeading.trim() ? meta.sourceHeading.trim() : null,
  };
}

const LIST_COLUMNS = `id, kind, title, source_service AS sourceService, source_ref AS sourceRef, received_on AS receivedOn, topic,
  substr(coalesce(${visibleSummarySql()}, body, ''), 1, 240) AS snippet, goal_id AS goalId, project_id AS projectId,
  (SELECT g.lesson_date FROM gmail_imports g WHERE g.user_id=library_items.user_id AND g.library_id=library_items.id) AS lessonDate,
  (SELECT g.received_at FROM gmail_imports g WHERE g.user_id=library_items.user_id AND g.library_id=library_items.id) AS gmailReceivedAt,
  COALESCE((SELECT gm.received_at FROM gmail_project_messages gm WHERE gm.user_id=library_items.user_id AND gm.library_id=library_items.id),
    (SELECT g.received_at FROM gmail_imports g WHERE g.user_id=library_items.user_id AND g.library_id=library_items.id), received_on, created_at) AS arrivalAt,
  (SELECT g.day_number FROM gmail_imports g WHERE g.user_id=library_items.user_id AND g.library_id=library_items.id) AS dayNumber,
  (SELECT g.message_id FROM gmail_imports g WHERE g.user_id=library_items.user_id AND g.library_id=library_items.id) AS gmailMessageId,
  (SELECT g.thread_id FROM gmail_imports g WHERE g.user_id=library_items.user_id AND g.library_id=library_items.id) AS gmailThreadId,
  (SELECT g.relation_kind FROM gmail_imports g WHERE g.user_id=library_items.user_id AND g.library_id=library_items.id) AS gmailRelation,
  (SELECT g.related_message_id FROM gmail_imports g WHERE g.user_id=library_items.user_id AND g.library_id=library_items.id) AS relatedGmailMessageId,
  COALESCE((SELECT classification FROM record_provenance r WHERE r.user_id=library_items.user_id AND r.record_type='library' AND r.record_id=library_items.id),'unknown') AS provenance,
  read_at AS readAt, confirmed_at AS confirmedAt, archived_at AS archivedAt, created_at AS createdAt`;

export function createLibraryStore(db) {
  return {
    async list(userId, options = {}) {
      const status = LIST_STATUSES.has(options.status) ? options.status : "active";
      const limit = Math.min(Math.max(Number(options.limit) || 100, 1), 200);
      const where = ["user_id = ?", "NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=library_items.user_id AND r.record_type='library' AND r.record_id=library_items.id AND r.classification='synthetic_confirmed')"];
      const params = [userId];
      if (status === "archived") where.push("archived_at IS NOT NULL");
      else where.push("archived_at IS NULL");
      if (status === "unread") where.push("read_at IS NULL");
      if (options.kind && options.kind in LIBRARY_KINDS) { where.push("kind = ?"); params.push(options.kind); }
      if (typeof options.topic === "string" && options.topic.trim()) { where.push("topic = ?"); params.push(options.topic.trim()); }
      const query = typeof options.q === "string" ? options.q.trim().slice(0, 200) : "";
      if (query) {
        const pattern = likePattern(query);
        where.push(`(title LIKE ? ESCAPE '\\' OR topic LIKE ? ESCAPE '\\' OR ${visibleSummarySql()} LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\')`);
        params.push(pattern, pattern, pattern, pattern);
      }
      const result = await db
        .prepare(`SELECT ${LIST_COLUMNS} FROM library_items WHERE ${where.join(" AND ")} ORDER BY received_on DESC, created_at DESC LIMIT ?`)
        .bind(...params, limit)
        .all();
      return (result.results ?? []).map(withConfirmation);
    },

    async get(userId, id) {
      const item = await db
        .prepare(`SELECT id, kind, title, source_service AS sourceService, source_ref AS sourceRef, received_on AS receivedOn, topic, summary, body, dedupe_key AS dedupeKey,
          goal_id AS goalId, project_id AS projectId, read_at AS readAt, confirmed_at AS confirmedAt, archived_at AS archivedAt, created_at AS createdAt, updated_at AS updatedAt
          , (SELECT g.lesson_date FROM gmail_imports g WHERE g.user_id=library_items.user_id AND g.library_id=library_items.id) AS lessonDate
          , (SELECT g.received_at FROM gmail_imports g WHERE g.user_id=library_items.user_id AND g.library_id=library_items.id) AS gmailReceivedAt
          , (SELECT g.day_number FROM gmail_imports g WHERE g.user_id=library_items.user_id AND g.library_id=library_items.id) AS dayNumber
          , (SELECT g.message_id FROM gmail_imports g WHERE g.user_id=library_items.user_id AND g.library_id=library_items.id) AS gmailMessageId
          , (SELECT g.thread_id FROM gmail_imports g WHERE g.user_id=library_items.user_id AND g.library_id=library_items.id) AS gmailThreadId
          , (SELECT g.relation_kind FROM gmail_imports g WHERE g.user_id=library_items.user_id AND g.library_id=library_items.id) AS gmailRelation
          , (SELECT g.related_message_id FROM gmail_imports g WHERE g.user_id=library_items.user_id AND g.library_id=library_items.id) AS relatedGmailMessageId
          , COALESCE((SELECT classification FROM record_provenance r WHERE r.user_id=library_items.user_id AND r.record_type='library' AND r.record_id=library_items.id),'unknown') AS provenance
          FROM library_items WHERE id = ? AND user_id = ?`)
        .bind(id, userId)
        .first();
      if (!item) return null;
      const { dedupeKey, ...rest } = item;
      const lesson = String(dedupeKey ?? "").startsWith("gmail-section:") ? sectionLessonFacts(rest.summary) : null;
      if (lesson) {
        rest.summary = null;
        rest.lessonDate ??= lesson.lessonDate;
        rest.dayNumber ??= lesson.dayNumber;
      }
      return withConfirmation({ ...rest, lesson });
    },

    /** Explicit acknowledgement only. The first successful write wins, even on retries. */
    async confirm({ userId, id, now }) {
      const item = await db.prepare(`UPDATE library_items SET confirmed_at = coalesce(confirmed_at, ?)
        WHERE user_id = ? AND id = ? AND NOT EXISTS (
          SELECT 1 FROM record_provenance r WHERE r.user_id=library_items.user_id
          AND r.record_type='library' AND r.record_id=library_items.id AND r.classification='synthetic_confirmed')
        RETURNING id, confirmed_at AS confirmedAt`).bind(now, userId, id).first();
      return item ? withConfirmation(item) : null;
    },

    /** The entire existing Home cohort, independent of the page size or read state. */
    async attention(userId, { now = Date.now(), limit = 100, offset = 0 } = {}) {
      const window = currentKstWeekWindow(now);
      const cohort = `WITH projected AS (
        SELECT ${LIST_COLUMNS} FROM library_items WHERE user_id = ? AND archived_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=library_items.user_id
          AND r.record_type='library' AND r.record_id=library_items.id AND r.classification='synthetic_confirmed')
      ), timed AS (SELECT *, CASE WHEN typeof(arrivalAt) IN ('integer','real') THEN arrivalAt
          ELSE round((julianday(arrivalAt)-2440587.5)*86400000) END AS arrivalMs FROM projected),
      cohort AS (SELECT * FROM timed WHERE arrivalMs >= ? AND arrivalMs < ?)`;
      const params = [userId, window.start, window.end];
      const [page, count] = await db.batch([
        db.prepare(`${cohort} SELECT * FROM cohort ORDER BY arrivalMs DESC, createdAt DESC, id LIMIT ? OFFSET ?`).bind(...params, limit, offset),
        db.prepare(`${cohort} SELECT count(*) AS total, coalesce(sum(confirmedAt IS NULL),0) AS unconfirmed FROM cohort`).bind(...params),
      ]);
      const total = Number(count.results[0].total), unconfirmed = Number(count.results[0].unconfirmed);
      const items = (page.results ?? []).map(row => {
        const item = { ...row };
        delete item.arrivalMs;
        return withConfirmation(item);
      });
      return { items, summary: { total, unconfirmed, confirmed: total - unconfirmed },
        window: { start: new Date(window.start).toISOString(), end: new Date(window.end).toISOString(), timeZone: 'Asia/Seoul' },
        page: { limit, offset, hasMore: offset + items.length < total } };
    },

    /** Unread count and the newest unread items for the home summary. */
    async overview(userId, limit = 3) {
      const [count, recent, topics] = await Promise.all([
        db.prepare("SELECT count(*) AS total, coalesce(sum(CASE WHEN archived_at IS NULL AND read_at IS NULL THEN 1 ELSE 0 END), 0) AS unread FROM library_items i WHERE user_id = ? AND NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=i.user_id AND r.record_type='library' AND r.record_id=i.id AND r.classification='synthetic_confirmed')").bind(userId).first(),
        db.prepare(`SELECT i.id, i.kind, i.title, i.received_on AS receivedOn, i.topic FROM library_items i WHERE i.user_id = ? AND i.archived_at IS NULL AND i.read_at IS NULL AND NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=i.user_id AND r.record_type='library' AND r.record_id=i.id AND r.classification='synthetic_confirmed') ORDER BY i.received_on DESC, i.created_at DESC LIMIT ?`).bind(userId, limit).all(),
        db.prepare("SELECT i.topic, count(*) AS count FROM library_items i WHERE i.user_id = ? AND i.archived_at IS NULL AND i.topic IS NOT NULL AND NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=i.user_id AND r.record_type='library' AND r.record_id=i.id AND r.classification='synthetic_confirmed') GROUP BY i.topic ORDER BY count DESC, i.topic LIMIT 12").bind(userId).all(),
      ]);
      return { total: Number(count?.total ?? 0), unread: Number(count?.unread ?? 0), recentUnread: recent.results ?? [], topics: topics.results ?? [] };
    },

    /** Returns `{ item }` on insert or `{ duplicateId }` when the same source (or same kind/date/title) already exists. */
    async create({ id, userId, input, now }) {
      await assertRelations(db, userId, input);
      const dedupeKey = libraryDedupeKey(input);
      const existing = await db.prepare("SELECT id FROM library_items WHERE user_id = ? AND dedupe_key = ?").bind(userId, dedupeKey).first();
      if (existing) return { duplicateId: existing.id };
      try {
        await db.batch([
          db.prepare(`INSERT INTO library_items (id, user_id, kind, title, source_service, source_ref, dedupe_key, received_on, topic, summary, body, goal_id, project_id, read_at, archived_at, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?)`)
            .bind(id, userId, input.kind, input.title, input.sourceService, input.sourceRef, dedupeKey, input.receivedOn, input.topic, input.summary, input.body, input.goalId, input.projectId, now, now),
          provenanceStatement(db, { userId, recordType: "library", recordId: id, createdAt: now }),
        ]);
      } catch (error) {
        // A concurrent save of the same source lost the race to the unique index.
        if (String(error?.message ?? error).includes("UNIQUE")) {
          const winner = await db.prepare("SELECT id FROM library_items WHERE user_id = ? AND dedupe_key = ?").bind(userId, dedupeKey).first();
          if (winner) return { duplicateId: winner.id };
        }
        throw error;
      }
      return { item: { id, ...input, dedupeKey, readAt: null, confirmed: false, confirmedAt: null, archivedAt: null, createdAt: now, updatedAt: now } };
    },

    async update({ id, userId, patch, now }) {
      const current = await db.prepare(`SELECT goal_id AS goalId, project_id AS projectId, ${sectionMetaSql()} AS sectionMeta FROM library_items WHERE id = ? AND user_id = ?`).bind(id, userId).first();
      if (!current) return false;
      if (patch.summary !== undefined && current.sectionMeta) throw new ProvenanceSummaryError();
      const relations = { goalId: patch.goalId !== undefined ? patch.goalId : current.goalId, projectId: patch.projectId !== undefined ? patch.projectId : current.projectId };
      if (patch.goalId !== undefined || patch.projectId !== undefined) await assertRelations(db, userId, relations);
      const sets = [];
      const params = [];
      // Marking read again keeps the first read time.
      if (patch.read !== undefined) { sets.push(patch.read ? "read_at = coalesce(read_at, ?)" : "read_at = ?"); params.push(patch.read ? now : null); }
      if (patch.archived !== undefined) { sets.push("archived_at = ?"); params.push(patch.archived ? now : null); }
      for (const [field, column] of [["title", "title"], ["topic", "topic"], ["summary", "summary"], ["goalId", "goal_id"], ["projectId", "project_id"]]) {
        if (patch[field] !== undefined) { sets.push(`${column} = ?`); params.push(patch[field]); }
      }
      sets.push("updated_at = ?");
      params.push(now);
      await db.prepare(`UPDATE library_items SET ${sets.join(", ")} WHERE id = ? AND user_id = ?`).bind(...params, id, userId).run();
      return true;
    },
  };
}

async function assertRelations(db, userId, { goalId, projectId }) {
  if (goalId && !(await owns(db, "life_goals", goalId, userId))) throw new Error("INVALID_RELATION");
  if (projectId && !(await db.prepare("SELECT id FROM life_projects WHERE deleted_at IS NULL AND id = ? AND user_id = ? AND archived_at IS NULL").bind(projectId, userId).first())) throw new Error("INVALID_RELATION");
}

async function owns(db, table, id, userId) {
  return Boolean(await db.prepare(`SELECT id FROM ${table} WHERE id = ? AND user_id = ?`).bind(id, userId).first());
}

function likePattern(term) {
  return `%${term.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_")}%`;
}

function requiredText(value, field, max, errors) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) errors[field] = "This field is required.";
  else if (text.length > max) errors[field] = `Enter no more than ${max.toLocaleString("en-US")} characters.`;
  return text;
}

function optionalText(value, field, max, errors) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") { errors[field] = "Check the input format."; return null; }
  const text = value.trim();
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

function withConfirmation(item) { return { ...item, confirmed: item.confirmedAt !== null }; }
