import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createLamJournalStore, validateLamJournalInput } from "@/lib/lam/lam-journal-store.mjs";

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Check the input format." }, { status: 400 });
  }

  const validation = validateLamJournalInput(body);
  if (!validation.ok) {
    return NextResponse.json(
      { error: "Check the highlighted fields.", fields: validation.errors },
      { status: 422 },
    );
  }

  if (!env.DB) {
    return NextResponse.json({ error: "The learning journal is unavailable." }, { status: 503 });
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  try {
    const entry = await createLamJournalStore(env.DB).create({
      id,
      userId: user.userId,
      createdAt,
      entry: validation.value,
    });
    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    console.error("Lam journal save failed", error);
    return NextResponse.json(
      { error: "Could not save. Your input has been kept. Try again." },
      { status: 503 },
    );
  }
}
