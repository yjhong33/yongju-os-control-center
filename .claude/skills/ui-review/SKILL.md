---
name: ui-review
description: YONGJU OS / Curlio UI direction and review checklist. Use before designing, changing or reviewing any screen, form, sheet or copy in this app (Home, Calendar, Mail, Projects, 30 Days, Weekly, Tasks, Settings), and when the user asks for a design pass, a cleanup, or "more polished" UI.
---

# YONGJU OS UI direction (set by the user, 2026-11-22)

The app is used daily on an iPhone. Every screen should feel like a well-made iOS app: calm, compact, obvious.
Colours and tokens live in `app/components/v2/theme-ios.css` (loaded last); history in `docs/results/IOS-LOOK.md`.

## 1. Copy: say only what the user needs to act

- **No explanatory helper text.** Remove sentences that explain how the app, a sync, a permission, a policy or the
  storage works ("Opens a new tab, return here after consent", "Saved in this browser", "This doesn't create a task",
  "Only … is read", "Each tap fetches 20 more"). If a control needs a sentence to be understood, fix the control.
- **Keep:** errors with their one action (`role="alert"` + Try again / Reconnect), a loading line, a one-line empty
  state, dates/times/counts/status ("Synced 12:17", "Day 17/30", "2/5"), and confirmation text inside a destructive
  dialog.
- Empty states: one short line, no tutorial. Labels: one or two words. No "(optional)" notes; placeholders instead.
- Language: English app UI; the 30 Days screens are Korean (as written). Never mix in internal terms (API, contract,
  server, scope, lease, OAuth) on everyday screens; Settings › Connections may name a service, nothing more.

## 2. Layout: no control alone on a row

- A single checkbox, switch, chip or small button never takes a full row. Put it on the row it belongs to:
  a field's label row (e.g. **All day** on the Title label row), a section header (right side), or beside its pair.
- Pairs share a row: Date | End date, Start | End, Save (wide) | Close.
- Section header = icon tile + title (+ count) on the left, at most one action on the right. No rule under it.
- Lists: rows separated by hairlines inside one card; no card per row unless rows are swipeable.
- Touch targets ≥ 44 px even when the visual is smaller. No sideways page scroll at 360–430 px.

## 3. Visual

- Neutral cards (Light: white on ivory with a hairline ring + faint shadow; Dark: warm charcoal), one pastel hue per
  section on the icon tile, chips, checks and progress: olive/mint = done, sky = schedule/actions, heather/lavender =
  projects, manilla/butter = mail/notes, cactus = this week. **No pink, rose, clay or peach.** No vivid blue/red.
- Type: section titles 15/600, rows 14/400, meta 12–13. One weight step between levels, never two bold items side by side.
- Icons label things (Phosphor duotone in tiles; to-do items get one from their words via `item-icon.tsx`).

## 4. Review checklist (run on every UI change)

1. Grep the changed screens for helper copy (`v2-meta`, `v2-hint`, `v2-30d-hint`, `*-note`) — delete what §1 says to.
2. Find rows holding one control; move the control inline (§2).
3. Screenshot Light and Dark at 390 px (`tests/ios-look.browser.mjs` pattern) and look: alignment, empty space,
   anything that reads pink or hazy, any text that explains instead of labels.
4. Update tests that asserted removed copy; keep assertions on behaviour, not on prose.
