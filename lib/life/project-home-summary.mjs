/** User-scoped, read-only summary for the authenticated home screen. */
export async function readProjectHomeSummary(db, userId, todayIso) {
  const [steps, journal] = await Promise.all([
    db.prepare(`SELECT project_id AS projectId,
      SUM(CASE WHEN status <> 'done' THEN 1 ELSE 0 END) AS openCount,
      SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) AS doneCount,
      SUM(CASE WHEN status = 'blocked' THEN 1 ELSE 0 END) AS blockedCount,
      SUM(CASE WHEN status <> 'done' AND due_on IS NOT NULL AND due_on < ? THEN 1 ELSE 0 END) AS overdueCount,
      MAX(CASE WHEN is_next = 1 THEN title END) AS nextStepTitle,
      MAX(CASE WHEN is_next = 1 THEN due_on END) AS nextStepDueOn,
      MAX(updated_at) AS lastStepActivityAt
      FROM project_steps WHERE user_id = ? AND archived_at IS NULL GROUP BY project_id`).bind(todayIso, userId).all(),
    db.prepare(`SELECT project_id AS projectId, MAX(created_at) AS lastJournalActivityAt
      FROM life_journal_entries WHERE user_id = ? AND project_id IS NOT NULL AND archived_at IS NULL GROUP BY project_id`).bind(userId).all(),
  ]);
  const summaries = new Map();
  for (const row of [...(steps.results ?? []), ...(journal.results ?? [])]) {
    const summary = summaries.get(row.projectId) ?? { openCount: 0, doneCount: 0, blockedCount: 0, overdueCount: 0, nextStepTitle: null, nextStepDueOn: null, lastStepActivityAt: null, lastJournalActivityAt: null };
    for (const field of ["openCount", "doneCount", "blockedCount", "overdueCount", "nextStepTitle", "nextStepDueOn", "lastStepActivityAt", "lastJournalActivityAt"]) {
      if (row[field] !== null && row[field] !== undefined) summary[field] = row[field];
    }
    summaries.set(row.projectId, summary);
  }
  return summaries;
}
