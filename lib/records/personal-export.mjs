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
]);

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
  const archive = {
    format: "yongju-os-personal-records/v1",
    exportedAt: now().toISOString(),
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
        "Content-Disposition": `attachment; filename="yongju-os-records-${day}.json"`,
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
