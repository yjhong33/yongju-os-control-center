import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createCalendarChecksApi } from "@/lib/calendar/checks-api.mjs";
export const GET = createCalendarChecksApi({ getUser: getChatGPTUser, getDb: () => env.DB });
export const PUT = GET;
