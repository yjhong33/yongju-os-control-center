import vinext from "vinext";
import { defineConfig } from "vite";
import hostingConfig from "./.openai/hosting.json";
import { readExecutionProfile } from "./scripts/execution-profile.mjs";
import { sites } from "./build/sites-vite-plugin";

const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  "00000000-0000-4000-8000-000000000000";

const { d1, r2 } = hostingConfig;

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";
const managedLinux = readExecutionProfile() === "managed-linux";

// Service edition self-hosting (own Cloudflare account). Only active when these
// build-time variables are set; the ChatGPT Sites build ignores them. Secrets such as
// GOOGLE_CLIENT_SECRET are never read here: set them with `wrangler secret put`.
const serviceDeploy = process.env.SERVICE_D1_DATABASE_ID
  ? {
      workerName: process.env.SERVICE_WORKER_NAME || "yongju-os-service",
      databaseName: process.env.SERVICE_D1_DATABASE_NAME || "yongju-os-service",
      databaseId: process.env.SERVICE_D1_DATABASE_ID,
      vars: Object.fromEntries(
        [
          ["APP_EDITION", "service"],
          ...["APP_NAME", "APP_BASE_URL", "GOOGLE_CLIENT_ID", "ALLOWED_EMAILS", "SUPPORT_EMAIL", "ANDROID_PACKAGE_NAME", "ANDROID_CERT_SHA256"].map(
            (key) => [key, process.env[key]] as const,
          ),
        ].filter((entry): entry is readonly [string, string] => Boolean(entry[1])),
      ),
    }
  : null;

const localBindingConfig = {
  ...(serviceDeploy ? { name: serviceDeploy.workerName, vars: serviceDeploy.vars } : {}),
  main: "vinext/server/fetch-handler",
  compatibility_flags: ["nodejs_compat"],
  d1_databases: d1
    ? [
        {
          binding: d1,
          database_name: serviceDeploy?.databaseName ?? "site-creator-d1",
          database_id: serviceDeploy?.databaseId ?? SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
        },
      ]
    : [],
  r2_buckets: r2
    ? [
        {
          binding: r2,
          bucket_name: "site-creator-r2",
        },
      ]
    : [],
};

export default defineConfig(async () => {
  // Use Miniflare's local Request.cf placeholder unless fetching is requested.
  process.env.CLOUDFLARE_CF_FETCH_ENABLED ??= "false";
  process.env.WRANGLER_SEND_METRICS ??= "false";

  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  process.env.WRANGLER_WRITE_LOGS ??= "false";
  process.env.WRANGLER_LOG_PATH ??= ".wrangler/logs";
  process.env.WRANGLER_REGISTRY_PATH ??= ".wrangler/dev-registry";
  process.env.MINIFLARE_REGISTRY_PATH ??= ".wrangler/registry";

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    server: {
      ...(managedLinux ? { host: "0.0.0.0", allowedHosts: ["terminal.local"] } : {}),
      ...(isCodexSeatbeltSandbox ? { watch: { useFsEvents: false, usePolling: true } } : {}),
    },
    plugins: [
      vinext(),
      sites({ mockAuth: !managedLinux }),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        inspectorPort: false,
        config: localBindingConfig,
      }),
    ],
  };
});
