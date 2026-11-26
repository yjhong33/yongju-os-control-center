import { id, hash, fields, StoreError, storageError } from "../notion/persistence-core.mjs";
import { first, rows, statement, batch, changedGuard, conditionGuard } from "../notion/d1-core.mjs";
import { readNotionHttpBody } from "../notion/http-api.mjs";

const respond = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const dateOnly = (value) => {
  if (value === null) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(`${value}T00:00:00Z`)) || new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value) throw new StoreError("invalid_contract");
  return value;
};
const text = (value, max, allowEmpty = false) => {
  if (typeof value !== "string" || value.length > max || (!allowEmpty && !value.trim())) throw new StoreError("invalid_contract");
  return value;
};
const stamp = (now, previous) => new Date(Math.max(now(), Date.parse(previous ?? "") + 1 || 0)).toISOString();
const statuses = new Set(["todo", "doing", "waiting", "blocked", "done"]);
export const publicStep = (s) => ({
  id: s.id, projectId: s.project_id, title: s.title, note: s.note, status: s.status,
  isNext: s.is_next === 1, position: s.position, dueOn: s.due_on, revisitOn: s.revisit_on,
  waitReason: s.wait_reason, verification: s.verification, evidence: s.evidence_kind ? { kind: s.evidence_kind, ref: s.evidence_ref, note: s.evidence_note } : null,
  doneAt: s.done_at, archivedAt: s.archived_at, version: s.updated_at,
});

async function evidenceOwned(db, owner, evidence) {
  if (!evidence) return;
  fields(evidence, ["kind", "ref", "note"]);
  if (!new Set(["note", "url", "text", "library"]).has(evidence.kind)) throw new StoreError("invalid_contract");
  if (evidence.kind === "note") {
    id(evidence.ref);
    if (!await first(db, "SELECT id FROM life_journal_entries WHERE user_id=? AND id=?", [owner, evidence.ref])) throw new StoreError("invalid_relation");
  } else if (evidence.kind === "library") {
    id(evidence.ref);
    if (!await first(db, "SELECT id FROM library_items WHERE user_id=? AND id=?", [owner, evidence.ref])) throw new StoreError("invalid_relation");
  } else if (evidence.kind === "url") {
    let url; try { url = new URL(text(evidence.ref, 2048)); } catch { throw new StoreError("invalid_contract"); }
    if (!new Set(["http:", "https:"]).has(url.protocol)) throw new StoreError("invalid_contract");
  } else if (evidence.ref !== undefined) throw new StoreError("invalid_contract");
  if (evidence.note !== undefined) text(evidence.note, 1000, true);
}

async function makeNext(db, owner, projectId, step, now) {
  const at = stamp(now, step.updated_at);
  const statements = [
    statement(db, "UPDATE project_steps SET is_next=0,updated_at=? WHERE user_id=? AND project_id=? AND is_next=1 AND archived_at IS NULL AND id<>?", [at, owner, projectId, step.id]),
    statement(db, "UPDATE project_steps SET is_next=1,updated_at=? WHERE user_id=? AND project_id=? AND id=? AND updated_at=? AND archived_at IS NULL AND status<>'done'", [at, owner, projectId, step.id, step.updated_at]),
    changedGuard(db),
    statement(db, "UPDATE life_projects SET next_action=?,updated_at=? WHERE user_id=? AND id=? AND archived_at IS NULL", [step.title, at, owner, projectId]),
    changedGuard(db),
  ];
  await batch(db, [conditionGuard(db,"EXISTS(SELECT 1 FROM life_projects WHERE user_id=? AND id=? AND deleted_at IS NULL)",[owner,projectId]), ...statements]);
  return await first(db, "SELECT * FROM project_steps WHERE user_id=? AND project_id=? AND id=?", [owner, projectId, step.id]);
}

