import { AI_MODEL, DAILY_RUN_LIMIT } from "./gemini-runtime.mjs";

const ROLES = new Set(["general_assistant", "researcher", "project_manager", "document_writer", "learning_coach", "quality_reviewer"]);
const DEFAULT_ROLE = "general_assistant";
const MAX_REQUEST = 12000;
const MAX_OUTPUT = 2000;
const MAX_REVIEW_NOTE = 1000;

export function validateAiRequestInput(input) {
  const errors = {};
  const requestText = requiredText(input?.requestText, "requestText", MAX_REQUEST, errors);
  const desiredOutput = optionalText(input?.desiredOutput, "desiredOutput", MAX_OUTPUT, errors);
  // No role picker in the UI: a single internal assistant handles every request unless a caller explicitly names a known role.
  const requestedRole = input?.requestedRole && ROLES.has(input.requestedRole) ? input.requestedRole : DEFAULT_ROLE;
  const goalId = optionalId(input?.goalId, "goalId", errors);
  const projectId = optionalId(input?.projectId, "projectId", errors);
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { requestText, desiredOutput, requestedRole, goalId, projectId } };
}

export function validateAiReviewInput(input) {
  const errors = {};
  const decision = input?.decision;
  if (decision !== "approve" && decision !== "revise") errors.decision = "Select the review decision again.";
  const note = optionalText(input?.note, "note", MAX_REVIEW_NOTE, errors);
  if (decision === "revise" && !note) errors.note = "Enter at least one character describing the changes.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { decision, note } };
}

export function buildInternalRunOutput(request, revisionNote = null) {
  const desired = request.desiredOutput ?? "요청 내용에 맞는 내부 초안";
  return [
    "내부 실행 준비 결과",
    "",
    `요청: ${request.requestText}`,
    `목표 산출물: ${desired}`,
    ...(revisionNote ? ["", `이전 검토의 수정 요청: ${revisionNote}`] : []),
    "",
    "실행 단계",
    "1. 요청 범위와 필요한 입력 자료를 확인합니다.",
    "2. 목표 산출물의 구조와 완료 기준을 정리합니다.",
    "3. 실제 AI 실행 또는 자료 조사가 연결되면 초안을 생성합니다.",
    "4. 근거, 누락, 외부 반영 여부를 검토합니다.",
    "5. 용주의 검토 완료 후에만 다음 단계로 이동합니다.",
    "",
    "현재 결과는 사이트 내부에서 만든 실행 계획입니다. AI 모델 호출, 외부 발송, 비용 발생은 없습니다.",
  ].join("\n");
}

