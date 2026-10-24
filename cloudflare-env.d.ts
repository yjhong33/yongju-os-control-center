declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    GOOGLE_CALENDAR_CLIENT_ID?: string;
    GOOGLE_CALENDAR_CLIENT_SECRET?: string;
    GOOGLE_CALENDAR_REDIRECT_URI?: string;
    CALENDAR_TOKEN_KEY?: string;
    GMAIL_CLIENT_ID?: string;
    GMAIL_CLIENT_SECRET?: string;
    GMAIL_TOKEN_KEY?: string;
    GMAIL_REDIRECT_URI?: string;
    NOTION_API_TOKEN?: string;
    BE8_NOTION_ENABLED?: string;
    BE8_NOTION_ALLOWLIST?: string;
    BUCKET?: R2Bucket;
    GEMINI_API_KEY?: string;
  }
}
