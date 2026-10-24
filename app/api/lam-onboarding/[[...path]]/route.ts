import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createLamReviewApi } from "@/lib/projects/lam-review-api.mjs";
const handle = createLamReviewApi({ getUser: getChatGPTUser, getDb: () => env.DB });
export const GET = handle;
export const PUT = handle;
