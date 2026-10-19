import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createLibraryApi } from "@/lib/library/library-api.mjs";
const handle = createLibraryApi({getUser:getChatGPTUser,getDb:()=>env.DB});
export const GET = handle;
export const POST = handle;
