import { createLifeDataStore, validateLifeInput } from "./life-data-store.mjs";

const fail = (status, code, error, extra = {}) => Response.json({ error, code, ...extra }, { status });

// Dependencies are supplied by the authenticated Worker route and by route tests.
export function createJournalApi({ getUser, getDb, now = () => new Date().toISOString(), logError = (name) => console.error("Life journal request failed", name) }) {
  return async function handle(method, request, context = {}) {
    try {
      const user = await getUser();
      if (!user) return fail(401, "UNAUTHORIZED", "Sign in to continue.");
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
        if (Object.keys(body).length !== 1 || typeof body.archived !== "boolean") return fail(422, "INVALID_INPUT", "Provide only the archived boolean.");
        const item = body.archived
          ? await store.archiveJournal({ id, userId: user.userId, now: now() })
          : await store.restoreJournal({ id, userId: user.userId });
        if (!item) return fail(404, "NOT_FOUND", "The note was not found.");
        return Response.json({ item });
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
