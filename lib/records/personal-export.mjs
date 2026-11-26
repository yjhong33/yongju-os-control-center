import "../app-edition.mjs";
const MAX_ROWS = 10_000;
const MAX_BYTES = 8 * 1024 * 1024;

// Fixed user-authored records only. Integration credentials, caches, and server state are deliberately absent.
const TABLES = Object.freeze([
  ["domains", "life_domains", "id"],
  ["goals", "life_goals", "id"],
  ["projects", "life_projects", "id"],
  ["project_steps", "project_steps", "id"],
  ["journal_entries", "life_journal_entries", "id"],
  ["weekly_concepts", "weekly_concepts", "week_start"],
  ["weekly_project_links", "weekly_concept_projects", "week_start, project_id"],
  ["library_items", "library_items", "id"],
  ["lam_entries", "lam_journal_entries", "id"],
  ["lam_insight_links", "lam_insight_links", "lam_id, library_id"],
  ["gmail_message_metadata", "gmail_message_metadata", "message_id"],
  ["lam_source_reviews", "lam_source_reviews", "project_id, source_id"],
  ["ai_requests", "ai_requests", "id"],
  ["ai_runs", "ai_runs", "id"],
  ["ai_reviews", "ai_reviews", "id"],
  ["record_provenance", "record_provenance", "record_type, record_id"],
  // 30 Days (2026-11-24): the to-do list, checks and notes people write every day.
  ["thirty_days_items", "personal_os_day_items", "id"],
  ["thirty_days_item_schedules", "personal_os_day_item_schedules", "item_id, effective_from"],
  ["thirty_days_item_revisions", "personal_os_day_item_revisions", "id"],
  ["thirty_days_checks", "personal_os_day_checks", "item_id, date"],
  ["thirty_days_reflections", "personal_os_day_reflections", "project_id, date"],
  ["thirty_days_weekly_keeps", "personal_os_day_weekly_keeps", "project_id, week_start"],
  ["experiment_habits", "personal_os_habits", "id"],
  ["experiment_habit_logs", "personal_os_habit_logs", "habit_id, log_date"],
  ["experiment_tasks", "personal_os_tasks", "id"],
  ["experiment_recurrences", "personal_os_recurrences", "id"],
  ["experiment_occurrences", "personal_os_occurrences", "rule_id, occurrence_date"],
  ["experiment_reflections", "personal_os_reflections", "project_id, entry_date"],
  ["experiment_weekly_reflections", "personal_os_weekly_reflections", "project_id, week_start"],
  ["experiment_decisions", "personal_os_decisions", "id"],
]);
// Tables created on first use (profile, item icons): read when present, skipped when not created yet.
const OPTIONAL_TABLES = Object.freeze([
  ["thirty_days_misses", "personal_os_day_misses"],
  ["project_milestones", "project_milestones"],
  ["project_calendar_colors", "project_calendar_colors"],
  ["project_weekly_reviews", "project_weekly_reviews"],
  ["profile", "onboarding_profiles"],
  ["profile_details", "profile_details"],
  ["item_icons", "personal_os_item_icons"],
  ["profile_avatar", "profile_avatars"],
]);
export const EXPORT_TABLES = TABLES;
export const EXPORT_OPTIONAL_TABLES = OPTIONAL_TABLES;
/** A short, one-way account marker so a backup can only be read back into the account it came from. */
export async function accountMarker(userId) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("curlio-records:" + userId)));
  return [...bytes.slice(0, 8)].map(b => b.toString(16).padStart(2, "0")).join("");
}

export class PersonalExportError extends Error {
  constructor(code) { super(code); this.code = code; }
}

function cleanRow(row) {
  const { user_id: _owner, ...record } = row;
  return record;
}

/** Build an owner-only archive. The caller must pass identity from server authentication, never request input. */
export async function buildPersonalRecordsExport(db, userId, { now = () => new Date() } = {}) {
  if (!db?.prepare || !db?.batch || typeof userId !== "string" || !userId || userId.length > 256) {
    throw new PersonalExportError("export_unavailable");
  }
  const statements = TABLES.map(([, table, orderBy]) => db.prepare(
    `SELECT * FROM "${table}" WHERE user_id = ? ORDER BY ${orderBy} LIMIT ?`,
  ).bind(userId, MAX_ROWS + 1));
  const results = await db.batch(statements);
  if (!Array.isArray(results) || results.length !== TABLES.length) throw new PersonalExportError("export_unavailable");
  const records = {};
  let totalRows = 0;
  for (const [index, [key]] of TABLES.entries()) {
    const rows = Array.isArray(results[index]?.results) ? results[index].results : [];
    totalRows += rows.length;
    if (rows.length > MAX_ROWS || totalRows > MAX_ROWS) throw new PersonalExportError("export_limit_exceeded");
    records[key] = rows.map(cleanRow);
  }
  for (const [key, table] of OPTIONAL_TABLES) {
    let rows = [];
    try { rows = (await db.prepare(`SELECT * FROM "${table}" WHERE user_id = ? LIMIT ?`).bind(userId, MAX_ROWS + 1).all())?.results ?? []; }
    catch (error) {
      // New project records may be absent before migration; storage/quota failures must not produce an incomplete backup.
      if (["project_milestones", "project_calendar_colors", "project_weekly_reviews", "personal_os_day_misses"].includes(table) && !/no such table/i.test(String(error?.message))) throw error;
      continue;
    } // not created for this account yet
    totalRows += rows.length;
    if (rows.length > MAX_ROWS || totalRows > MAX_ROWS) throw new PersonalExportError("export_limit_exceeded");
    records[key] = rows.map(cleanRow);
  }
  const archive = {
    format: "yongju-os-personal-records/v2",
    exportedAt: now().toISOString(),
    account: await accountMarker(userId),
    datasetNote: "Records with confirmed synthetic provenance are identified in record_provenance. Older records without provenance are unknown and were not inferred from names or dates.",
    included: Object.keys(records),
    excluded: ["authentication secrets and tokens", "Calendar/Notion connection state and caches", "weather cache and server settings"],
    records,
  };
  const body = JSON.stringify(archive, null, 2);
  if (Buffer.byteLength(body, "utf8") > MAX_BYTES) throw new PersonalExportError("export_limit_exceeded");
  return { body, rowCount: totalRows, bytes: Buffer.byteLength(body, "utf8") };
}

export function createPersonalExportHandler({ getUser, getDb, now = () => new Date() }) {
  return async function GET() {
    const user = await getUser();
    if (!user?.userId) return Response.json({ ok: false, code: "unauthenticated" }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
    try {
      const result = await buildPersonalRecordsExport(getDb(), user.userId, { now });
      const day = now().toISOString().slice(0, 10);
      return new Response(result.body, { status: 200, headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${__APP_EDITION__ === "friends" ? "curlio" : "yongju-os"}-records-${day}.json"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      } });
    } catch (error) {
      const tooLarge = error instanceof PersonalExportError && error.code === "export_limit_exceeded";
      return Response.json({ ok: false, code: tooLarge ? "export_limit_exceeded" : "export_unavailable" }, {
        status: tooLarge ? 413 : 503,
        headers: { "Cache-Control": "private, no-store" },
      });
    }
  };
}
