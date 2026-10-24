import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createPersonalExportHandler } from "@/lib/records/personal-export.mjs";

export const runtime = "edge";
export const GET = createPersonalExportHandler({ getUser: getChatGPTUser, getDb: () => env.DB });
