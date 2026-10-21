import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {createLamJournalApi} from '@/lib/lam/journal-api.mjs';
const handle=createLamJournalApi({getUser:getChatGPTUser,getDb:()=>env.DB});
export const GET=handle;
export const POST=handle;
export const PATCH=handle;
