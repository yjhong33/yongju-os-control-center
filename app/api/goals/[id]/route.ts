import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createGoalsApi } from "@/lib/life/goals-api.mjs";
const handle = createGoalsApi({ getUser: getChatGPTUser, getDb: () => env.DB });
export const GET = handle;
export const PATCH = handle;
