import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createLifeApi } from "@/lib/life/life-api.mjs";
const handle = createLifeApi({retireStandaloneNotes:true,getUser:getChatGPTUser,getDb:()=>env.DB});
export const GET = handle;
export const POST = handle;
