import { env } from "cloudflare:workers";
import { getAppConfig } from "@/lib/app/config";

/**
 * Setup check without signing in: booleans only, never values.
 * Lets the owner (or Claude) confirm a deployment is wired up before inviting people.
 */
export async function GET() {
  const config = getAppConfig();
  let database: "ok" | "missing_tables" | "unavailable" = "unavailable";
  if (env.DB) {
    try {
      const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name IN ('auth_users', 'auth_sessions', 'user_settings', 'life_journal_entries')").first<{ n: number }>();
      database = row?.n === 4 ? "ok" : "missing_tables";
    } catch {
      database = "unavailable";
    }
  }
  const body = {
    edition: config.edition,
    database,
    googleSignIn: config.edition === "service" ? Boolean(env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim()) : null,
    inviteList: config.edition === "service" ? config.allowedEmails.length > 0 : null,
    androidAppLinks: Boolean(env.ANDROID_PACKAGE_NAME?.trim() && env.ANDROID_CERT_SHA256?.trim()),
  };
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
