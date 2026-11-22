import { env } from "cloudflare:workers";

export function googleOAuthEnv(request: Request) {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  const origin = (env.APP_BASE_URL?.trim() || new URL(request.url).origin).replace(/\/+$/, "");
  return { clientId, clientSecret, origin, redirectUri: `${origin}/api/auth/google/callback` };
}

export function redirectTo(origin: string, path: string, cookies: string[] = []) {
  const response = new Response(null, { status: 302, headers: { Location: `${origin}${path}`, "Cache-Control": "no-store" } });
  for (const cookie of cookies) response.headers.append("Set-Cookie", cookie);
  return response;
}
