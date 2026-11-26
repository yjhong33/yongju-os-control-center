import { createLamJournalStore } from "../lam/lam-journal-store.mjs";
import { createLifeDataStore, validateLifeInput } from "./life-data-store.mjs";
import { readProjectHomeSummary } from "./project-home-summary.mjs";

export function createLifeApi({getUser,getDb,retireStandaloneNotes=false}) {
 return async request => {
  if(request.method!=="GET"&&(request.headers.get("sec-fetch-site")==="cross-site"||request.headers.get("origin")&&request.headers.get("origin")!==new URL(request.url).origin))return Response.json({code:"origin_rejected"},{status:403});
  const db = await getDb();
  if(request.method === "GET") return GET(request);
  if(request.method === "POST") return POST(request);
  return Response.json({error:"This method is not allowed."},{status:405});
async function GET(request) {
  const user = await getUser();
  const options = { headers: { "Cache-Control": "private, no-store" } };
  if (!user) return Response.json({ error: "Sign in to continue." }, { ...options, status: 401 });
  if (!db) return Response.json({ error: "The notes store is unavailable." }, { ...options, status: 503 });
  try {
    const view = new URL(request.url).searchParams.get("view");
    const home = view === "home", footprint = view === "life";
    const [life, entries, projectSummaries] = await Promise.all([
      createLifeDataStore(db).listByUser(user.userId),
      home || footprint ? createLamJournalStore(db).listByUser(user.userId, footprint ? 100 : 200, { summary: home }) : Promise.resolve([]),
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
    return Response.json({ error: "Could not load your saved data." }, { ...options, status: 503 });
  }
}

async function POST(request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  if (!db) return Response.json({ error: "The notes store is unavailable." }, { status: 503 });

  let body;
  try { body = await request.json(); } catch { return Response.json({ error: "Check the input format." }, { status: 400 }); }
  if(retireStandaloneNotes&&body?.type==="journal"&&!body.projectId)return Response.json({code:"standalone_notes_retired",error:"Create a project task instead. Preserved records are available in Tasks."},{status:410});
  const parsed = validateLifeInput(body);
  if (!parsed.ok || !parsed.value) return Response.json({ error: "Check the highlighted fields.", fields: parsed.errors }, { status: 422 });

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
    if (error instanceof Error && error.message === "INVALID_RELATION") return Response.json({ error: "The linked item was not found. Refresh the list and select it again." }, { status: 422 });
    console.error("Life data save failed", error);
    return Response.json({ error: "Could not save. Your input has been kept. Try again." }, { status: 503 });
  }
}

 };
}
