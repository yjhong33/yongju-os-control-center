import { env } from "cloudflare:workers";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createGmailApi } from "@/lib/gmail/api.mjs";
import { runtimeGmail } from "@/lib/gmail/transport.mjs";
const handle=createGmailApi({getUser:getChatGPTUser,getDb:()=>env.DB,getTransport:()=>runtimeGmail(env),getConfig:()=>({clientId:env.GMAIL_CLIENT_ID,clientSecret:env.GMAIL_CLIENT_SECRET,tokenKey:env.GMAIL_TOKEN_KEY,redirectUri:env.GMAIL_REDIRECT_URI})});
export const GET=handle;
export const POST=handle;
