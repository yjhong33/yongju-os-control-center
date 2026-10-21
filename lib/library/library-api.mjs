import {gmailAccountLink} from '../gmail/links.mjs';
import { createLibraryStore, validateLibraryInput } from "./library-store.mjs";

export function createLibraryApi({getUser,getDb}) {
 return async request => {
  const db = await getDb();
  if(request.method === "GET") return GET(request);
  if(request.method === "POST") return POST(request);
  return Response.json({error:"This method is not allowed."},{status:405});
async function GET(request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  if (!db) return Response.json({ error: "The library is unavailable." }, { status: 503 });
  const params = new URL(request.url).searchParams;
  try {
    const items = await createLibraryStore(db).list(user.userId, { status: params.get("status") ?? undefined, kind: params.get("kind") ?? undefined, topic: params.get("topic") ?? undefined, q: params.get("q") ?? undefined });
    return Response.json({ items:items.map(item=>{const originalUrl=gmailAccountLink(item.sourceRef,user.email);return originalUrl!==item.sourceRef?{...item,originalUrl}:item;}) });
  } catch (error) {
    console.error("Library list failed", error instanceof Error ? error.name : "unknown");
    return Response.json({ error: "Could not load the library." }, { status: 503 });
  }
}

async function POST(request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  if (!db) return Response.json({ error: "The library is unavailable." }, { status: 503 });

  let body;
  try { body = await request.json(); } catch { return Response.json({ error: "Check the input format." }, { status: 400 }); }
  const parsed = validateLibraryInput(body);
  if (!parsed.ok) return Response.json({ error: "Check the highlighted fields.", fields: parsed.errors }, { status: 422 });

  try {
    const result = await createLibraryStore(db).create({ id: crypto.randomUUID(), userId: user.userId, input: parsed.value, now: new Date().toISOString() });
    if ("duplicateId" in result) return Response.json({ error: "This material is already saved.", duplicateId: result.duplicateId }, { status: 409 });
    return Response.json({ item: { id: result.item.id } }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_RELATION") return Response.json({ error: "The linked goal or project was not found." }, { status: 422 });
    // Never log pasted originals: only the error class.
    console.error("Library save failed", error instanceof Error ? error.name : "unknown");
    return Response.json({ error: "Could not save. Your input has been kept. Try again." }, { status: 503 });
  }
}

 };
}
