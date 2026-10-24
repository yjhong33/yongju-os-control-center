import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createLibraryConfirmationApi } from "@/lib/library/confirmation-api.mjs";
export const POST = createLibraryConfirmationApi({ getUser: getChatGPTUser, getDb: () => env.DB });
