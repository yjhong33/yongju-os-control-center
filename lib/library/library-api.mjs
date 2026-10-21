import {gmailAccountLink} from '../gmail/links.mjs';
import { createLibraryStore, validateLibraryInput } from "./library-store.mjs";

export function createLibraryApi({getUser,getDb}) {
 return async request => {
  const db = await getDb();
  if(request.method === "GET") return GET(request);
  if(request.method === "POST") return POST(request);
  return Response.json({error:"허용되지 않은 요청입니다."},{status:405});
async function GET(request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "인증이 필요합니다." }, { status: 401 });
  if (!db) return Response.json({ error: "자료함 저장소를 사용할 수 없습니다." }, { status: 503 });
  const params = new URL(request.url).searchParams;
  try {
    const items = await createLibraryStore(db).list(user.userId, { status: params.get("status") ?? undefined, kind: params.get("kind") ?? undefined, topic: params.get("topic") ?? undefined, q: params.get("q") ?? undefined });
    return Response.json({ items:items.map(item=>{const originalUrl=gmailAccountLink(item.sourceRef,user.email);return originalUrl!==item.sourceRef?{...item,originalUrl}:item;}) });
  } catch (error) {
    console.error("Library list failed", error instanceof Error ? error.name : "unknown");
    return Response.json({ error: "자료함을 불러오지 못했습니다." }, { status: 503 });
  }
}

async function POST(request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "인증이 필요합니다." }, { status: 401 });
  if (!db) return Response.json({ error: "자료함 저장소를 사용할 수 없습니다." }, { status: 503 });

  let body;
  try { body = await request.json(); } catch { return Response.json({ error: "입력 형식을 확인해 주세요." }, { status: 400 }); }
  const parsed = validateLibraryInput(body);
  if (!parsed.ok) return Response.json({ error: "입력값을 확인해 주세요.", fields: parsed.errors }, { status: 422 });

  try {
    const result = await createLibraryStore(db).create({ id: crypto.randomUUID(), userId: user.userId, input: parsed.value, now: new Date().toISOString() });
    if ("duplicateId" in result) return Response.json({ error: "이미 저장된 자료입니다.", duplicateId: result.duplicateId }, { status: 409 });
    return Response.json({ item: { id: result.item.id } }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_RELATION") return Response.json({ error: "연결할 목표나 프로젝트를 찾지 못했습니다." }, { status: 422 });
    // Never log pasted originals: only the error class.
    console.error("Library save failed", error instanceof Error ? error.name : "unknown");
    return Response.json({ error: "저장하지 못했습니다. 입력 내용은 그대로 두었으니 다시 시도해 주세요." }, { status: 503 });
  }
}

 };
}
