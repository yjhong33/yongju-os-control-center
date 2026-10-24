import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createJournalApi } from "@/lib/life/journal-api.mjs";

const handle = createJournalApi({ retireStandaloneNotes:true, getUser: getChatGPTUser, getDb: () => env.DB });
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  return handle("PATCH", request, context);
}

export async function DELETE(request: Request, context: Context) {
  return handle("DELETE", request, context);
}
