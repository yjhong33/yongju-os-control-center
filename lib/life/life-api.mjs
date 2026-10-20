import { createLamJournalStore } from "../lam/lam-journal-store.mjs";
import { createLifeDataStore, validateLifeInput } from "./life-data-store.mjs";
import { readProjectHomeSummary } from "./project-home-summary.mjs";

export function createLifeApi({getUser,getDb}) {
 return async request => {
  const db = await getDb();
  if(request.method === "GET") return GET(request);
  if(request.method === "POST") return POST(request);
  return Response.json({error:"허용되지 않은 요청입니다."},{status:405});
async function GET(request) {
  const user = await getUser();
  const options = { headers: { "Cache-Control": "private, no-store" } };
  if (!user) return Response.json({ error: "인증이 필요합니다." }, { ...options, status: 401 });
  if (!db) return Response.json({ error: "기록 저장소를 사용할 수 없습니다." }, { ...options, status: 503 });
  try {
    const view = new URL(request.url).searchParams.get("view");
    const home = view === "home", footprint = view === "life";
    const [life, entries, projectSummaries] = await Promise.all([
      createLifeDataStore(db).listByUser(user.userId),
      home || footprint ? createLamJournalStore(db).listByUser(user.userId, footprint ? 100 : 200) : Promise.resolve([]),
      home ? readProjectHomeSummary(db, user.userId, new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10)).catch(error => {
        if (/no such table: project_steps/i.test(String(error?.message))) return null;
        throw error;
      }) : Promise.resolve(null),
    ]);
    if (home) {
      life.executionAvailable = projectSummaries !== null;
      if (projectSummaries) life.projects = life.projects.map(project => {
        const summary = projectSummaries.get(project.id) ?? { openCount: 0, doneCount: 0, blockedCount: 0, overdueCount: 0, nextStepTitle: null, nextStepDueOn: null, lastStepActivityAt: null, lastJournalActivityAt: null };
        const activities = [project.updatedAt, summary.lastStepActivityAt, summary.lastJournalActivityAt].filter(Boolean).sort();
        return { ...project, execution: { ...summary, lastActivityAt: activities.at(-1) ?? null } };
      });
    }
    const lamEntries = entries.map(entry => {const {id,topic,studyDate,dayNumber,reviewDate,createdAt}=entry; return footprint ? {id,topic,studyDate,dayNumber,reviewDate,answer:entry.answer,quizScore:entry.quizScore,understanding:entry.understanding,studyMinutes:entry.studyMinutes,keyMistake:entry.keyMistake,hardestPart:entry.hardestPart,nextDepth:entry.nextDepth,createdAt,provenance:entry.provenance} : {id,topic,studyDate,dayNumber,reviewDate,createdAt};});
    return Response.json({ life, ...(home || footprint ? {lamEntries} : {}) }, options);
  } catch {
    return Response.json({ error: "저장된 내용을 불러오지 못했습니다." }, { ...options, status: 503 });
  }
}

async function POST(request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "인증이 필요합니다." }, { status: 401 });
  if (!db) return Response.json({ error: "기록 저장소를 사용할 수 없습니다." }, { status: 503 });

  let body;
  try { body = await request.json(); } catch { return Response.json({ error: "입력 형식을 확인해 주세요." }, { status: 400 }); }
  const parsed = validateLifeInput(body);
  if (!parsed.ok || !parsed.value) return Response.json({ error: "입력값을 확인해 주세요.", fields: parsed.errors }, { status: 422 });

  const store = createLifeDataStore(db);
  const now = new Date().toISOString();
  try {
    const id = crypto.randomUUID();
    if (parsed.value.type === "domain" && "name" in parsed.value) {
      const { name } = parsed.value;
      return Response.json({ item: await store.createDomain({ id, userId: user.userId, name, now }) }, { status: 201 });
    }
    if (parsed.value.type === "goal") return Response.json({ item: await store.createGoal({ id, userId: user.userId, input: parsed.value, now }) }, { status: 201 });
    if (parsed.value.type === "project") return Response.json({ item: await store.createProject({ id, userId: user.userId, input: parsed.value, now }) }, { status: 201 });
    return Response.json({ item: await store.createJournal({ id, userId: user.userId, input: parsed.value, now }) }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_RELATION") return Response.json({ error: "연결할 항목을 찾지 못했습니다. 목록을 새로고침해 다시 선택해 주세요." }, { status: 422 });
    console.error("Life data save failed", error);
    return Response.json({ error: "저장하지 못했습니다. 입력 내용은 그대로 두었으니 다시 시도해 주세요." }, { status: 503 });
  }
}

 };
}
