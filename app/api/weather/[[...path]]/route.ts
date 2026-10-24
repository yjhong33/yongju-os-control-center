import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createWeatherApi } from "@/lib/weather/api.mjs";
const handle = createWeatherApi({ getUser: getChatGPTUser, getDb: () => env.DB });
export const GET = handle;
export const PUT = handle;
