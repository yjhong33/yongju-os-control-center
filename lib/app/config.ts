import { env } from "cloudflare:workers";
import { buildAppConfig } from "./app-config.mjs";

export type AppConfig = ReturnType<typeof buildAppConfig>;

export function getAppConfig(): AppConfig {
  return buildAppConfig(env as unknown as Record<string, string | undefined>);
}
