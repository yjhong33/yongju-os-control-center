// D1 storage for Google-signed-in accounts and their sessions.
// Session tokens live only in the browser cookie; the database keeps their SHA-256.

import { SESSION_MAX_AGE_SECONDS } from "./cookies.mjs";
import { randomToken } from "./google-oauth.mjs";

/** @param {string} token */
export async function hashToken(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** @param {D1Database} db */
export function createAuthStore(db) {
  return {
    /** @param {{ provider: string, subject: string, email: string, name: string | null, now: string }} input */
    async upsertUser({ provider, subject, email, name, now }) {
      const existing = await db
        .prepare("SELECT id FROM auth_users WHERE provider = ? AND provider_subject = ?")
        .bind(provider, subject)
        .first();
      if (existing?.id) {
        await db
          .prepare("UPDATE auth_users SET email = ?, name = ?, last_login_at = ? WHERE id = ?")
          .bind(email, name, now, existing.id)
          .run();
        return { id: String(existing.id), email, name, created: false };
      }
      const id = `usr_${crypto.randomUUID()}`;
      await db
        .prepare("INSERT INTO auth_users (id, provider, provider_subject, email, name, created_at, last_login_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(id, provider, subject, email, name, now, now)
        .run();
      return { id, email, name, created: true };
    },

    /** @param {{ userId: string, now: Date }} input */
    async createSession({ userId, now }) {
      const token = randomToken(32);
      const tokenHash = await hashToken(token);
      const expiresAt = new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000).toISOString();
      await db
        .prepare("INSERT INTO auth_sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
        .bind(tokenHash, userId, now.toISOString(), expiresAt)
        .run();
      return { token, expiresAt };
    },

    /** @param {string} token @param {string} nowIso */
    async getSessionUser(token, nowIso) {
      if (!token || token.length > 128) return null;
      const tokenHash = await hashToken(token);
      const row = await db
        .prepare("SELECT u.id AS id, u.email AS email, u.name AS name FROM auth_sessions s JOIN auth_users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?")
        .bind(tokenHash, nowIso)
        .first();
      if (!row) return null;
      return { userId: String(row.id), email: String(row.email), name: row.name ? String(row.name) : null };
    },

    /** @param {string} token */
    async deleteSession(token) {
      if (!token) return;
      await db.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").bind(await hashToken(token)).run();
    },

    /** @param {string} nowIso */
    async deleteExpiredSessions(nowIso) {
      await db.prepare("DELETE FROM auth_sessions WHERE expires_at <= ?").bind(nowIso).run();
    },
  };
}
