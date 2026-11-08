export async function insertOAuthState(db, { userId, stateHash, verifier, expiresAt, now }) {
  await db.batch([
    db.prepare("DELETE FROM gmail_oauth_states WHERE user_id = ? AND expires_at <= ?").bind(userId, now),
    db.prepare(
      "INSERT INTO gmail_oauth_states (state_hash, user_id, code_verifier, expires_at) VALUES (?, ?, ?, ?)",
    ).bind(stateHash, userId, verifier, expiresAt),
  ]);
}

export async function consumeOAuthState(db, { userId, stateHash, now }) {
  const result = await db.prepare(
    "DELETE FROM gmail_oauth_states WHERE state_hash = ? AND user_id = ? AND consumed_at IS NULL AND expires_at > ? RETURNING code_verifier AS verifier",
  ).bind(stateHash, userId, now).all();
  const state = result.results?.[0];
  return state?.verifier ? { verifier: state.verifier } : null;
}

export async function getGmailConnection(db, userId) {
  return db.prepare(
    "SELECT refresh_token_enc AS refreshTokenEnc, granted_scopes AS grantedScopes, connected_email AS connectedEmail, last_sync_at AS lastSyncAt, sync_failure AS syncFailure FROM gmail_connections WHERE user_id = ?",
  ).bind(userId).first();
}

export async function saveGmailConnection(db, { userId, refreshTokenEnc, grantedScopes, connectedEmail, now }) {
  await db.prepare(
    "INSERT INTO gmail_connections (user_id, refresh_token_enc, granted_scopes, connected_email, created_at, updated_at, last_sync_at, sync_failure) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL) ON CONFLICT(user_id) DO UPDATE SET refresh_token_enc = excluded.refresh_token_enc, granted_scopes = excluded.granted_scopes, connected_email = excluded.connected_email, updated_at = excluded.updated_at, sync_failure = NULL",
  ).bind(userId, refreshTokenEnc, JSON.stringify(grantedScopes), connectedEmail, now, now).run();
}

/** @param {D1Database} db @param {{ userId: string, syncedAt?: number | null, failure?: string | null }} input */
export async function recordGmailSync(db, { userId, syncedAt = null, failure = null }) {
  await db.prepare(
    "UPDATE gmail_connections SET last_sync_at = COALESCE(?, last_sync_at), sync_failure = ?, updated_at = ? WHERE user_id = ?",
  ).bind(syncedAt, failure, Date.now(), userId).run();
}

export async function getGmailStatuses(db, userId, messageIds) {
  if (messageIds.length === 0) return {};
  const placeholders = messageIds.map(() => "?").join(",");
  const result = await db.prepare(
    `SELECT message_id AS messageId, status, snoozed_until AS snoozedUntil FROM gmail_attention_status WHERE user_id = ? AND message_id IN (${placeholders})`,
  ).bind(userId, ...messageIds).all();
  return Object.fromEntries((result.results ?? []).map((row) => [row.messageId, {
    status: row.status,
    snoozedUntil: row.snoozedUntil,
  }]));
}

export async function getGmailMutation(db, userId, clientMutationId) {
  const row = await db.prepare(
    "SELECT response_json AS responseJson FROM gmail_attention_mutations WHERE user_id = ? AND client_mutation_id = ?",
  ).bind(userId, clientMutationId).first();
  return row?.responseJson ? JSON.parse(row.responseJson) : null;
}

export async function setGmailStatus(db, { userId, messageId, threadId, status, snoozedUntil, clientMutationId, now }) {
  const previous = await db.prepare(
    "SELECT response_json AS responseJson FROM gmail_attention_mutations WHERE user_id = ? AND client_mutation_id = ?",
  ).bind(userId, clientMutationId).first();
  if (previous?.responseJson) return JSON.parse(previous.responseJson);
  const response = { messageId, status, snoozedUntil };
  try {
    await db.batch([
      db.prepare(
        "INSERT INTO gmail_attention_status (user_id, message_id, thread_id, status, snoozed_until, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id, message_id) DO UPDATE SET thread_id = excluded.thread_id, status = excluded.status, snoozed_until = excluded.snoozed_until, updated_at = excluded.updated_at",
      ).bind(userId, messageId, threadId, status, snoozedUntil, now, now),
      db.prepare(
        "INSERT INTO gmail_attention_mutations (user_id, client_mutation_id, response_json, created_at) VALUES (?, ?, ?, ?)",
      ).bind(userId, clientMutationId, JSON.stringify(response), now),
    ]);
    return response;
  } catch (error) {
    const raced = await db.prepare(
      "SELECT response_json AS responseJson FROM gmail_attention_mutations WHERE user_id = ? AND client_mutation_id = ?",
    ).bind(userId, clientMutationId).first();
    if (raced?.responseJson) return JSON.parse(raced.responseJson);
    throw error;
  }
}

export async function removeGmailConnection(db, userId) {
  await db.batch([
    db.prepare("DELETE FROM gmail_oauth_states WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM gmail_connections WHERE user_id = ?").bind(userId),
  ]);
}
