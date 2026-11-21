# CAL-FILL-01 · Full-height calendar + delete on the Calendar page (2026-11-21)

Frontend only (Claude Code). Base: `codex/mobile-deploy` @ `ebd83f1` (the deployed line; `main` has no calendar). No server route,
D1 schema, auth, secret or production setting changed. Not deployed.

## User request

- The calendar is too small to control on a phone; the top area takes too much room. Make the calendar take more of the
  screen (reference: a phone calendar's full-screen month), motion welcome.
- Check whether events can be deleted from the calendar; add it if missing.

## Findings

| Item | Before |
|---|---|
| Phone header (390×844) | 5 stacked rows (title+Event, ‹ Today › + Month/Week/Day, source, status) — month grid started at ~270px, ~32% of the screen |
| Month cells | 64px rows, 1–2 titles (10px, 2 lines); a multi-day event lost its title when the cell filled up and its bar sat in a different line each day |
| Delete | **Not on the Calendar page.** The server (`DELETE /api/calendar/events/:id`, confirm + idempotent op) and Home's event menu already supported it; the Calendar detail said "Deleting … aren't done from this site". |

## Changes (visible)

1. **Compact header** — phones: `[November ▾] [‹ Today ›] [+]` on one row, `[Google | LAM] [Month Week Day]` on the next.
   The healthy "Connected · can add events" line moves into the month chooser; read-only / out-of-date / not-connected
   states stay visible. Below 380px the month name abbreviates ("Nov").
2. **Month chooser** — tapping the period opens a scrollable row of month chips with year markers (fold animation).
3. **Full-height month** — the grid runs edge to edge and fills the screen down to the tab bar (desktop: the window). Row
   height is measured; the number of one-line 11px titles per day follows from it, with "+N" for the rest.
4. **Multi-day bars** — events on two or more days of a week share one lane and draw as one titled bar across those days.
5. **Motion** — month/week/day slides in from the side it came from; while swiping it follows the finger and springs back
   if not committed. All motion is off with reduced motion.
6. **Bottom sheet on phones** — an event / lesson detail or the event form opens as a sheet over the calendar (scrim,
   Escape, drag handle; focus kept inside; can't be dismissed while a save is in flight). Desktop keeps the side panel.
7. **Delete** — Google event detail now has **Delete** next to Edit. It opens the existing confirmation dialog (Cancel is
   focused first, per the calendar contract §5-4), then calls the existing confirmed single-event delete; the detail closes
   and the month reloads. Disabled with the reason for invited, recurring or guest events, or when the connection has no
   delete permission (`status.canDelete`).

## Verification

| Check | Result |
|---|---|
| `pnpm validate:project` | Pass |
| `pnpm typecheck` | Pass |
| `pnpm build` | Pass |
| `pnpm test:all` | 688/688 |
| New `tests/calendar-fill-delete.browser.mjs` (390 dark, 360 light, 1440 dark) | Pass — grid ends ≤40px above the tab bar, compact header, edge to edge, multi-day bar spans 3 days, chooser jumps months, sheet vs side panel, Delete: cancel sends nothing, confirm sends `{confirm:"DELETE_EVENT", intent:"manual_delete", scope:"single", sendUpdates:"none"}` once, permission/organizer reasons |
| `ux16-calendar-week-endtime`, `calendar-edit`, `home-calendar-actions` | Pass (ux16 month-title limit raised 10→11px for the new one-line titles) |
| Design-audit rules on month view + open chooser | No touch-target or font findings from the new UI; remaining contrast items (dimmed out-of-month numbers, "Not connected" badge) are unchanged existing styles |
| `pnpm lint` | Same as base (4 errors, all pre-existing in other files); calendar files clean |

Pre-existing failures, identical on an untouched base worktree (not caused by this change): `ux11-mobile-polish` (Home bar
scroll), `ux11-wiring` / `ux12-integration` (Tasks dialog), `ux12-mobile-width-swipe` (Home top fade),
`ux08-home-calendar-lam-settings` (Home "Overdue"), `ux09-mobile-density` (tab list), `ux18-home-cards-grants` (shell).
`v2-settings-calendar-ui` needs a dev server on :5173 and was not run.

Evidence: `docs/evidence/cal-fill-01/before/`, `docs/evidence/cal-fill-01/after/`.

## Not verified / remaining

- Real Google Calendar data and a real phone (iOS Safari keyboard with the sheet form, `overflow-y: clip` support on old
  Safari < 16 — falls back to bars clipped at the cell edge). All browser checks used mocked Calendar responses.
- Not deployed; deployment follows the normal review → merge → private Worker release.
