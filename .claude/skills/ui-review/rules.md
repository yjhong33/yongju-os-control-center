# YONGJU OS / 30 Days — polish rules (from the user's own requests)

Every rule below came from something the user had to point out on their phone. They are small, but each one is the
kind of slip that makes a daily app feel careless. Apply them to every change **and sweep the whole app for the same
class of slip** when one is found — the user asked for that every time ("전체적으로 검토해줘", "이런 잔잔바리 실수는 없도록").
IDs are stable; cite them in commits ("fixes L3"). Rules marked ⚙ are checked by a test.

## C — Copy and language

- **C1 No explanations.** Labels, not sentences. No text that explains how the app, sync, storage or a calculation
  works ("날씨 계산 방식", "Opens a new tab…"). If a control needs a sentence, redesign the control.
- **C2 Korean edition is Korean everywhere** ⚙ P2. Every visible string — menus (⋯), sheets, dialogs, errors, toasts,
  sync chips, empty states, first-run cards — is a `t(English, Korean)` pair. Names stay as they are (Google, Gmail,
  30 Days, Day N). Check by opening the menus/sheets, not only the page. (2026-11-29: "Edit event / Delete…" in Korean.)
- **C3 Prefer universal tokens** over two translations when a short code reads in both languages: `W49`, `Day 19/30`,
  `2/5`. (2026-11-29)
- **C4 No word twice in one view** ("30 days … 30일"), no duplicate controls (two + buttons on one screen).
- **C9 Plain words over jargon**: say what a number means to a person ("체득 정도 42%", "성공까지 17번"), not a model
  term ("습관 강도", "0 → 42 → 80"). Units always shown. (2026-11-30)
- **C5 Warm voice.** The app is a mentor beside the person: greetings and lines are gentle, specific to the hour, the
  weekday and the sky; never curt ("푹 쉬어요" alone). Greeting = small name line + one mood line (≤ 2 lines). The name is
  exactly what the person set in their profile.
- **C6 Say what a tap does when it is not obvious** — with a small chip ("눌러서 현황 보기"), never a paragraph.
- **C7 Charts say what their axes are** (short axis labels or unit words); weekday stats show weekday names.
- **C8 No statistic without enough data**: weekday patterns need ≥ 14 days; nothing "by weekday" after day 1; a
  caveat line only when the data is thin.

## L — Layout and spacing

- **L1 Nothing touches an edge** ⚙ (ui-spacing-audit). Equal insets on both sides of a corner control; equal gaps between
  repeated items. (2026-11-25)
- **L2 Same thing, same structure.** Section titles are either all inside or all outside their cards on a screen (Home:
  outside). Equal-count grids use equal cell sizes and gaps (30/60/90-day grids: 10/20/30 per row × 3; no uneven gaps).
- **L3 Affordances sit at the end of their line**: a › chevron is at the far right, vertically centred on the first
  line, never wrapped under a number. ⋮/⋯ sits in the same spot on every tile.
- **L4 One control never takes a row alone**; pairs share a row (Date | End, Save | Cancel).
- **L5 No overlaps.** Decorations (week numbers, badges, pins) are placed where data can never collide with them, or the
  data makes room (calendar first cell gives up a title line for `W49`; badge pins sit outside the text box).
- **L6 Long labels**: one line; in tiles they scroll as a marquee, in lists they end with an ellipsis. Never grow a tile.
- **L7 Space follows content.** When text hides (collapsed dock), its space goes with it; sheets and editors have the
  same top padding as every other sheet; nothing leaves a blank band.
