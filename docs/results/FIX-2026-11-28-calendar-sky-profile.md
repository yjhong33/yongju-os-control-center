# FIX 2026-11-28 — all-day ↔ timed edits, Dark day sky, My page loading, test/lint cleanup (Claude → Codex review)

- Author: Claude Code, 2026-11-28, from the user's iPhone screenshots. No TASK file; requested directly in the session.
- PR [#67](https://github.com/yjhong33/yongju-os-control-center/pull/67) merged into `codex/mobile-deploy` (c3306d9) and
  fast-forwarded to `claude/friends-edition`; both deploy workflows succeeded (private trial 14:51 KST, curlio 14:47 KST).
  The user asked for the merge and deployment.
- Follow-up cleanup (this document's commit): PR CI lint errors and two stale browser tests. Fast-forwarded the same way.

## What changed

| # | Problem (user) | Cause (evidence) | Change |
|---|---|---|---|
| 1 | Switching an event between all-day and timed always failed: "Couldn't complete the request." | Production D1 `calendar_write_ops`: every failed update changed all-day ↔ timed, all `calendar_request_rejected` (Google 400). Google PATCH merges `start`/`end` field by field, so the old `dateTime` (or `date`) stayed next to the new one. | `lib/calendar/api.mjs` `googlePatchBody`: the PATCH sent to Google clears the other kind of time (`dateTime: null, timeZone: null` / `date: null`). Stored `desired_json`, digest and `eventEqual` unchanged. Calendar errors now in Korean (`CALENDAR_ERRORS_KO`), with own text for `calendar_request_rejected`, `event_gone`, `calendar_sync_required`. |
| 2 | Dark mode by day looked like night | Dark dimmed the Light sky (`brightness(.66) saturate(.92)`), so morning, day and evening became the night's grey dusk. | Dark has its own sky per period (`home-hero.css`, IOS-LOOK Round 9). Night unchanged. |
| 3 | My page: rows jumped down as 이번 주 appeared, taps hit the wrong control | Card grew twice while loading (118 → 163 → 195 px): profile, then the week theme on its own request. | Skeleton has the loaded card's blocks and height; the 이번 주 row is always there (placeholder / "아직 정하지 않았어요"). Measured: 195.25 px throughout. |
| 4 | PR CI red since 11/26 | `pnpm lint`: 2 errors in untouched files. | `thirty-days-calendar.tsx`: no synchronous `setState` in the effect; the result is tagged with the window it was counted for. `personal-export.test.mjs`: no `this` alias. |
| 5 | Stale browser tests | `calendar-edit.browser.mjs` looked for the Notes field removed 11/22 and English copy; `personal-os-production.browser.mjs` expected English headings and the old 30 Days title. | `calendar-edit` rewritten for the current editor, end to end through a Google-like PATCH stand-in (fails without fix 1 — checked). `personal-os-production` reads English labels like the other browser tests and checks the 30 Days title exists. |

## Verification

- `pnpm validate:project`, `pnpm typecheck`, `pnpm lint` (0 errors), `pnpm test:migrations`, `pnpm build`.
- `pnpm test:all` 775/775; `tests/calendar-allday-toggle.test.mjs` reproduces the production 400 without the fix.
- Browser: `calendar-edit`, `personal-os-production`, `home-redesign`, `design-audit`, `ui-spacing-audit`, `ios-look`,
  `settings-preferences`.
- Not verified: a real Google account switching all-day ↔ timed after deployment; the user checks on the iPhone.

## Backend handoff (Codex)

- Review fix 1 in `lib/calendar/api.mjs` (server code, outside Claude's usual area; changed at the user's request and
  already deployed). Points to check: the `null` fields on Google PATCH for all-day/timed switches, the recurring/guest
  paths that never reach PATCH, and whether `calendar_request_rejected` should keep Google's error message for logs
  (today the body is dropped, so the exact Google reason is not recorded).
- No schema, route or permission change.
