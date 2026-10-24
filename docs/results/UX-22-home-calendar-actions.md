# Codex Result Report — UX-22 Home calendar actions

## Outcome
- Status: Partial — local implementation and verification complete; existing private Worker delivery pending.
- Home exposes edit and delete actions beside timed and all-day Google events. Edit uses the existing editor; delete opens a named confirmation with a no-undo warning.
- Source base: `origin/codex/mobile-deploy` 6e16e1e. Branch: `codex/ux-22-home-calendar-actions`.

## Changed files
| File | Purpose |
|---|---|
| `app/components/v2/calendar/home-calendar.tsx` | Home event controls and selected action. |
| `app/components/v2/calendar/home-event-actions.tsx`, `home-event-actions.css` | Accessible modal, permission checks, explicit delete confirmation, unknown-result verification, responsive controls. |
| `app/components/v2/calendar/event-editor.tsx`, `create-permission.ts` | Dialog busy-state integration and deletion permission type. |
| `lib/calendar/api.mjs`, `transport.mjs`, `lib/integrations/calendar.mjs`, `worker/private-api.mjs` | Conditional manual deletion, operation replay/verification, confirmed cache removal and HTTP transport. |
| `tests/home-calendar-actions.test.mjs`, `tests/home-calendar-actions.browser.mjs`, `tests/personal-integrations.test.mjs` | Boundary/regression tests and 1440/390 synthetic end-to-end flows. |
| `docs/contracts/calendar.md`, TASK document | Contract and design review. |
| `lib/projects/dev-history.generated.json` | Existing build-generated development history refresh. |

## Verification
- Initial built-Worker synthetic browser: passed at 1440/390; timed/all-day edits/deletes, cancel without delete, provider failure retained, refresh after success and no horizontal overflow.
| Check | Result |
|---|---|
| `pnpm validate:project` | Pass |
| `pnpm exec tsc --noEmit` | Pass |
| `pnpm build` | Pass |
| `node --test tests/*.test.mjs` | 531 passed, 0 failed/skipped |
| Focused final delete tests | 4 passed, including cache removal, confirmation/permission/conflict guards, replay and unknown recovery |
| Changed-file ESLint | Pass, 0 errors/warnings after ref cleanup |
| Home browser 1440/390 | Pass, synthetic provider and isolated D1 |
| Existing calendar-edit browser regression | Pass, repeated edits and unknown verification preserved |
| `git diff --check` | Pass |

Screenshots are temporary local QA artifacts at `/tmp/ux22-delete-1440.png` and `/tmp/ux22-delete-390.png`.

## Completion criteria
- [x] Home edit/delete and named runtime confirmation implemented.
- [x] Final checks pass.
- [ ] Existing private Worker deployment verified.

## Assumptions
- Existing manual-edit authorization also gates explicit manual deletion; no OAuth permission is added. Every actual deletion still requires the user to confirm its named event in the app.

## Remaining risks
- No real account mutation or physical-device test is performed. Recurring events, guest events, events organized by others and read-only calendars remain unavailable for these actions.
- Google Calendar deletion cannot be undone from this site; confirmation states this. An uncertain response requires requery rather than automatic retry.

## External impact and approval
- Development used synthetic owner/provider events and isolated D1 only. No personal event was edited/deleted, no email sent, no AI call, no new permission/cost/resource or migration.
- Delivery uses only the already-authorized dedicated mobile deployment branch and existing private trial Worker. Rollback is the preceding successful Worker version; no schema rollback required.
- No secrets read or stored.

## Follow-up
- Finish final verification and existing private Worker delivery.
