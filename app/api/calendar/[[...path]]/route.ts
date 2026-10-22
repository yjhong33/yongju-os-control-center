import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createCalendarApi } from "@/lib/calendar/api.mjs";
import { runtimeGoogle } from "@/lib/calendar/transport.mjs";
const handle = createCalendarApi({ getUser: getChatGPTUser, getDb: () => env.DB, getTransport: () => runtimeGoogle(env), getConfig: () => ({ clientId: env.GOOGLE_CALENDAR_CLIENT_ID, clientSecret: env.GOOGLE_CALENDAR_CLIENT_SECRET, key: env.CALENDAR_TOKEN_KEY, manualCreate: true, manualEdit: true, trialSyntheticOnly: true, redirectUri: env.GOOGLE_CALENDAR_REDIRECT_URI }) });
export const GET = handle;
export const POST = handle;
export const PATCH = handle;
