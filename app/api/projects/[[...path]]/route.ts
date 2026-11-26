import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createProjectExecutionApi } from "@/lib/life/project-execution-api.mjs";
import { runtimeTransport } from "@/lib/notion/server-transport.mjs";
const handle = createProjectExecutionApi({ getUser: getChatGPTUser, getDb: () => env.DB, getTransport: ({ownerId}:{ownerId:string}) => runtimeTransport(env, ownerId) });
export const GET = handle;
export const PATCH = handle;
export const POST = handle;

export const DELETE = handle;
