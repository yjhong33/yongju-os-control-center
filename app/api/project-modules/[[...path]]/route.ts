import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createProjectModuleApi } from "@/lib/projects/project-module-api.mjs";
import { IS_FRIENDS } from "@/lib/app-edition.mjs";
const handle=createProjectModuleApi({getUser:getChatGPTUser,getDb:()=>env.DB});
// Friends' build: owner modules are not offered; reads return no links and writes are refused.
const off=()=>Response.json({ok:false,code:"not_available"},{status:404});
export const GET=IS_FRIENDS?async()=>Response.json({ok:true,links:[]}):handle;
export const PUT=IS_FRIENDS?off:handle;
export const DELETE=IS_FRIENDS?off:handle;
