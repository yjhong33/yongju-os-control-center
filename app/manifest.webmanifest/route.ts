import { getAppConfig } from "@/lib/app/config";
import { buildWebManifest } from "@/lib/app/web-manifest.mjs";

export function GET() {
  return new Response(JSON.stringify(buildWebManifest(getAppConfig())), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
