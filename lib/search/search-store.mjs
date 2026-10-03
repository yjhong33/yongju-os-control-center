const MAX_QUERY = 200;
const MIN_QUERY = 1;

const TYPE_LABELS = Object.freeze({
  goal: "목표",
  project: "프로젝트",
  journal: "발자취",
  lam: "Lam 학습일지",
  ai_request: "AI 요청",
});

export function validateSearchQuery(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (value.length < MIN_QUERY) return { ok: false, value: "" };
  if (value.length > MAX_QUERY) return { ok: false, value: value.slice(0, MAX_QUERY) };
  return { ok: true, value };
}

function likePattern(term) {
  return `%${term.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_")}%`;
}

export function createSearchStore(db) {
  return {
    async search(userId, rawQuery, limit = 30) {
      const parsed = validateSearchQuery(rawQuery);
      if (!parsed.ok) return { query: "", results: [] };
      const pattern = likePattern(parsed.value);
      const boundedLimit = Math.min(Math.max(Number(limit) || 30, 1), 50);

      const [goals, projects, journal, lam, requests] = await Promise.all([
        db
          .prepare(
            "SELECT id, title, description, updated_at AS occurredAt FROM life_goals WHERE user_id = ? AND (title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\') ORDER BY updated_at DESC LIMIT ?",
          )
          .bind(userId, pattern, pattern, boundedLimit)
          .all(),
        db
          .prepare(
            "SELECT id, title, description, updated_at AS occurredAt FROM life_projects WHERE user_id = ? AND (title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\') ORDER BY updated_at DESC LIMIT ?",
          )
          .bind(userId, pattern, pattern, boundedLimit)
          .all(),
        db
          .prepare(
            "SELECT id, title, body, occurred_at AS occurredAt FROM life_journal_entries WHERE user_id = ? AND (title LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\') ORDER BY occurred_at DESC LIMIT ?",
          )
          .bind(userId, pattern, pattern, boundedLimit)
          .all(),
        db
          .prepare(
            "SELECT id, topic, answer, study_date AS occurredAt FROM lam_journal_entries WHERE user_id = ? AND (topic LIKE ? ESCAPE '\\' OR answer LIKE ? ESCAPE '\\') ORDER BY study_date DESC LIMIT ?",
          )
          .bind(userId, pattern, pattern, boundedLimit)
          .all(),
        db
          .prepare(
            "SELECT id, request_text AS requestText, desired_output AS desiredOutput, created_at AS occurredAt FROM ai_requests WHERE user_id = ? AND (request_text LIKE ? ESCAPE '\\' OR desired_output LIKE ? ESCAPE '\\') ORDER BY created_at DESC LIMIT ?",
          )
          .bind(userId, pattern, pattern, boundedLimit)
          .all(),
      ]);

      const results = [
        ...(goals.results ?? []).map((row) => ({
          id: `goal-${row.id}`,
          type: "goal",
          typeLabel: TYPE_LABELS.goal,
          title: row.title,
          snippet: row.description ?? "",
          occurredAt: row.occurredAt,
          href: "/life#goals",
        })),
        ...(projects.results ?? []).map((row) => ({
          id: `project-${row.id}`,
          type: "project",
          typeLabel: TYPE_LABELS.project,
          title: row.title,
          snippet: row.description ?? "",
          occurredAt: row.occurredAt,
          href: "/life#projects",
        })),
        ...(journal.results ?? []).map((row) => ({
          id: `journal-${row.id}`,
          type: "journal",
          typeLabel: TYPE_LABELS.journal,
          title: row.title,
          snippet: row.body,
          occurredAt: row.occurredAt,
          href: "/life#footsteps",
        })),
        ...(lam.results ?? []).map((row) => ({
          id: `lam-${row.id}`,
          type: "lam",
          typeLabel: TYPE_LABELS.lam,
          title: row.topic,
          snippet: row.answer,
          occurredAt: row.occurredAt,
          href: "/lam-journal",
        })),
        ...(requests.results ?? []).map((row) => ({
          id: `request-${row.id}`,
          type: "ai_request",
          typeLabel: TYPE_LABELS.ai_request,
          title: row.requestText.length > 120 ? `${row.requestText.slice(0, 120)}…` : row.requestText,
          snippet: row.desiredOutput ?? "",
          occurredAt: row.occurredAt,
          href: "/workroom",
        })),
      ];

      results.sort((a, b) => String(b.occurredAt).localeCompare(String(a.occurredAt)));
      return { query: parsed.value, results: results.slice(0, boundedLimit) };
    },
  };
}
