// Removes every row that belongs to one user. Tables keyed by `user_id` are listed
// explicitly so a new table must be added here on purpose (see the test).

export const USER_SCOPED_TABLES = [
  "lam_journal_entries",
  "life_journal_entries",
  "life_projects",
  "life_goals",
  "life_domains",
  "ai_reviews",
  "ai_runs",
  "ai_requests",
  "user_settings",
  "auth_sessions",
];

/** @param {D1Database} db @param {string} userId */
export async function deleteAccountData(db, userId) {
  if (typeof userId !== "string" || !userId) throw new Error("INVALID_USER");
  const statements = USER_SCOPED_TABLES.map((table) => db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).bind(userId));
  statements.push(db.prepare("DELETE FROM auth_users WHERE id = ?").bind(userId));
  await db.batch(statements);
}

export const ACCOUNT_DELETE_CONFIRMATION = "삭제";
