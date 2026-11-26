import { visibleSummarySql } from "../library/library-store.mjs";

const MAX_QUERY = 200;
const MIN_QUERY = 1;

const TYPE_LABELS = Object.freeze({
  goal: "Goal",
  project: "Project",
  journal: "Note",
  lam: "LAM Research journal",
  ai_request: "AI request",
  library: "Library",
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

      const [goals, projects, journal, lam, requests, library] = await Promise.all([
        db
          .prepare(
            "SELECT id, title, description, updated_at AS occurredAt, COALESCE((SELECT classification FROM record_provenance r WHERE r.user_id=life_goals.user_id AND r.record_type='goal' AND r.record_id=life_goals.id),'unknown') AS provenance FROM life_goals WHERE user_id = ? AND NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=life_goals.user_id AND r.record_type='goal' AND r.record_id=life_goals.id AND r.classification='synthetic_confirmed') AND (title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\') ORDER BY updated_at DESC LIMIT ?",
          )
          .bind(userId, pattern, pattern, boundedLimit)
          .all(),
        db
          .prepare(
            "SELECT id, title, description, updated_at AS occurredAt, COALESCE((SELECT classification FROM record_provenance r WHERE r.user_id=life_projects.user_id AND r.record_type='project' AND r.record_id=life_projects.id),'unknown') AS provenance FROM life_projects WHERE deleted_at IS NULL AND user_id = ? AND archived_at IS NULL AND NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=life_projects.user_id AND r.record_type='project' AND r.record_id=life_projects.id AND r.classification='synthetic_confirmed') AND (title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\') ORDER BY updated_at DESC LIMIT ?",
          )
          .bind(userId, pattern, pattern, boundedLimit)
          .all(),
        db
          .prepare(
            "SELECT id, title, body, archived_at AS archivedAt, occurred_at AS occurredAt, COALESCE((SELECT classification FROM record_provenance r WHERE r.user_id=life_journal_entries.user_id AND r.record_type='journal' AND r.record_id=life_journal_entries.id),'unknown') AS provenance FROM life_journal_entries WHERE user_id = ? AND NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=life_journal_entries.user_id AND r.record_type='journal' AND r.record_id=life_journal_entries.id AND r.classification='synthetic_confirmed') AND (title LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\') ORDER BY archived_at IS NOT NULL, occurred_at DESC LIMIT ?",
          )
          .bind(userId, pattern, pattern, boundedLimit)
          .all(),
        db
          .prepare(
            "SELECT id, topic, answer, study_date AS occurredAt, COALESCE((SELECT classification FROM record_provenance r WHERE r.user_id=lam_journal_entries.user_id AND r.record_type='lam' AND r.record_id=lam_journal_entries.id),'unknown') AS provenance FROM lam_journal_entries WHERE user_id = ? AND NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=lam_journal_entries.user_id AND r.record_type='lam' AND r.record_id=lam_journal_entries.id AND r.classification='synthetic_confirmed') AND (topic LIKE ? ESCAPE '\\' OR answer LIKE ? ESCAPE '\\') ORDER BY study_date DESC LIMIT ?",
          )
          .bind(userId, pattern, pattern, boundedLimit)
          .all(),
        db
          .prepare(
            "SELECT id, request_text AS requestText, desired_output AS desiredOutput, created_at AS occurredAt FROM ai_requests WHERE user_id = ? AND (request_text LIKE ? ESCAPE '\\' OR desired_output LIKE ? ESCAPE '\\') ORDER BY created_at DESC LIMIT ?",
          )
          .bind(userId, pattern, pattern, boundedLimit)
          .all(),
        // Archived items stay findable: archiving hides an item from the default list, it does not lose it.
        db
          .prepare(
            `SELECT id, title, substr(coalesce(${visibleSummarySql()}, body, ''), 1, 240) AS snippet, received_on AS occurredAt, COALESCE((SELECT classification FROM record_provenance r WHERE r.user_id=library_items.user_id AND r.record_type='library' AND r.record_id=library_items.id),'unknown') AS provenance FROM library_items WHERE user_id = ? AND NOT EXISTS (SELECT 1 FROM record_provenance r WHERE r.user_id=library_items.user_id AND r.record_type='library' AND r.record_id=library_items.id AND r.classification='synthetic_confirmed') AND (title LIKE ? ESCAPE '\\' OR topic LIKE ? ESCAPE '\\' OR ${visibleSummarySql()} LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\') ORDER BY received_on DESC LIMIT ?`,
          )
          .bind(userId, pattern, pattern, pattern, pattern, boundedLimit)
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
          provenance: row.provenance ?? "unknown",
          href: "/life#goals",
        })),
        ...(projects.results ?? []).map((row) => ({
          id: `project-${row.id}`,
          type: "project",
          typeLabel: TYPE_LABELS.project,
          title: row.title,
          snippet: row.description ?? "",
          occurredAt: row.occurredAt,
          provenance: row.provenance ?? "unknown",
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
          archived: row.archivedAt !== null,
          provenance: row.provenance ?? "unknown",
        })),
        ...(lam.results ?? []).map((row) => ({
          id: `lam-${row.id}`,
          type: "lam",
          typeLabel: TYPE_LABELS.lam,
          title: row.topic,
          snippet: row.answer,
          occurredAt: row.occurredAt,
          provenance: row.provenance ?? "unknown",
          href: "/lam-journal",
        })),
        ...(requests.results ?? []).map((row) => ({
          id: `request-${row.id}`,
          type: "ai_request",
          typeLabel: TYPE_LABELS.ai_request,
          title: row.requestText.length > 120 ? `${row.requestText.slice(0, 120)}…` : row.requestText,
          snippet: row.desiredOutput ?? "",
          occurredAt: row.occurredAt,
          provenance: "unknown",
          href: "/workroom",
        })),
        ...(library.results ?? []).map((row) => ({
          id: `library-${row.id}`,
          type: "library",
          typeLabel: TYPE_LABELS.library,
          title: row.title,
          snippet: row.snippet ?? "",
          occurredAt: row.occurredAt,
          provenance: row.provenance ?? "unknown",
          href: `/library/${encodeURIComponent(row.id)}`,
        })),
      ];

      results.sort((a, b) => Number(Boolean(a.archived)) - Number(Boolean(b.archived)) || String(b.occurredAt).localeCompare(String(a.occurredAt)));
      return { query: parsed.value, results: results.slice(0, boundedLimit) };
    },
  };
}
