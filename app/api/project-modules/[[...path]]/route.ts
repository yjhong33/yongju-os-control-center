import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createProjectModuleApi } from "@/lib/projects/project-module-api.mjs";
const handle=createProjectModuleApi({getUser:getChatGPTUser,getDb:()=>env.DB});
export const GET=handle;
export const PUT=handle;
export const DELETE=handle;
