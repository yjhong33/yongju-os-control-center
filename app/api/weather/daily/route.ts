import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createWeatherDailyApi } from "@/lib/weather/daily-api.mjs";
export const GET = createWeatherDailyApi({ getUser: getChatGPTUser, getDb: () => env.DB });
