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
- Language: Korean by default (Settings › 언어 (영어) switches to English); every string in a t(English, Korean) pair. Never mix in internal terms (API, contract,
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

- Colour mood (user, 2026-11-24, reference "컬리오 홈 화면 리디자인 컨셉"): one dusk family — deep violet (actions, checks,
  today), lavender, cream and a cool mist page; Dark is night indigo, never black. Tokens: Round 7 in `theme-ios.css`.
  Cards are solid on every screen (Light: white on mist with a violet-tinted hairline; Dark: indigo surface). Section
  tiles stay inside the family: violet (habits · done), periwinkle (schedule), heather (projects), cream (mail · notes),
  sage (this week). No pink/rose, no vivid blue/red.
- Home hero: sky + vector landscape (`home/scenery.tsx`) that follows time of day and weather, animated; project
  covers reuse the landscape still. Motion only on Home.
- Font: the system stack everywhere (SF Pro + Apple SD Gothic Neo on iPhone). One exception (user, 2026-11-25): the onboarding is
  set entirely in Gowun Dodum (one font, one weight — hierarchy by size and colour, `font-synthesis: none`), self-hosted
  in `public/fonts/gowun-dodum` via `app/onboarding/fonts.css`, never loaded from a third party.
- Onboarding motion: slow and ordered (eyebrow → title → friendly line written in → content → action, ~2 s), not all at once;
  glass cards float a few px; buttons are soft pills that squish on press, the primary one with a nudging arrow.
- Type: section titles 15/600, rows 14/400, meta 12–13. One weight step between levels, never two bold items side by side.
- Icons label things (Phosphor duotone in tiles; to-do items get one from their words via `item-icon.tsx`).

## 4. Review checklist (run on every UI change)

1. Grep the changed screens for helper copy (`v2-meta`, `v2-hint`, `v2-30d-hint`, `*-note`) — delete what §1 says to.
2. Find rows holding one control; move the control inline (§2).
3. Screenshot Light and Dark at 390 px (`tests/ios-look.browser.mjs` pattern) and look: alignment, empty space,
   anything that reads pink or hazy, any text that explains instead of labels.
4. Run `tests/ui-spacing-audit.browser.mjs` (10 screens × Light/Dark, iPhone safe area): it fails on any control closer
   than 6 px to its card edge or off screen. Add the screen you changed to its page list if it is not there.
5. Run `tests/design-audit.browser.mjs` (10 screens × Light/Dark) and `tests/design-audit-css.test.mjs`: no horizontal
   row flush with the screen edge or scrolled on load (scroll-snap always with scroll-padding), and every focused field
   has an even border and halo (no offset outline, no underline-only field). Add a check there for any new kind of slip.
6. Language: switch Settings › 언어 and look at the screen in Korean — no English sentence left (brand names stay).
7. Update tests that asserted removed copy; keep assertions on behaviour, not on prose.
