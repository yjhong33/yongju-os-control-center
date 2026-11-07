import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { handlePersonalOsRequest } from "@/lib/personal-os/http.mjs";

async function handle(request: Request) {
  return handlePersonalOsRequest(request, { getUser: getChatGPTUser, db: env.DB });
}

export { handle as PATCH, handle as DELETE };
