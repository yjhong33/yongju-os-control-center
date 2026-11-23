import { env } from "cloudflare:workers";
import { IS_FRIENDS } from "@/lib/app-edition.mjs";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createPatentReviewApi } from "@/lib/projects/patent-review-api.mjs";
const handle = createPatentReviewApi({ getUser: getChatGPTUser, getDb: () => env.DB });
// Friends' build: owner-only module data.
const off = () => Response.json({ ok: false, code: "not_available" }, { status: 404 });
export const GET = IS_FRIENDS ? off : handle;
export const PUT = IS_FRIENDS ? off : handle;
