import { env } from "cloudflare:workers";
import { createAuthStore } from "@/lib/auth/auth-store.mjs";
import { clearCookie, readCookie, SESSION_COOKIE } from "@/lib/auth/cookies.mjs";

export async function POST(request: Request) {
  const token = readCookie(request.headers.get("cookie"), SESSION_COOKIE);
  if (token && env.DB) {
    try {
      await createAuthStore(env.DB).deleteSession(token);
    } catch (error) {
      console.error("Sign-out session delete failed", error);
    }
  }
  const response = new Response(null, { status: 303, headers: { Location: "/login?signed_out=1", "Cache-Control": "no-store" } });
  response.headers.append("Set-Cookie", clearCookie(SESSION_COOKIE));
  return response;
}
