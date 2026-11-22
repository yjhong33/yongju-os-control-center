declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    GEMINI_API_KEY?: string;
    /** "personal" (default, ChatGPT Sites sign-in) or "service" (Google sign-in for other users). */
    APP_EDITION?: string;
    /** Display name shown in the app shell. Defaults to "YONGJU OS". */
    APP_NAME?: string;
    /** Public origin used for the Google redirect URI, e.g. https://app.example.com. */
    APP_BASE_URL?: string;
    GOOGLE_CLIENT_ID?: string;
    /** Secret: set with `wrangler secret put GOOGLE_CLIENT_SECRET`. */
    GOOGLE_CLIENT_SECRET?: string;
    /** Optional comma-separated list of Gmail addresses allowed to sign in. */
    ALLOWED_EMAILS?: string;
    /** Android app (TWA) package name and signing certificate SHA-256 fingerprints for assetlinks.json. */
    ANDROID_PACKAGE_NAME?: string;
    ANDROID_CERT_SHA256?: string;
    /** Optional contact address shown on the privacy page. */
    SUPPORT_EMAIL?: string;
  }
}
