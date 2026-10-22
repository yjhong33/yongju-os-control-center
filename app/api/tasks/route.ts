import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {createTasksApi} from '@/lib/life/tasks-api.mjs';
const handle=createTasksApi({getUser:getChatGPTUser,getDb:()=>env.DB});
export const GET=handle;
export const POST=handle;

export const PATCH = handle;
