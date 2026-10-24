import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createWeeklyConceptApi } from "@/lib/life/weekly-concept-api.mjs";
const handle = createWeeklyConceptApi({getUser:getChatGPTUser,getDb:()=>env.DB});
export const GET = handle;
export const PUT = handle;
