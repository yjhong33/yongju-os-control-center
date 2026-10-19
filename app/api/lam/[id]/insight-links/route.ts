import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createLibraryRelationsApi } from "@/lib/library/relations-api.mjs";
const handle = createLibraryRelationsApi({ getUser: getChatGPTUser, getDb: () => env.DB });
export const GET = handle;
export const POST = handle;
