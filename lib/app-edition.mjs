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
export const BRAND_NAME = __APP_EDITION__ === 'friends' ? '30 Days' : 'Yongju Hong'; // friends' app renamed 2026-11-24 (was Curlio)
/** The 30-day screen's name (friends' build: Korean, about habits rather than the owner's experiment). */
export const THIRTY_DAYS_NAME = __APP_EDITION__ === 'friends' ? '30일 습관 만들기' : '30 Days Project';
