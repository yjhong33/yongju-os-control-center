import { createLifeDataStore, validateLifeInput } from "./life-data-store.mjs";

const fail = (status, code, error, extra = {}) => Response.json({ error, code, ...extra }, { status });

// Dependencies are supplied by the authenticated Worker route and by route tests.
export function createJournalApi({ getUser, getDb, now = () => new Date().toISOString(), logError = (name) => console.error("Life journal request failed", name) }) {
  return async function handle(method, request, context = {}) {
    try {
      const user = await getUser();
      if (!user) return fail(401, "UNAUTHORIZED", "인증이 필요합니다.");
      const db = getDb();
      if (!db) return fail(503, "STORE_UNAVAILABLE", "기록 저장소를 사용할 수 없습니다.");
      // Retain the endpoint to explicitly reject legacy destructive calls.
      if (method === "DELETE") return fail(405, "DELETION_DISABLED", "영구 삭제는 지원하지 않습니다. 보관을 사용해 주세요.");
      const store = createLifeDataStore(db);
      if (method === "GET") {
        const cursor = new URL(request.url).searchParams.get("cursor");
        return Response.json(await store.listArchivedJournal({ userId: user.userId, cursor }));
      }
      let body;
      try { body = await request.json(); } catch { return fail(400, "INVALID_JSON", "입력 형식을 확인해 주세요."); }
      if (!body || typeof body !== "object" || Array.isArray(body)) return fail(422, "INVALID_INPUT", "입력값을 확인해 주세요.");
      const { id } = await context.params;
      if (Object.hasOwn(body, "archived")) {
        if (Object.keys(body).length !== 1 || typeof body.archived !== "boolean") return fail(422, "INVALID_INPUT", "보관 상태만 boolean으로 전달해 주세요.");
        const item = body.archived
          ? await store.archiveJournal({ id, userId: user.userId, now: now() })
          : await store.restoreJournal({ id, userId: user.userId });
        if (!item) return fail(404, "NOT_FOUND", "기록을 찾지 못했습니다.");
        return Response.json({ item });
      }
      const parsed = validateLifeInput({ ...body, type: "journal" });
      if (!parsed.ok) return fail(422, "INVALID_INPUT", "입력값을 확인해 주세요.", { fields: parsed.errors });
      if (!await store.updateJournal({ id, userId: user.userId, input: parsed.value })) return fail(404, "NOT_FOUND", "수정할 기록을 찾지 못했습니다.");
      return Response.json({ ok: true });
    } catch (error) {
      if (error instanceof Error && error.message === "STATE_CONFLICT") return fail(409, "STATE_CONFLICT", "보관된 메모는 먼저 복원해 주세요.");
      if (error instanceof Error && error.message === "INVALID_RELATION") return fail(422, "INVALID_RELATION", "연결할 항목을 찾지 못했습니다.");
      if (error instanceof Error && error.message === "INVALID_CURSOR") return fail(400, "INVALID_CURSOR", "보관함 커서를 확인해 주세요.");
      logError(error instanceof Error ? error.name : "UnknownError");
      return fail(503, "STORE_UNAVAILABLE", "기록을 처리하지 못했습니다.");
    }
  };
}
