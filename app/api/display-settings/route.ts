import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '@/app/chatgpt-auth';
import { createDisplaySettingsApi } from '@/lib/life/display-settings-api.mjs';
const handle=createDisplaySettingsApi({getUser:getChatGPTUser,getDb:()=>env.DB});
export const GET=handle;
export const PUT=handle;
