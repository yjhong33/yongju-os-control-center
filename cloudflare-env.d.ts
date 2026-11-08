declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    GEMINI_API_KEY?: string;
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
    GMAIL_TOKEN_ENCRYPTION_KEY?: string;
    GMAIL_REDIRECT_URI?: string;
  }
}
