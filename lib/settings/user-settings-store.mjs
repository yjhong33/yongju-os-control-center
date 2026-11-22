import { isValidTimeZone } from "../time/zoned-date.mjs";

/** @param {unknown} input */
export function validateSettingsInput(input) {
  const errors = {};
  const body = input && typeof input === "object" ? /** @type {Record<string, unknown>} */ (input) : {};
  const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
  const timeZone = typeof body.timeZone === "string" ? body.timeZone.trim() : "";
  if (!displayName) errors.displayName = "이름을 입력해 주세요.";
  else if (displayName.length > 40) errors.displayName = "이름은 40자 이내로 입력해 주세요.";
  if (!isValidTimeZone(timeZone)) errors.timeZone = "시간대를 목록에서 골라 주세요.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { displayName, timeZone, completeOnboarding: body.completeOnboarding === true } };
}

/** @param {D1Database} db */
export function createUserSettingsStore(db) {
  return {
    /** @param {string} userId */
    async get(userId) {
      const row = await db
        .prepare("SELECT user_id, display_name, time_zone, onboarded_at, created_at, updated_at FROM user_settings WHERE user_id = ?")
        .bind(userId)
        .first();
      if (!row) return null;
      return {
        userId: String(row.user_id),
        displayName: row.display_name ? String(row.display_name) : null,
        timeZone: String(row.time_zone),
        onboardedAt: row.onboarded_at ? String(row.onboarded_at) : null,
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
      };
    },

    /** @param {{ userId: string, displayName: string, timeZone: string, completeOnboarding: boolean, now: string }} input */
    async save({ userId, displayName, timeZone, completeOnboarding, now }) {
      await db
        .prepare(
          `INSERT INTO user_settings (user_id, display_name, time_zone, onboarded_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id) DO UPDATE SET
             display_name = excluded.display_name,
             time_zone = excluded.time_zone,
             onboarded_at = COALESCE(user_settings.onboarded_at, excluded.onboarded_at),
             updated_at = excluded.updated_at`,
        )
        .bind(userId, displayName, timeZone, completeOnboarding ? now : null, now, now)
        .run();
      return this.get(userId);
    },
  };
}
