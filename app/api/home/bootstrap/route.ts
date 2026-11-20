import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createHomeBootstrapApi } from "@/lib/home/bootstrap-api.mjs";

export const GET = createHomeBootstrapApi({ getUser: getChatGPTUser, getDb: () => env.DB });
