import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createJournalApi } from "@/lib/life/journal-api.mjs";

const handle = createJournalApi({ getUser: getChatGPTUser, getDb: () => env.DB });

export async function GET(request: Request) {
  return handle("GET", request);
}