- **L8 Merge duplicates.** Two blocks showing the same numbers become one (report + 항목별 달성률 → one list in the
  report's place).
- **L12 Layers meet on purpose.** Where a mood area (Home's sky) meets the working area, the working area is a sheet
  that rises over it (rounded top, soft upward shadow) — never a colour seam or a long smear. (2026-11-30)
- **L10 Popups are sized to their content.** ⋯/⋮/+ menus: as wide as their words (≥ 148 px), 42 px rows, 14 px labels,
  bare icons (no 30 px tiles), 14 px radius. Sheets: 17 px title, 12 px rhythm, 44 px actions. Nothing in a popup is big
  "because there is room". (2026-11-30)
- **L11 No action that leads to where you are**: a menu drops the item for the current screen (no 현황 보기 on 현황).
- **L9 Touch targets ≥ 44 px; no sideways scroll at 320–430 px; no pinch-zoom of the app shell (Android).**

## V — Colour and visuals

- **V1 One palette, one meaning per colour** ⚙ P1. Light: dusk family (Round 7); Dark: charcoal page and cards (2026-11-30)
  with the same accents, and Home's sky dimmed per time and weather to meet it (a clear morning stays bright and whitish).
  `theme-ios.css`: violet = action, selection,
  check; sunrise gold = numbers worth noticing (Day N, streaks); rose = destructive only; Sunday/holidays red, Saturday
  blue in calendars. No neutral greys or warm browns left from earlier rounds (2026-11-29: the sheet was #292826).
- **V2 Real data keeps its real colour** (an event shows its Google calendar's colour).
- **V3 No boxes that don't belong** ⚙ P3. Inline text typed in place (week theme) draws no field box or focus rectangle;
  the container responds instead. A sheet's or dialog's title that receives focus on open draws no box either. Quotes/mentor lines are bare text, no card.
- **V4 Translucent over decoration**: today's cell, chips over the month watermark — never an opaque block hiding it.
- **V5 Dark mode is always the night scene; the moon tells the time** (2026-11-30, supersedes "Dark ≠ night"). By day a large,
  bright moon and the lightest moonlit sky; morning a lower, softer moon; evening smaller, windows on; night a small glow,
  deepest sky, most stars. Light mode follows the real sky (night must look like night, morning bright).
- **V6 Marks on plain grounds**: logo, app icon and splash use the lavender mark, never a black tile; Android shows no
  extra splash.
- **V8 Nothing drawn over the status bar.** No top blur or fade layer when scrolling — content simply scrolls under
  the status bar (2026-11-30: a grey fog band, then a glass blur, then "상단 블러기능 삭제해줘").
- **V9 Selected states are in the palette too**: segments, toggles and chips use violet-tinted fills in both themes
  (2026-11-30: Dark's selected 낮/밤 segment was a brown left from Round 5). Check controls below the fold, not only the
  first screen.
- **V7 Destructive looks destructive**: confirm dialog's main button in the danger style (solid rose in Light, tinted rose
  well in Dark), Cancel focused first; the sheet's 삭제 in rose text.

## I — Interaction

- **I1 Every tap answers at once, and fast repeated taps all count** (latest wanted state wins; a save loop, never
  "ignore while pending").
- **I2 Back returns to exactly where the person was** — same tab, same scroll, first frame; every non-root screen has a
  top-left back.
- **I3 Gestures don't fight the page**: drag handles don't scroll the page on iPhone; long-press drag to reorder lists
  and cards; swipe for previous/next period or view.
- **I4 Nothing optional gates a feature**: the calendar and events work without Google; Google only adds.
- **I5 Rare actions hide in ⋯** (rename, archive, delete); frequent actions are one tap.
- **I7 Rewards are given once.** A badge, once earned, stays earned and is announced only the first time — even if
  its condition lapses and returns (a calendar reconnecting, a new challenge). (2026-11-30)
- **I6 Weather and place stay fresh**: city-level label, refreshed on open and hourly.

## S — Stability and speed

- **S1 No layout shift** ⚙ P4. Reserve the height of anything that loads later (badges, avatar pins, counts); remember
  the last height; never push content down after paint.
- **S2 Load ahead.** Warm the next likely screen (dock idle warm-up, pointer-down prefetch, tab memory ≤ 5 min) so it
  opens with content, not a skeleton.
- **S3 Text doesn't change under the reader**: a headline chosen from late data (weather) uses the last known value
  and stays fixed.
- **S4 No flicker** on launch or splash; Home's top blur appears only once scrolled.

## M — Motion

- **M1 Motion with purpose**: Home sky (time/weather) animates; other screens are still. Small rewards play once
  (corner fold on check, badge pop, bar fill). Everything honours Reduce motion.
- **M2 Onboarding is slow and ordered**, soft and friendly (floating cards, squishy pill buttons), always light theme.

## W — How to work (so the user doesn't have to point)

1. Before calling UI work done, look at it the way the user does: iPhone width 390 **and** 430, Light **and** Dark,
   Korean, with **realistic dense data** (long labels, many events, empty and full states, low and high rates) — and
   open the menus, sheets and dialogs on that screen.
2. Run the audits: `tests/ui-polish-audit.browser.mjs` (P1–P4), `tests/ui-spacing-audit.browser.mjs`,
   `tests/design-audit.browser.mjs`. When a new class of slip is reported, add a check for it to ui-polish-audit.
   The same audits run in GitHub Actions on every push to the deploy and claude/** branches
   (`.github/workflows/ui-polish-audit.yml`, no secrets, reports without blocking a deploy): check its result after a
   deploy, including after Codex pushes.
3. When the user reports one instance, find every other instance of the same class before replying.
4. Record each new rule here with its date and the user's words, in the right section.
