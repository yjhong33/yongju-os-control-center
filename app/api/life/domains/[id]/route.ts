import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createLifeDataStore } from "@/lib/life/life-data-store.mjs";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: "The notes store is unavailable." }, { status: 503 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Check the input format." }, { status: 400 }); }
  const data = body as { name?: unknown; archive?: unknown };
  const archive = data?.archive === true;
  if (!archive && (typeof data?.name !== "string" || !data.name.trim() || data.name.trim().length > 80)) {
    return NextResponse.json({ error: "Enter a domain name between 1 and 80 characters." }, { status: 422 });
  }
  try {
    const { id } = await params;
    const updated = await createLifeDataStore(env.DB).updateDomain({ id, userId: user.userId, name: data.name as string, archive, now: new Date().toISOString() });
    if (!updated) return NextResponse.json({ error: "The domain to update was not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Life domain update failed", error);
    return NextResponse.json({ error: "Could not save your changes." }, { status: 503 });
  }
}
