# UX-17 — Contract notes (Claude → Codex)

- Author: Claude Code, 2026-10-22. TASK: [`TASKS/2026-10-22-ux-17-mobile-start-home.md`](../../TASKS/2026-10-22-ux-17-mobile-start-home.md).
- Supersedes the request in `docs/contracts/ux-15-frontend.md` §1: the gateway change is now implemented in this branch (the user
  assigned "approved-scope minimal fix" explicitly). Please review it as the owner of `lib/oidc/auth.mjs`.

## 1. Gateway: install files without a session (implemented)

**Evidence (2026-10-22, production Worker, no cookies):** `GET /manifest.webmanifest` → 403, `/app-icon-192.png` → 403,
`/favicon.svg` → 403, `/` → 303 to sign-in. Android creates and updates the installed app (WebAPK) from the manifest and its
icons; when those reads are refused, the app keeps default/old metadata — the white system splash with a large Y.

**Change (`lib/oidc/auth.mjs`).** Before the `if(!user)` block, a request **without a valid session** for exactly one of

```
/manifest.webmanifest  /app-icon-192.png  /app-icon-512.png  /app-icon-maskable-192.png  /app-icon-maskable-512.png  /favicon.svg
```

with method `GET`/`HEAD` and no query string is passed to the static assets as a new request with **no headers (no cookie)** and
**no user**. The response carries only `content-type`, `cache-control: public, max-age=3600` and `nosniff`; anything but 200
becomes 404. No cookie is set. Signed-in requests keep the existing path. Every other path is unchanged: `/_next/*`, shells,
`/api/*`, other files, query strings and non-GET methods still need a session (403/401/303 as before).

**Tests.** New `tests/ux17-public-install-files.test.mjs` (six paths 200 without session, HEAD, no set-cookie, no cookie/user
reaches the app, `?x=1`, other icons, `/_next/*`, shells, other `.svg`, normalised `/favicon.svg/../api/projects`, POST all
stay gated). `tests/oidc-auth.test.mjs` now asserts other file paths stay 403 (it asserted `/favicon.svg` → 403).

## 2. After deploy — installed app (user, once)

Android refreshes an installed web app's name, colours and icon only when Chrome next checks it (roughly once a day, while
the app is opened online). If the white screen remains after a day of normal use: long-press the YH manager icon → remove
it, open the site in Chrome, sign in, then ⋮ → **Install app** (or Add to Home screen). Nothing is lost; all data is on the
server.

## 3. APIs used (unchanged)

Home: `/api/life?view=home`, `/api/library`, `/api/tasks?status=open` (one read for all projects), `/api/project-modules`,
`/api/calendar/events`, `/api/weekly-concepts`, `/api/projects`; task Done/Undo `PATCH /api/projects/:id/steps/:stepId`.
Calendar LAM: `/api/lam-journal`, `/api/library/:id`. Google Calendar create/edit/ETag paths unchanged.

## 4. Not verified

- Real Android installed app: system splash after the metadata refresh, WebAPK update timing, gestures.
