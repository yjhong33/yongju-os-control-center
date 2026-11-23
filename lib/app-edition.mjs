// Build-time edition. "personal" (default) is Yongju's own private Worker, unchanged.
// "friends" is a separate Worker for a few invited Google accounts: Gmail, LAM, Notion and
// Google Calendar plumbing stay hidden because they are wired to the owner's accounts.
// `APP_EDITION=friends pnpm build` replaces __APP_EDITION__ with "friends" (vite `define`), so
// comparisons written inline as `__APP_EDITION__ === "friends"` fold at build time and the
// other branch (owner text) is dropped from that build's bundles.
// Outside Vite (node:test) the global falls back to "personal" before any comparison runs.
if (typeof globalThis.__APP_EDITION__ === 'undefined') globalThis.__APP_EDITION__ = 'personal';
export const APP_EDITION = __APP_EDITION__ === 'friends' ? 'friends' : 'personal';
export const IS_FRIENDS = __APP_EDITION__ === 'friends';
/** Header wordmark: the owner's name on the personal build, the app name on the friends' build. */
export const BRAND_NAME = __APP_EDITION__ === 'friends' ? 'Curlio' : 'Yongju Hong';
