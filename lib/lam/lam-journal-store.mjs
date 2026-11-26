import { provenanceStatement } from "../records/provenance.mjs";

const TEXT_LIMITS = Object.freeze({
  topic: 120,
  answer: 5000,
  keyMistake: 2000,
  hardestPart: 1000,
});

const DEPTHS = new Set(["lighter", "same", "deeper"]);

export function validateLamJournalInput(input) {
  const errors = {};
  const studyDate = requiredText(input?.studyDate, "studyDate", 10, errors);
  const topic = requiredText(input?.topic, "topic", TEXT_LIMITS.topic, errors);
  const answer = requiredText(input?.answer, "answer", TEXT_LIMITS.answer, errors);
  const dayNumber = optionalInteger(input?.dayNumber, "dayNumber", 1, 999, errors);
  const quizScore = optionalInteger(input?.quizScore, "quizScore", 0, 6, errors);
  const understanding = optionalInteger(input?.understanding, "understanding", 1, 5, errors);
  const studyMinutes = optionalInteger(input?.studyMinutes, "studyMinutes", 1, 600, errors);
  const keyMistake = optionalText(input?.keyMistake, "keyMistake", TEXT_LIMITS.keyMistake, errors);
  const hardestPart = optionalText(input?.hardestPart, "hardestPart", TEXT_LIMITS.hardestPart, errors);
  const reviewDate = optionalText(input?.reviewDate, "reviewDate", 10, errors);
  const nextDepth = optionalText(input?.nextDepth, "nextDepth", 16, errors);

  if (studyDate && !isIsoDate(studyDate)) errors.studyDate = "Enter a valid study date.";
  if (reviewDate && !isIsoDate(reviewDate)) errors.reviewDate = "Enter a valid review date.";
  if (nextDepth && !DEPTHS.has(nextDepth)) errors.nextDepth = "Select the next learning depth again.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      studyDate,
      dayNumber,
      topic,
      answer,
      quizScore,
      keyMistake,
      understanding,
      studyMinutes,
      hardestPart,
      reviewDate,
      nextDepth,
    },
  };
}

export function createLamJournalStore(db) {
  return {
    async create({ id, userId, createdAt, entry }) {
      const insert = db.prepare(`
        INSERT INTO lam_journal_entries (
          id, user_id, study_date, day_number, topic, answer, quiz_score,
          key_mistake, understanding, study_minutes, hardest_part,
          review_date, next_depth, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        id,
        userId,
        entry.studyDate,
        entry.dayNumber,
        entry.topic,
        entry.answer,
        entry.quizScore,
        entry.keyMistake,
        entry.understanding,
        entry.studyMinutes,
        entry.hardestPart,
        entry.reviewDate,
        entry.nextDepth,
        createdAt,
      );
      await db.batch([insert, provenanceStatement(db, { userId, recordType: "lam", recordId: id, createdAt })]);
      return { id, createdAt, ...entry, provenance: "user_authored" };
    },

    async listByUser(userId, limit = 100, { summary = false } = {}) {
      const boundedLimit = Math.min(Math.max(Number(limit) || 100, 1), 100);
      const result = await db.prepare(`
        SELECT
          id,
          study_date AS studyDate,
          day_number AS dayNumber,
          topic,
          ${summary ? 'review_date AS reviewDate,' : `answer,
          quiz_score AS quizScore,
          key_mistake AS keyMistake,
          understanding,
          study_minutes AS studyMinutes,
          hardest_part AS hardestPart,
          review_date AS reviewDate,
          next_depth AS nextDepth,`}
          created_at AS createdAt,
          COALESCE((SELECT classification FROM record_provenance r WHERE r.user_id=lam_journal_entries.user_id AND r.record_type='lam' AND r.record_id=lam_journal_entries.id),'unknown') AS provenance
        FROM lam_journal_entries
        WHERE user_id = ? AND NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=lam_journal_entries.user_id AND r.record_type='lam' AND r.record_id=lam_journal_entries.id AND r.classification='synthetic_confirmed')
        ORDER BY study_date DESC, created_at DESC
        LIMIT ?
      `).bind(userId, boundedLimit).all();

      return result.results ?? [];
    },
  };
}

function requiredText(value, field, max, errors) {
  const normalized = normalizeText(value);
  if (!normalized) {
    errors[field] = "This field is required.";
    return "";
  }
  if (normalized.length > max) errors[field] = `Enter no more than ${max.toLocaleString("en-US")} characters.`;
  return normalized;
}

function optionalText(value, field, max, errors) {
  const normalized = normalizeText(value);
  if (!normalized) return null;
  if (normalized.length > max) errors[field] = `Enter no more than ${max.toLocaleString("en-US")} characters.`;
  return normalized;
}

function optionalInteger(value, field, min, max, errors) {
  if (value === null || value === undefined || value === "") return null;
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    errors[field] = `Enter a whole number between ${min} and ${max}.`;
    return null;
  }
  return number;
}

function normalizeText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function isIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
