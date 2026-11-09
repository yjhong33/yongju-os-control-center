import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { handlePersonalOsRequest } from "@/lib/personal-os/http.mjs";

export function handleThirtyDaysRequest(request: Request) {
  return handlePersonalOsRequest(request, { getUser: getChatGPTUser, db: env.DB });
}
