const RECORD_TYPES = new Set(["goal", "project", "journal", "library", "lam", "weekly"]);

export function provenanceStatement(db, { userId, recordType, recordId, classification = "user_authored", evidence = "created_by_authenticated_user", createdAt }) {
  if (!RECORD_TYPES.has(recordType) || !userId || !recordId || !createdAt) throw new Error("INVALID_PROVENANCE");
  return db.prepare(`INSERT OR IGNORE INTO record_provenance
    (user_id, record_type, record_id, classification, evidence, created_at)
    VALUES (?, ?, ?, ?, ?, ?)`)
    .bind(userId, recordType, recordId, classification, evidence, createdAt);
}

export async function listConfirmedSyntheticRecords(db, userId) {
  const queries = [
    ["project", `SELECT p.id, p.title, p.description AS detail, p.updated_at AS occurredAt, p.archived_at AS archivedAt,
      (SELECT title FROM life_goals g WHERE g.user_id=p.user_id AND g.id=p.goal_id) AS related
      FROM life_projects p JOIN record_provenance r ON r.user_id=p.user_id AND r.record_type='project' AND r.record_id=p.id
      WHERE p.deleted_at IS NULL AND p.user_id=? AND r.classification='synthetic_confirmed' ORDER BY p.updated_at DESC LIMIT 100`],
    ["goal", `SELECT g.id, g.title, g.description AS detail, g.updated_at AS occurredAt, g.archived_at AS archivedAt,
      NULL AS related FROM life_goals g JOIN record_provenance r ON r.user_id=g.user_id AND r.record_type='goal' AND r.record_id=g.id
      WHERE g.user_id=? AND r.classification='synthetic_confirmed' ORDER BY g.updated_at DESC LIMIT 100`],
    ["journal", `SELECT j.id, j.title, j.body AS detail, j.occurred_at AS occurredAt, j.archived_at AS archivedAt,
      (SELECT title FROM life_projects p WHERE p.deleted_at IS NULL AND p.user_id=j.user_id AND p.id=j.project_id) AS related
      FROM life_journal_entries j JOIN record_provenance r ON r.user_id=j.user_id AND r.record_type='journal' AND r.record_id=j.id
      WHERE j.user_id=? AND r.classification='synthetic_confirmed' ORDER BY j.occurred_at DESC LIMIT 100`],
    ["library", `SELECT i.id, i.title, coalesce(i.summary,i.body,'') AS detail, i.received_on AS occurredAt, i.archived_at AS archivedAt,
      (SELECT title FROM life_projects p WHERE p.deleted_at IS NULL AND p.user_id=i.user_id AND p.id=i.project_id) AS related
      FROM library_items i JOIN record_provenance r ON r.user_id=i.user_id AND r.record_type='library' AND r.record_id=i.id
      WHERE i.user_id=? AND r.classification='synthetic_confirmed' ORDER BY i.received_on DESC LIMIT 100`],
    ["lam", `SELECT l.id, l.topic AS title, l.answer AS detail, l.study_date AS occurredAt, NULL AS archivedAt,
      (SELECT group_concat(i.title, ' · ') FROM lam_insight_links x JOIN library_items i ON i.user_id=x.user_id AND i.id=x.library_id WHERE x.user_id=l.user_id AND x.lam_id=l.id) AS related
      FROM lam_journal_entries l JOIN record_provenance r ON r.user_id=l.user_id AND r.record_type='lam' AND r.record_id=l.id
      WHERE l.user_id=? AND r.classification='synthetic_confirmed' ORDER BY l.study_date DESC LIMIT 100`],
    ["weekly", `SELECT w.week_start AS id, w.title, w.body || CASE WHEN coalesce(w.retrospective,'')='' THEN '' ELSE char(10)||w.retrospective END AS detail,
      w.week_start AS occurredAt, NULL AS archivedAt, NULL AS related
      FROM weekly_concepts w JOIN record_provenance r ON r.user_id=w.user_id AND r.record_type='weekly' AND r.record_id=w.week_start
      WHERE w.user_id=? AND r.classification='synthetic_confirmed' ORDER BY w.week_start DESC LIMIT 100`],
  ];
  const results = await Promise.all(queries.map(async ([type, query]) => {
    const result = await db.prepare(query).bind(userId).all();
    return (result.results ?? []).map(row => ({ ...row, type, evidence: "confirmed_synthetic", readOnly: true }));
  }));
  return results.flat().sort((a,b) => String(b.occurredAt).localeCompare(String(a.occurredAt)));
}

export function createTestDataApi({ getUser, getDb }) {
  return async function handle(request) {
    const user = await getUser();
    if (!user?.userId) return Response.json({ ok: false, code: "unauthenticated" }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
    if (request.method !== "GET") return Response.json({ ok: false, code: "method_not_allowed" }, { status: 405, headers: { "Cache-Control": "private, no-store" } });
    const db = await getDb();
    if (!db) return Response.json({ ok: false, code: "storage_unavailable" }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
    try {
      const items = await listConfirmedSyntheticRecords(db.withSession?.("first-primary") ?? db, user.userId);
      return Response.json({ ok: true, items, count: items.length }, { headers: { "Cache-Control": "private, no-store" } });
    } catch {
      return Response.json({ ok: false, code: "storage_unavailable" }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
    }
  };
}
