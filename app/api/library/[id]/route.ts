import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createLibraryStore, ProvenanceSummaryError, validateLibraryPatch } from "@/lib/library/library-store.mjs";

// Read state, archive, summary/topic and goal/project links. There is no DELETE: archiving is the reversible way to hide an item.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: "The library is unavailable." }, { status: 503 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Check the input format." }, { status: 400 }); }
  const parsed = validateLibraryPatch(body);
  if (!parsed.ok) return NextResponse.json({ error: "Check the highlighted fields.", fields: parsed.errors }, { status: 422 });

  try {
    const { id } = await params;
    const updated = await createLibraryStore(env.DB).update({ id, userId: user.userId, patch: parsed.value, now: new Date().toISOString() });
    if (!updated) return NextResponse.json({ error: "The material was not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    // A Gmail diary-section lesson keeps its import record in `summary`; editing it would lose the record.
    if (error instanceof ProvenanceSummaryError) return NextResponse.json({ error: "This lesson's summary can't be edited.", fields: { summary: "Imported lesson record" } }, { status: 422 });
    if (error instanceof Error && error.message === "INVALID_RELATION") return NextResponse.json({ error: "The linked goal or project was not found." }, { status: 422 });
    console.error("Library update failed", error instanceof Error ? error.name : "unknown");
    return NextResponse.json({ error: "Could not save your changes." }, { status: 503 });
  }
}

import { createLibraryRelationsApi } from "@/lib/library/relations-api.mjs";
const readDetail = createLibraryRelationsApi({ getUser: getChatGPTUser, getDb: () => env.DB });
export const GET = readDetail;
