import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createNotionHttpApi } from "@/lib/notion/http-api.mjs";
import { runtimeTransport } from "@/lib/notion/server-transport.mjs";

const handle = createNotionHttpApi({
  getUser: getChatGPTUser,
  getDb: () => env.DB,
  getTransport: ({ ownerId }: { ownerId: string }) => runtimeTransport(env, ownerId),
});
export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const DELETE = handle;
