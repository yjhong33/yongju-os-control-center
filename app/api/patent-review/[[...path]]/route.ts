import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createPatentReviewApi } from "@/lib/projects/patent-review-api.mjs";
const handle = createPatentReviewApi({ getUser: getChatGPTUser, getDb: () => env.DB });
export const GET = handle;
export const PUT = handle;
