import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createLocalEventsApi } from "@/lib/calendar/local-events-api.mjs";
// Calendar without Google (docs/contracts/calendar-local-events.md): events kept in this app's D1.
const handle = createLocalEventsApi({ getUser: getChatGPTUser, getDb: () => env.DB });
export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const DELETE = handle;
