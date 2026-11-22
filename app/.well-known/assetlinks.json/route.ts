import { env } from "cloudflare:workers";
import { buildAssetLinks } from "@/lib/app/web-manifest.mjs";

export function GET() {
  const statements = buildAssetLinks({ packageName: env.ANDROID_PACKAGE_NAME, fingerprints: env.ANDROID_CERT_SHA256 });
  return new Response(JSON.stringify(statements), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
}