export async function handleProjectSteps({ request, db, ownerId, project, path, now = Date.now }) {
  try {
    const owner = id(ownerId), projectId = id(project.id);
    if (path.length === 2 && path[1] === "steps" && request.method === "GET") {
      const items = await rows(db, "SELECT * FROM project_steps WHERE user_id=? AND project_id=? ORDER BY archived_at IS NOT NULL,position,id", [owner, projectId]);
      return respond({ ok: true, items: items.map(publicStep), nextStep: items.find(s => s.is_next === 1 && !s.archived_at) ? publicStep(items.find(s => s.is_next === 1 && !s.archived_at)) : null });
    }
    if (path.length === 2 && path[1] === "steps" && request.method === "POST") {
      if (project.archived_at) throw new StoreError("project_archived");
      const body = await readNotionHttpBody(request); fields(body, ["clientId", "title", "note", "dueOn", "makeNext", "verification", "sourceNoteId"]);
      id(body.clientId);
      let sourceNote = null;
      if (body.sourceNoteId !== undefined) {
        id(body.sourceNoteId); body.clientId = "note-task-" + hash({owner,noteId:body.sourceNoteId});
        sourceNote = await first(db, "SELECT * FROM life_journal_entries WHERE user_id=? AND id=? AND archived_at IS NULL", [owner, body.sourceNoteId]);
        if (!sourceNote) throw new StoreError("not_found");
        if (sourceNote.project_id && sourceNote.project_id !== projectId || sourceNote.goal_id && sourceNote.goal_id !== project.goal_id) throw new StoreError("invalid_relation");
      }
      const existing = await first(db, "SELECT * FROM project_steps WHERE user_id=? AND client_id=?", [owner, body.clientId]);
      if (existing) { if (existing.project_id !== projectId || (body.sourceNoteId !== undefined && (existing.evidence_kind !== "note" || existing.evidence_ref !== body.sourceNoteId))) throw new StoreError("idempotency_conflict"); return respond({ ok: true, item: publicStep(existing), replayed: true }); }
      const title = text(body.title, 160), note = body.note === undefined ? null : text(body.note, 1500, true), due = body.dueOn === undefined ? null : dateOnly(body.dueOn);
      if (body.makeNext !== undefined && typeof body.makeNext !== "boolean") throw new StoreError("invalid_contract");
      if (body.verification !== undefined && !["unverified", "verified"].includes(body.verification)) throw new StoreError("invalid_contract");
      const stepId = crypto.randomUUID(), at = new Date(now()).toISOString(), max = await first(db, "SELECT COALESCE(MAX(position),-1) AS position FROM project_steps WHERE user_id=? AND project_id=? AND archived_at IS NULL", [owner, projectId]);
      const statements = [conditionGuard(db, "EXISTS(SELECT 1 FROM life_projects WHERE deleted_at IS NULL AND user_id=? AND id=? AND archived_at IS NULL AND (? IS NULL OR goal_id=?))", [owner, projectId, sourceNote?.goal_id ?? null, sourceNote?.goal_id ?? null])];
      if (sourceNote) statements.push(conditionGuard(db, "EXISTS(SELECT 1 FROM life_journal_entries WHERE user_id=? AND id=? AND archived_at IS NULL AND (project_id IS NULL OR project_id=?) AND goal_id IS ?)", [owner, sourceNote.id, projectId, sourceNote.goal_id ?? null]), statement(db, "UPDATE life_journal_entries SET project_id=? WHERE user_id=? AND id=?", [projectId, owner, sourceNote.id]));
      if (body.makeNext) statements.push(statement(db, "UPDATE project_steps SET is_next=0,updated_at=? WHERE user_id=? AND project_id=? AND is_next=1 AND archived_at IS NULL", [at, owner, projectId]));
      statements.push(statement(db, "INSERT INTO project_steps(id,user_id,project_id,client_id,title,note,status,is_next,position,due_on,verification,created_at,updated_at) VALUES(?,?,?,?,?,?,'todo',?,?,?,?,?,?)", [stepId, owner, projectId, body.clientId, title, note, body.makeNext ? 1 : 0, Number(max?.position ?? -1) + 1, due, body.verification ?? null, at, at]));
      statements.push(changedGuard(db));
      if (sourceNote) statements.push(statement(db, "UPDATE project_steps SET evidence_kind='note',evidence_ref=? WHERE user_id=? AND id=?", [sourceNote.id, owner, stepId]), changedGuard(db));
      if (body.makeNext) statements.push(statement(db, "UPDATE life_projects SET next_action=?,updated_at=? WHERE user_id=? AND id=? AND archived_at IS NULL", [title, at, owner, projectId]), changedGuard(db));
      try { await batch(db, [conditionGuard(db,"EXISTS(SELECT 1 FROM life_projects WHERE user_id=? AND id=? AND deleted_at IS NULL)",[owner,projectId]), ...statements]); }
      catch (error) {
        if (error?.message !== "duplicate_id") throw error;
        const raced = await first(db, "SELECT * FROM project_steps WHERE user_id=? AND client_id=?", [owner, body.clientId]);
        if (!raced || raced.project_id !== projectId || raced.title !== title || (raced.note ?? null) !== note || (raced.due_on ?? null) !== due || sourceNote && (raced.evidence_kind !== "note" || raced.evidence_ref !== sourceNote.id)) throw new StoreError("idempotency_conflict");
        return respond({ ok: true, item: publicStep(raced), replayed: true });
      }
      return respond({ ok: true, item: publicStep(await first(db, "SELECT * FROM project_steps WHERE user_id=? AND id=?", [owner, stepId])) }, 201);
    }
    if (path.length === 3 && path[1] === "steps" && path[2] === "reorder" && request.method === "POST") {
      if (project.archived_at) throw new StoreError("project_archived");
      const body = await readNotionHttpBody(request); fields(body, ["order", "expectedVersions"]);
      if (!Array.isArray(body.order) || body.order.length > 200 || new Set(body.order).size !== body.order.length || !body.expectedVersions || typeof body.expectedVersions !== "object" || Array.isArray(body.expectedVersions)) throw new StoreError("invalid_contract");
      body.order.forEach(id);
      const current = await rows(db, "SELECT id,updated_at FROM project_steps WHERE user_id=? AND project_id=? AND archived_at IS NULL ORDER BY position,id", [owner, projectId]);
      if (current.length !== body.order.length || current.some(item => !body.order.includes(item.id))) throw new StoreError("invalid_contract");
      if (Object.keys(body.expectedVersions).length !== current.length || current.some(item => body.expectedVersions[item.id] !== item.updated_at)) throw new StoreError("version_conflict");
      const versions = new Map(current.map(item => [item.id, item.updated_at]));
      await batch(db, [conditionGuard(db,"EXISTS(SELECT 1 FROM life_projects WHERE user_id=? AND id=? AND deleted_at IS NULL)",[owner,projectId]), ...body.order.flatMap((stepId, position) => [statement(db, "UPDATE project_steps SET position=?,updated_at=? WHERE user_id=? AND project_id=? AND id=? AND updated_at=? AND archived_at IS NULL", [position, stamp(now, versions.get(stepId)), owner, projectId, stepId, versions.get(stepId)]), changedGuard(db)])]);
      return respond({ ok: true });
    }
    if (path.length < 3 || path[1] !== "steps") return respond({ ok: false, code: "not_found" }, 404);
    const stepId = id(path[2]), step = await first(db, "SELECT * FROM project_steps WHERE user_id=? AND project_id=? AND id=?", [owner, projectId, stepId]);
    if (!step) throw new StoreError("not_found");
    if (path.length === 4 && path[3] === "make-next" && request.method === "POST") {
      if (project.archived_at) throw new StoreError("project_archived");
      if (step.status === "done" || step.archived_at) throw new StoreError("invalid_state");
      return respond({ ok: true, item: publicStep(await makeNext(db, owner, projectId, step, now)) });
    }
    if (path.length !== 3 || request.method !== "PATCH") return respond({ ok: false, code: "not_found" }, 404);
    if (project.archived_at) throw new StoreError("project_archived");
    const body = await readNotionHttpBody(request); fields(body, ["expectedUpdatedAt", "title", "note", "status", "dueOn", "waitReason", "revisitOn", "verification", "evidence", "archived"]);
    if (body.expectedUpdatedAt !== step.updated_at) throw new StoreError("version_conflict");
    if (body.archived !== undefined && typeof body.archived !== "boolean") throw new StoreError("invalid_contract");
    const status = body.status ?? step.status; if (!statuses.has(status)) throw new StoreError("invalid_contract");
    const waitReason = body.waitReason === undefined ? step.wait_reason : body.waitReason === null ? null : text(body.waitReason, 300);
    const revisitOn = body.revisitOn === undefined ? step.revisit_on : body.revisitOn === null ? null : dateOnly(body.revisitOn);
    if (["waiting", "blocked"].includes(status) && (!waitReason || !revisitOn)) throw new StoreError("invalid_contract");
    const evidence = body.evidence === undefined ? null : body.evidence;
    if (body.evidence !== undefined) await evidenceOwned(db, owner, evidence);
    const values = {
      title: body.title === undefined ? step.title : text(body.title, 160),
      note: body.note === undefined ? step.note : body.note === null ? null : text(body.note, 1500, true),
      status, isNext: status === "done" || body.archived ? 0 : step.is_next,
      dueOn: body.dueOn === undefined ? step.due_on : dateOnly(body.dueOn),
      waitReason: ["waiting", "blocked"].includes(status) ? waitReason : null,
      revisitOn: ["waiting", "blocked"].includes(status) ? revisitOn : null,
      verification: body.verification === undefined ? step.verification : body.verification,
      evidenceKind: evidence === null ? (body.evidence === undefined ? step.evidence_kind : null) : evidence.kind,
      evidenceRef: evidence === null ? (body.evidence === undefined ? step.evidence_ref : null) : evidence.ref ?? null,
      evidenceNote: evidence === null ? (body.evidence === undefined ? step.evidence_note : null) : evidence.note ?? null,
      doneAt: status === "done" ? step.done_at ?? new Date(now()).toISOString() : null,
      archivedAt: body.archived ? new Date(now()).toISOString() : body.archived === false ? null : step.archived_at,
      updatedAt: stamp(now, step.updated_at),
    };
    if (values.verification !== null && !["unverified", "verified"].includes(values.verification)) throw new StoreError("invalid_contract");
    const statements = [statement(db, "UPDATE project_steps SET title=?,note=?,status=?,is_next=?,due_on=?,wait_reason=?,revisit_on=?,verification=?,evidence_kind=?,evidence_ref=?,evidence_note=?,done_at=?,archived_at=?,updated_at=? WHERE user_id=? AND project_id=? AND id=? AND updated_at=?", [values.title, values.note, values.status, values.isNext, values.dueOn, values.waitReason, values.revisitOn, values.verification, values.evidenceKind, values.evidenceRef, values.evidenceNote, values.doneAt, values.archivedAt, values.updatedAt, owner, projectId, stepId, step.updated_at]), changedGuard(db)];
    if (step.is_next === 1 && (values.isNext === 0 || values.title !== step.title)) statements.push(statement(db, "UPDATE life_projects SET next_action=?,updated_at=? WHERE user_id=? AND id=?", [values.isNext === 0 ? null : values.title, values.updatedAt, owner, projectId]), changedGuard(db));
    // Reopening restores a next action only when no other live task was explicitly selected.
    // These conditional writes run in the same atomic batch as the CAS-protected status update.
    if (step.status === "done" && status === "todo" && !values.archivedAt) {
      statements.push(statement(db, "UPDATE project_steps SET is_next=1 WHERE user_id=? AND project_id=? AND id=? AND NOT EXISTS (SELECT 1 FROM project_steps WHERE user_id=? AND project_id=? AND is_next=1 AND archived_at IS NULL AND status<>'done')", [owner, projectId, stepId, owner, projectId]));
      statements.push(statement(db, "UPDATE life_projects SET next_action=?,updated_at=? WHERE user_id=? AND id=? AND EXISTS (SELECT 1 FROM project_steps WHERE user_id=? AND project_id=? AND id=? AND is_next=1 AND archived_at IS NULL)", [values.title, values.updatedAt, owner, projectId, owner, projectId, stepId]));
    }
    await batch(db, [conditionGuard(db,"EXISTS(SELECT 1 FROM life_projects WHERE user_id=? AND id=? AND deleted_at IS NULL)",[owner,projectId]), ...statements]);
    return respond({ ok: true, item: publicStep(await first(db, "SELECT * FROM project_steps WHERE user_id=? AND id=?", [owner, stepId])) });
  } catch (error) {
    const code = (error instanceof StoreError ? error : storageError(error)).message;
    return respond({ ok: false, code }, code === "not_found" ? 404 : ["version_conflict", "project_archived", "idempotency_conflict"].includes(code) ? 409 : code === "storage_unavailable" ? 503 : code === "invalid_relation" ? 422 : 400);
  }
}