export function createAiRequestStore(db) {
  return {
    async listByUser(userId, limit = 100) {
      const boundedLimit = Math.min(Math.max(Number(limit) || 100, 1), 100);
      const result = await db.prepare(`
        SELECT q.id, q.request_text AS requestText, q.desired_output AS desiredOutput,
          q.requested_role AS requestedRole, q.goal_id AS goalId, q.project_id AS projectId,
          q.status, q.created_at AS createdAt, q.updated_at AS updatedAt,
          r.id AS runId, r.status AS runStatus, r.execution_mode AS executionMode,
          r.output_text AS outputText, r.created_at AS runCreatedAt,
          v.decision AS reviewDecision, v.note AS reviewNote, v.created_at AS reviewCreatedAt
        FROM ai_requests q
        LEFT JOIN ai_runs r ON r.id = (
          SELECT r2.id FROM ai_runs r2
          WHERE r2.request_id = q.id AND r2.user_id = q.user_id
          ORDER BY r2.created_at DESC LIMIT 1
        )
        LEFT JOIN ai_reviews v ON v.id = (
          SELECT v2.id FROM ai_reviews v2
          WHERE v2.run_id = r.id AND v2.user_id = q.user_id
          ORDER BY v2.created_at DESC LIMIT 1
        )
        WHERE q.user_id = ?
        ORDER BY q.created_at DESC
        LIMIT ?
      `).bind(userId, boundedLimit).all();
      return result.results ?? [];
    },

    async create({ id, userId, input, now }) {
      if (input.goalId && !(await owns(db, "life_goals", input.goalId, userId))) throw new Error("INVALID_RELATION");
      if (input.projectId && !(await owns(db, "life_projects", input.projectId, userId))) throw new Error("INVALID_RELATION");
      if (input.goalId && input.projectId && !(await projectBelongsToGoal(db, input.projectId, input.goalId, userId))) throw new Error("INVALID_RELATION");
      const status = "waiting_for_runtime";
      await db.prepare(`
        INSERT INTO ai_requests (
          id, user_id, request_text, desired_output, requested_role,
          goal_id, project_id, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(id, userId, input.requestText, input.desiredOutput, input.requestedRole, input.goalId, input.projectId, status, now, now).run();
      return { id, ...input, status, createdAt: now, updatedAt: now };
    },

    async startInternalRun({ id, userId, requestId, now }) {
      const request = await db.prepare(`
        SELECT id, request_text AS requestText, desired_output AS desiredOutput,
          requested_role AS requestedRole, status
        FROM ai_requests WHERE id = ? AND user_id = ?
      `).bind(requestId, userId).first();
      if (!request) throw new Error("NOT_FOUND");
      if (request.status === "completed") throw new Error("ALREADY_COMPLETED");

      const latestRun = await db.prepare(`
        SELECT id, status FROM ai_runs
        WHERE request_id = ? AND user_id = ?
        ORDER BY created_at DESC LIMIT 1
      `).bind(requestId, userId).first();
      if (latestRun?.status === "review_required") throw new Error("REVIEW_PENDING");

      let revisionNote = null;
      if (latestRun) {
        const review = await db.prepare(`
          SELECT note FROM ai_reviews
          WHERE run_id = ? AND user_id = ? AND decision = 'revise'
          ORDER BY created_at DESC LIMIT 1
        `).bind(latestRun.id, userId).first();
        revisionNote = review?.note ?? null;
      }

      const outputText = buildInternalRunOutput(request, revisionNote);
      await db.batch([
        db.prepare(`
          INSERT INTO ai_runs (id, user_id, request_id, execution_mode, status, output_text, created_at, updated_at)
          VALUES (?, ?, ?, 'internal_plan', 'review_required', ?, ?, ?)
        `).bind(id, userId, requestId, outputText, now, now),
        db.prepare("UPDATE ai_requests SET status = 'review_required', updated_at = ? WHERE id = ? AND user_id = ?")
          .bind(now, requestId, userId),
      ]);
      return { id, requestId, executionMode: "internal_plan", status: "review_required", outputText, createdAt: now };
    },

    async startModelRun({ id, userId, requestId, now, generate }) {
      const request = await db.prepare(`SELECT id, request_text AS requestText,
        desired_output AS desiredOutput, requested_role AS requestedRole, status
        FROM ai_requests WHERE id = ? AND user_id = ?`).bind(requestId, userId).first();
      if (!request) throw new Error("NOT_FOUND");
      if (request.status === "completed") throw new Error("ALREADY_COMPLETED");
      if (request.status === "review_required") throw new Error("REVIEW_PENDING");
      const staleBefore = new Date(Date.parse(now) - 5 * 60 * 1000).toISOString();
      await db.batch([
        db.prepare("UPDATE ai_runs SET status = 'failed', output_text = '실행이 중단되었습니다. 이전 호출의 비용이 발생했을 수 있습니다.', updated_at = ? WHERE request_id = ? AND user_id = ? AND status = 'running' AND created_at < ?")
          .bind(now, requestId, userId, staleBefore),
        db.prepare("UPDATE ai_requests SET status = 'failed', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'running' AND NOT EXISTS (SELECT 1 FROM ai_runs WHERE request_id = ? AND user_id = ? AND status = 'running')")
          .bind(now, requestId, userId, requestId, userId),
      ]);
      const dayStart = now.slice(0, 10) + "T00:00:00.000Z";
      // D1 serializes this single conditional INSERT; concurrent calls cannot both claim a run.
      const claim = await db.batch([
        db.prepare(`INSERT INTO ai_runs (id, user_id, request_id, execution_mode, status, output_text, created_at, updated_at)
          SELECT ?, ?, q.id, ?, 'running', '', ?, ? FROM ai_requests q
          WHERE q.id = ? AND q.user_id = ? AND q.status IN ('waiting_for_runtime', 'revision_requested', 'failed')
          AND NOT EXISTS (SELECT 1 FROM ai_runs WHERE request_id = q.id AND user_id = q.user_id AND status IN ('running', 'review_required'))
          AND (SELECT count(*) FROM ai_runs WHERE user_id = ? AND execution_mode LIKE 'gemini:%' AND created_at >= ?) < ?`)
          .bind(id, userId, `gemini:${AI_MODEL}`, now, now, requestId, userId, userId, dayStart, DAILY_RUN_LIMIT),
        db.prepare("UPDATE ai_requests SET status = 'running', updated_at = ? WHERE id = ? AND user_id = ? AND EXISTS (SELECT 1 FROM ai_runs WHERE id = ? AND status = 'running')")
          .bind(now, requestId, userId, id),
      ]);
      if (!(claim[0]?.meta?.changes ?? claim[0]?.changes)) throw new Error("RUN_LIMIT_OR_PENDING");
      let result;
      try {
        const review = await db.prepare(`SELECT v.note FROM ai_reviews v JOIN ai_runs r ON r.id = v.run_id
          WHERE r.request_id = ? AND v.user_id = ? AND v.decision = 'revise'
          ORDER BY v.created_at DESC LIMIT 1`).bind(requestId, userId).first();
        result = await generate({ request, revisionNote: review?.note ?? null });
        if (!result?.outputText) throw new Error("INVALID_OUTPUT");
      } catch (error) {
        await db.batch([
          db.prepare("UPDATE ai_runs SET status = 'failed', output_text = 'AI 생성에 실패했습니다. 자동 재시도하지 않았습니다.', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'running'").bind(now, id, userId),
          db.prepare("UPDATE ai_requests SET status = 'failed', updated_at = ? WHERE id = ? AND user_id = ? AND EXISTS (SELECT 1 FROM ai_runs WHERE id = ? AND status = 'failed')").bind(now, requestId, userId, id),
        ]);
        throw error;
      }
      await db.batch([
        db.prepare("UPDATE ai_runs SET status = 'review_required', output_text = ?, updated_at = ? WHERE id = ? AND user_id = ? AND status = 'running'").bind(result.outputText, now, id, userId),
        db.prepare("UPDATE ai_requests SET status = 'review_required', updated_at = ? WHERE id = ? AND user_id = ? AND EXISTS (SELECT 1 FROM ai_runs WHERE id = ? AND status = 'review_required')").bind(now, requestId, userId, id),
      ]);
      return { id, requestId, executionMode: `gemini:${AI_MODEL}`, status: "review_required", outputText: result.outputText, createdAt: now };
    },

    async reviewRun({ id, userId, requestId, input, now }) {
      const run = await db.prepare(`
        SELECT r.id, r.status FROM ai_runs r
        INNER JOIN ai_requests q ON q.id = r.request_id AND q.user_id = r.user_id
        WHERE r.request_id = ? AND r.user_id = ?
        ORDER BY r.created_at DESC LIMIT 1
      `).bind(requestId, userId).first();
      if (!run) throw new Error("NOT_FOUND");
      if (run.status !== "review_required") throw new Error("NOT_REVIEWABLE");

      const runStatus = input.decision === "approve" ? "approved" : "revision_requested";
      const requestStatus = input.decision === "approve" ? "completed" : "revision_requested";
      await db.batch([
        db.prepare(`
          INSERT INTO ai_reviews (id, user_id, run_id, decision, note, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `).bind(id, userId, run.id, input.decision, input.note, now),
        db.prepare("UPDATE ai_runs SET status = ?, updated_at = ? WHERE id = ? AND user_id = ?")
          .bind(runStatus, now, run.id, userId),
        db.prepare("UPDATE ai_requests SET status = ?, updated_at = ? WHERE id = ? AND user_id = ?")
          .bind(requestStatus, now, requestId, userId),
      ]);
      return { id, runId: run.id, decision: input.decision, note: input.note, createdAt: now, runStatus, requestStatus };
    },

    async deleteRequest({ id, userId }) {
      const owns = await db.prepare("SELECT id FROM ai_requests WHERE id = ? AND user_id = ?").bind(id, userId).first();
      if (!owns) return false;
      await db.batch([
        db.prepare("DELETE FROM ai_reviews WHERE user_id = ? AND run_id IN (SELECT id FROM ai_runs WHERE request_id = ? AND user_id = ?)").bind(userId, id, userId),
        db.prepare("DELETE FROM ai_runs WHERE request_id = ? AND user_id = ?").bind(id, userId),
        db.prepare("DELETE FROM ai_requests WHERE id = ? AND user_id = ?").bind(id, userId),
      ]);
      return true;
    },
  };
}

async function owns(db, table, id, userId) {
  return Boolean(await db.prepare(`SELECT id FROM ${table} WHERE ${table === 'life_projects' ? 'deleted_at IS NULL AND ' : ''}id = ? AND user_id = ?`).bind(id, userId).first());
}

async function projectBelongsToGoal(db, projectId, goalId, userId) {
  return Boolean(await db.prepare("SELECT id FROM life_projects WHERE deleted_at IS NULL AND id = ? AND goal_id = ? AND user_id = ?").bind(projectId, goalId, userId).first());
}

function requiredText(value, field, max, errors) {
  const normalized = typeof value === "string" ? value.trim() : "";
  if (!normalized) errors[field] = "This field is required.";
  else if (normalized.length > max) errors[field] = `Enter no more than ${max.toLocaleString("en-US")} characters.`;
  return normalized;
}

function optionalText(value, field, max, errors) {
  const normalized = typeof value === "string" ? value.trim() : "";
  if (normalized.length > max) errors[field] = `Enter no more than ${max.toLocaleString("en-US")} characters.`;
  return normalized || null;
}

function optionalId(value, field, errors) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.length > 100) errors[field] = "Select the linked item again.";
  return typeof value === "string" && value ? value : null;
}
