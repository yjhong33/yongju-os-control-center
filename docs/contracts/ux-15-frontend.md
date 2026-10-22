# UX-15 — Frontend ↔ backend contract (Claude → Codex)

- Author: Claude Code, 2026-10-22. TASK: [`TASKS/2026-10-22-ux-15-launch-home-tasks.md`](../../TASKS/2026-10-22-ux-15-launch-home-tasks.md).
- No server route, schema, migration, auth, secret or server file changed in this branch.

## 1. Request: serve the installed-app files without a session (gateway, `lib/oidc/auth.mjs`)

**Why.** The installed Android app shows a white system splash with a large Y icon. That screen is drawn by Android/Chrome
from the stored install metadata (manifest `background_color`, `theme_color`, icons), not by the page. Today every path
with a file extension needs a session (`if(!user)` → `403` for `/\.[a-z0-9]+$/`), and a session lasts 15 minutes. Chrome
reads the manifest with the page's cookies (`crossorigin="use-credentials"`), but the install/update service and later
background update checks may fetch the manifest and icon URLs without that session. When they get `403`, the install can
fall back to a plain shortcut, or keep old/default metadata (white background). This is the most likely cause; it was
not reproduced on a real device (no Android device or WebAPK minting available here).

**Proposed change (smallest).** Before the `if(!user)` block, let exactly these `GET`/`HEAD` paths reach the static
assets with no session, no cookies set and no user passed:

```
/manifest.webmanifest  /app-icon-192.png  /app-icon-512.png  /app-icon-maskable-192.png  /app-icon-maskable-512.png  /favicon.svg
```

They are build-time files with no user data (name "YH manager", colours, icons). Keep everything else gated, including
`/_next/*`, shells, `/api/*`. Keep `cache-control` short (for example `public, max-age=3600`) so a changed manifest is
picked up. Update `tests/oidc-auth.test.mjs` (it currently asserts `/favicon.svg` → 403 without a session) to assert
`200` for these six paths only and `403` for any other file path.

**After deploy (user, once).** Android updates an installed web app's metadata only when Chrome next checks it (at most
about once a day, while the app is opened and online). If the white splash remains after a day of normal use, remove the
home-screen icon and install again from Chrome (⋮ › Install app / Add to Home screen). No data is lost: everything is on
the server.

## 2. Changed by this branch (frontend only)

| Item | Change |
|---|---|
| `public/manifest.webmanifest` | `background_color` / `theme_color` `#0d1112` → `#0E0F11` (the Midnight page colour, so splash → page is one colour). Added `maskable` icons 192/512 (same Y artwork with full-bleed dark background, content inside the safe zone). |
| `app/layout.tsx` | Inline pre-paint style (`html` background + `color-scheme` per theme), `color-scheme: dark light` meta, theme-color `#0E0F11` (Light: `#F2F2EF`, set before paint and when the theme changes). |
| Launch | The separate full-screen launch page (`launch-screen.tsx`, `.yh-launch*`) is removed. The data-free static shell now renders the real app shell (brand lockup, tabs) with neutral loading blocks; Home replaces only the content. |

## 3. APIs used (no change requested)

| UI | API | Notes |
|---|---|---|
| Home › Next actions task lists | `GET /api/tasks?status=open` | One request for all projects (no per-project calls). Same open rule as the project's 할 일 tab: not archived, status ≠ done, project not archived. Grouped by `projectId` on the client; next task first, then due date, then position. |
| Done / Undo on Home | `PATCH /api/projects/:id/steps/:stepId` `{expectedUpdatedAt, status:'done'}` → Undo `{expectedUpdatedAt:<returned version>, status:'todo'}` | Same call as the 할 일 tab. Reopen promotes to next only under the UX-14 rule. `version_conflict` shows the existing message and the row returns. |
| First reads | `/api/life?view=home`, `/api/library`, `/api/tasks?status=open`, `/api/project-modules`, `/api/calendar/events?from&to`, `/api/weekly-concepts?weekStart`, `/api/projects` | Started together while the Home code downloads (each primed read is used once within 10 s, never kept). |

## 4. Not verified

- Real Android installed app (WebAPK minting/update, system splash colour, address-bar and gesture behaviour).
- Whether the install service fetches icons without cookies on this Chrome version (inferred, see §1).
