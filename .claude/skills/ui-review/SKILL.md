---
name: ui-review
description: YONGJU OS / 30 Days UI direction, the user's polish rules and the review/audit routine. Use before designing, changing or reviewing any screen, form, sheet, menu, dialog or copy in this app (Home, Calendar, Mail, Projects, 30 Days, Weekly, Profile, Settings, onboarding), for any CSS or colour change, and when the user asks for a design pass, a cleanup, or "more polished" UI. Also use after any UI change, before reporting it done, to find small slips the user would otherwise have to point out.
---

# YONGJU OS UI direction (set by the user, 2026-11-22; polish rules 2026-11-30)

The app is used daily on an iPhone. Every screen should feel like a well-made iOS app: calm, compact, obvious — and
like a mentor beside the person: warm, never careless.
Current tokens and spacing live in `app/components/v2/landscape-design.css`, loaded after the legacy `theme-ios.css`; current direction is in `docs/design/LANDSCAPE_DESIGN.md`.

**Read [`rules.md`](rules.md) before any UI work.** It holds every polish rule the user has had to ask for (copy,
layout, colour, interaction, stability, motion) with stable IDs, and how to work so the user never has to point at
the same kind of slip twice. The basics below are the summary; `rules.md` wins where they differ.

**Definition of done for UI work** (user, 2026-11-30: "find and fix these yourself, even when I don't look"):
1. Look at the change at 320/390/430 px, dark only, in Korean and English, with dense realistic data, menus/sheets open.
2. `tests/ui-polish-audit.browser.mjs` passes (palette leftovers, English in Korean, boxed inline fields, layout shift),
   with `tests/ui-spacing-audit.browser.mjs` and `tests/design-audit.browser.mjs`.
3. Any slip found is fixed everywhere it occurs, not only where it was seen; a new kind of slip gets a check in the
   polish audit and a line in `rules.md`.

## 1. Copy: say only what the user needs to act

- **No explanatory helper text.** Remove sentences that explain how the app, a sync, a permission, a policy or the
  storage works ("Opens a new tab, return here after consent", "Saved in this browser", "This doesn't create a task",
  "Only … is read", "Each tap fetches 20 more"). If a control needs a sentence to be understood, fix the control.
- **Keep:** errors with their one action (`role="alert"` + Try again / Reconnect), a loading line, a one-line empty
  state, dates/times/counts/status ("Synced 12:17", "Day 17/30", "2/5"), and confirmation text inside a destructive
  dialog.
- Empty states: one short line, no tutorial. Labels: one or two words. No "(optional)" notes; placeholders instead.
- Language: Korean by default (Settings › 언어 (영어) switches to English); every string in a t(English, Korean) pair —
  including ⋯ menus, sheets, dialogs, toasts and errors (rules C2/C3). Never mix in internal terms (API, contract,
  server, scope, lease, OAuth) on everyday screens; Settings › Connections may name a service, nothing more.

## 2. Layout: no control alone on a row

- A single checkbox, switch, chip or small button never takes a full row. Put it on the row it belongs to:
  a field's label row (e.g. **All day** on the Title label row), a section header (right side), or beside its pair.
- Pairs share a row: Date | End date, Start | End, Save (wide) | Close.
- Section header = icon tile + title (+ count) on the left, at most one action on the right. No rule under it.
- Lists: rows separated by hairlines inside one card; no card per row unless rows are swipeable.
- Touch targets ≥ 44 px even when the visual is smaller. No sideways page scroll at 360–430 px.
- Spacing (user, 2026-11-25: "a button touches the cover's edge"): nothing visible sits flush with the edge of the card,
  cover or sheet it is in. Corner controls (⋯, close ✕) keep the same inset from both edges — 12 px on covers and cards,
  matching the card's padding. Check any negative margin (`margin: -6px -10px …`) a control inherits when it is moved
  into a new container: it cancels `top/right` offsets.

## 3. Visual

- Current design direction (owner, 2026-12-01): see `docs/design/LANDSCAPE_DESIGN.md`. Oura-inspired continuous scenic backgrounds, graphs directly on the backdrop, restrained mineral teal/mint/blue/lavender, selective translucent surfaces and capsules. Earlier all-solid-card and sheet-lip rules are superseded. Editing overlays stay legible and distinct.
- Home's locally hosted, generated alpine landscape fades into the page; project covers keep their identity and flow into summaries. Weather layers remain; no decorative status-bar overlay.
- Fonts: platform sans for body/data/Korean. English hero headlines use locally hosted, OFL Instrument Serif (owner's “Go get ’em” reference). Onboarding retains Gowun Dodum. Do not use a display serif for controls or axes.
- Onboarding motion: slow and ordered (eyebrow → title → friendly line written in → content → action, ~2 s), not all at once;
  glass cards float a few px; buttons are soft pills that squish on press, the primary one with a nudging arrow.
- Type: section titles 15/500, rows 14/400, meta 11–13. One weight step between levels, never two bold items side by side.
- Icons label things (Phosphor duotone in tiles; to-do items get one from their words via `item-icon.tsx`).

## 4. Review checklist (run on every UI change)

1. Grep the changed screens for helper copy (`v2-meta`, `v2-hint`, `v2-30d-hint`, `*-note`) — delete what §1 says to.
2. Find rows holding one control; move the control inline (§2).
3. Screenshot dark at 390 and 430 px (including retired Light/Auto device choices) (`tests/ios-look.browser.mjs` pattern) and look: alignment, empty space,
   anything that reads pink or hazy, any text that explains instead of labels.
4. Run `tests/ui-spacing-audit.browser.mjs` (10 screens × Light/Dark, iPhone safe area): it fails on any control closer
   than 6 px to its card edge or off screen. Add the screen you changed to its page list if it is not there.
5. Run `tests/design-audit.browser.mjs` (10 screens × Light/Dark) and `tests/design-audit-css.test.mjs`: no horizontal
   row flush with the screen edge or scrolled on load (scroll-snap always with scroll-padding), and every focused field
   has an even border and halo (no offset outline, no underline-only field). Add a check there for any new kind of slip.
6. Language: switch Settings › 언어 and look at the screen in Korean — no English sentence left (brand names stay).
7. Update tests that asserted removed copy; keep assertions on behaviour, not on prose.
8. Run `tests/ui-polish-audit.browser.mjs` (rules P1–P4 in `rules.md`) and walk `rules.md` §W for the changed screens.

Owner update 2026-12-01: dark only, no appearance picker or automatic switching, including startup/onboarding/guest pages. Home photo is independently positioned below the upper-right actions. Korean and English mood lines fit one complete centered line; shorten copy rather than truncate it. Add subtle 20/40/60/80 arc-length dots. Compact excessive working gaps while preserving 44px targets.

Owner revision 2026-12-03: Home greetings now prioritize current weather/time and a complete gentle sentence, naturally wrapping without clipping. This supersedes the earlier one-line mood requirement; follow rules C10/L34/L35. Insight topics share one top-aligned popup and high translucent grip header.

Latest owner revision 2026-12-03: Home headline is one complete line again: weather only OR warm encouragement, date-stable random selection with disruptive-weather priority. Supersedes the earlier same-day wrapping exception.
