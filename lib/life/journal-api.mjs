import { createLifeDataStore, validateLifeInput } from "./life-data-store.mjs";

const fail = (status, code, error, extra = {}) => Response.json({ error, code, ...extra }, { status });

// Dependencies are supplied by the authenticated Worker route and by route tests.
export function createJournalApi({ getUser, getDb, retireStandaloneNotes=false, now = () => new Date().toISOString(), logError = (name) => console.error("Life journal request failed", name) }) {
  return async function handle(method, request, context = {}) {
    try {
      const user = await getUser();
      if (!user) return fail(401, "UNAUTHORIZED", "Sign in to continue.");
      if(method!=="GET"&&(request.headers.get("sec-fetch-site")==="cross-site"||request.headers.get("origin")&&request.headers.get("origin")!==new URL(request.url).origin))return fail(403,"origin_rejected","This request is not allowed.");
      const db = getDb();
      if (!db) return fail(503, "STORE_UNAVAILABLE", "The notes store is unavailable.");
      // Retain the endpoint to explicitly reject legacy destructive calls.
      if (method === "DELETE") return fail(405, "DELETION_DISABLED", "Permanent deletion is disabled. Archive the item instead.");
      const store = createLifeDataStore(db);
      if (method === "GET") {
        const cursor = new URL(request.url).searchParams.get("cursor");
        return Response.json(await store.listArchivedJournal({ userId: user.userId, cursor }));
      }
      let body;
      try { body = await request.json(); } catch { return fail(400, "INVALID_JSON", "Check the input format."); }
      if (!body || typeof body !== "object" || Array.isArray(body)) return fail(422, "INVALID_INPUT", "Check the highlighted fields.");
      const { id } = await context.params;
      if (Object.hasOwn(body, "archived")) {
        if (Object.keys(body).some(key => !["archived", "projectId"].includes(key)) || typeof body.archived !== "boolean" || (Object.hasOwn(body, "projectId") && (typeof body.projectId !== "string" || !body.projectId.trim() || body.projectId.length > 200))) return fail(422, "INVALID_INPUT", "Provide an archived boolean and optional project ID.");
        const item = body.archived
          ? await store.archiveJournal({ id, userId: user.userId, now: now(), projectId: body.projectId })
          : await store.restoreJournal({ id, userId: user.userId, projectId: body.projectId });
        if (!item) return fail(404, "NOT_FOUND", "The note was not found.");
        return Response.json({ item });
      }
      if(retireStandaloneNotes){
        const current=await db.prepare("SELECT project_id,goal_id FROM life_journal_entries WHERE user_id=? AND id=?").bind(user.userId,id).first();
        if(!current)return fail(404,"NOT_FOUND","The record was not found.");
        if(!current.project_id)return fail(410,"standalone_notes_retired","This preserved record is read-only. Link it to a project in Tasks.");
        if(!body.projectId)body.projectId=current.project_id;
        if(!Object.hasOwn(body,"goalId"))body.goalId=current.goal_id;
      }
      const parsed = validateLifeInput({ ...body, type: "journal" });
      if (!parsed.ok) return fail(422, "INVALID_INPUT", "Check the highlighted fields.", { fields: parsed.errors });
      if (!await store.updateJournal({ id, userId: user.userId, input: parsed.value })) return fail(404, "NOT_FOUND", "The note to update was not found.");
      return Response.json({ ok: true });
    } catch (error) {
      if (error instanceof Error && error.message === "STATE_CONFLICT") return fail(409, "STATE_CONFLICT", "Restore the archived note before editing it.");
      if (error instanceof Error && error.message === "INVALID_RELATION") return fail(422, "INVALID_RELATION", "The linked item was not found.");
      if (error instanceof Error && error.message === "INVALID_CURSOR") return fail(400, "INVALID_CURSOR", "Check the archive cursor.");
      logError(error instanceof Error ? error.name : "UnknownError");
      return fail(503, "STORE_UNAVAILABLE", "Could not process the note.");
    }
  };
}
