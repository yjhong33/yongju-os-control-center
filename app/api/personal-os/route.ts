import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createPersonalOsStore, validatePersonalOsMutation } from "@/lib/personal-os/personal-os-store.mjs";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "인증이 필요합니다.", code: "unauthorized" }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: "기록 저장소를 사용할 수 없습니다.", code: "storage_unavailable" }, { status: 503 });
  try {
    const requestedDate = new URL(request.url).searchParams.get("date");
    const selectedDate = requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) && requestedDate >= "2026-11-06" && requestedDate <= "2026-12-05" ? requestedDate : kstToday();
    const data = await createPersonalOsStore(env.DB).getSnapshotData(user.userId, new Date().toISOString(), selectedDate);
    return NextResponse.json({ ...data, today: kstToday() }, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    console.error("Personal OS snapshot failed", error);
    return NextResponse.json({ error: "기록을 불러오지 못했습니다. 다시 시도해 주세요.", code: "snapshot_failed" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "인증이 필요합니다.", code: "unauthorized" }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: "기록 저장소를 사용할 수 없습니다.", code: "storage_unavailable" }, { status: 503 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "요청 형식을 확인해 주세요.", code: "invalid_json" }, { status: 400 }); }
  const parsed = validatePersonalOsMutation(body, { today: kstToday() });
  if (!parsed.ok) return NextResponse.json({ error: "입력값을 확인해 주세요.", code: "validation_error", fields: parsed.errors }, { status: 422 });
  try {
    const result = await createPersonalOsStore(env.DB).mutate(user.userId, parsed.value);
    return NextResponse.json({ result }, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") return NextResponse.json({ error: "기록을 찾을 수 없습니다.", code: "not_found" }, { status: 404 });
    if (error instanceof Error && error.message === "INVALID_RELATION") return NextResponse.json({ error: "연결할 프로젝트를 찾을 수 없습니다. 목록을 새로고침해 다시 선택해 주세요.", code: "invalid_relation" }, { status: 422 });
    console.error("Personal OS mutation failed", error);
    return NextResponse.json({ error: "저장하지 못했습니다. 입력 내용은 유지했으니 다시 시도해 주세요.", code: "save_failed" }, { status: 503 });
  }
}

function kstToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
