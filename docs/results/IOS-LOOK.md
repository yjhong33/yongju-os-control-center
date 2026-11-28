# IOS-LOOK · iPhone-style design pass and mail labels (2026-11-22)

Request: drop over-designed parts, smaller type, iPhone-like fonts/colours (not "Claude design"), better dark/light colours
for 오늘 지킨 일, review gestures for iPhone, and Needs Attention as plain mail (no deleted mail) split by Gmail labels.

| Area | Change |
|---|---|
| Theme | `app/components/v2/theme-ios.css` (loaded last): iOS grouped backgrounds (Light #F2F2F7 + white cards, Dark #000 + #1C1C1E), solid cards (no glass, gradients, glows), one accent (blue #0071E3 / #0A84FF), green only for done, red only for destructive, grey section icons, tighter radii, slightly smaller type. Boot/status-bar colours match. |
| Wordmark | "Yongju Hong" in the system font instead of serif outlines. |
| This week | Quiet one-line card: small grey label + date, theme in 15px text; peach banner and sun removed. |
| 오늘 지킨 일 | Neutral card; only the date pill shows the day (today blue, yesterday orange, earlier grey); grey cells; done = iOS green check. |
| Mail | Status tabs and category chips removed; received mail newest first with tabs All + the user's Gmail labels; swipe actions like iOS Mail (blue Confirm, red Delete). Server: `scope=inbox`, `label=`, summary `labels`, user labels kept at sync. |
| Gestures | Tab-content swipe was already edge-safe; calendar swipe now ignores the 24px screen edges; no text selection / long-press callout on controls; no tap flash or double-tap delay. Dock swipe kept (iOS 26 tab bars slide too). |

Not removed: Home sections (none chosen when asked); the photo mentioned in the request did not arrive.

Verification: `tests/ios-look.browser.mjs` (Light/Dark: background, solid cards, system font, mail label tabs filter),
`tests/gmail-mailbox.test.mjs` (+1), calendar / 30 Days / save-label browser tests pass, `test:all` 711/711, validate /
typecheck / build pass, lint unchanged. Evidence: `docs/evidence/ios-look/`.

## Round 2 (2026-11-22) — soft palette, inbox only

User feedback: cards all monotone; Today rows not separated; type sizes/weights uneven (Today text too large); deleted mail
still shown, show only the Inbox; Confirm/Delete and blue/red too vivid; 30 Days to-do pager floats; 기록/인사이트 bar shakes
when scrolling; dark mode should not be pure black.

- Palette (`app/components/v2/theme-ios.css`): slate-blue accent (#4A6A9C light / #8EA6D0 dark), sage for done, muted brick
  for destructive, sand for missed/deadline; project colours in the same muted family. Dark is graphite #1B1B1D with
  #252528 cards (boot colour and status-bar colour updated in `app/layout.tsx` and the theme setting).
- Two card tints only: sage for 오늘 지킨 일, slate for today's schedule. Type: section titles 15/600, rows 14/400, time 13.
- Today: all-day and timed blocks are cards with hairline separators between rows.
- Mail: Inbox tab (INBOX label, not Trash/Spam) instead of All; the first 20 shown rows are re-checked against Gmail on
  view (`POST /api/gmail/attention/recheck`, 30-min freshness) so deleted/archived mail drops out. Swipe actions are soft
  tinted fills.
- 30 Days: the to-do pager never scrolls vertically or bounces; the 기록/인사이트 bar is no longer sticky.
- Verification: `tests/ios-look.browser.mjs` (colours, Today separators/type, tints, non-sticky tabs, Inbox tab),
  gmail-mailbox/gmail-attention unit tests, test:all 712 pass, validate, typecheck, lint baseline unchanged.

## Round 3 (2026-11-22) — pastel section colours, card depth, no pink

User feedback (iPhone screenshots): avoid pink; Dark 오늘 지킨 일 looks hazy; use pastel colours common in iPhone apps;
Light is all white, give cards depth or colour labels; review as a senior UX designer and a critic, iterate, then deploy.

- Designer pass: cards are neutral (white + soft shadow in Light, graphite + faint top edge in Dark; the hazy
  sage/slate card tints are gone). Colour comes from one pastel hue per section, shown the iOS way: a tinted icon tile
  by the title, plus that section's chips, checks and progress — mint (오늘 지킨 일, 할 일), sky (schedule), lavender
  (projects, records), butter (mail, notes), peach (this week, yesterday). Needs Attention moved from rose to butter;
  destructive colour is terracotta, project "rose" is terracotta — no pink/rose anywhere.
- Critic pass 1: 30 Days used slate for "done" while Home used mint → done is mint everywhere (checks, calendar heat,
  history marks, bars); missed is a light peach mark instead of solid brown boxes; reflection prompts in butter;
  no rule under section titles.
- Critic pass 2: Dark heat cells looked muddy and the miss mark vanished → alpha-based mint heat and a stronger peach
  mark; Mail Confirm means "handled" so it is mint, Delete terracotta (both soft fills).
- Verification: `tests/ios-look.browser.mjs` (plain cards, distinct pastel tiles, Light card shadow, swipe fills not
  vivid blue/red, Today separators/type, Inbox tab, non-sticky 30 Days tabs) with screenshots in Light/Dark; test:all
  712 pass; validate, typecheck; lint baseline unchanged; 30 Days manage, calendar, save label and dock browser tests.

## Round 4 (2026-11-22) — warm neutrals, icons as labels, mail sync

User feedback: still a hazy whitish grey (avoid it; Claude's UI colours are a fine reference); use more varied icons
as labels; Needs Attention doesn't sync; the Daily label is missing.

- Warm, solid neutrals: Light cream #F5F4EF page with white cards and a warm shadow; Dark charcoal #1F1E1C with
  #292826 cards; no white-alpha overlays or light top edges (they read as haze). Boot and status-bar colours match.
- Icons: every to-do item (Home and 30 Days) shows an icon picked from its words (`item-icon.tsx`: 기상→alarm,
  물 마시기→drop, 손톱→hand, 눕지→bed, 운동→barbell, 회고→note, 코딩→code, 릴스/영상→film, 독서→book …, else
  sparkle); This week has a peach compass tile; mail tabs show Inbox / tag icons.
- Mail: sync stays within the Workers subrequest budget; label tabs list every Gmail label with mail and read the label
  from Gmail when opened, so labels that skip the Inbox (Daily) work. See `docs/contracts/needs-attention-mailbox.md`.

## Round 5 (2026-11-22) — Light palette without pink, Dark mode switch

User feedback: Light needs another palette, no pink (Dark is good); Settings' "Midnight" option and its sample palette
don't match the current colours — a dark mode on/off toggle is enough.

- Light: cool mist grey page #F1F3F5, white cards with a soft shadow, cool greys for text and lines. Peach is not used in
  Light: This week is ocean teal, yesterday butter, misses a neutral sand (own `--miss-*` tokens, Dark keeps peach),
  destructive a brick orange on a neutral fill. Boot and status-bar colours match. Dark unchanged.
- Settings › Display: one iOS-style "Dark mode" switch (role=switch) instead of the Midnight/Light swatches; leftover
  navy translucent sticky bars (Settings, project tabs, Personal OS) use the page colour.
- Verification: `tests/ios-look.browser.mjs` (light background, switch state and flip both ways, no swatches); test:all
  715 pass; validate, typecheck; lint baseline unchanged.

## Round 6 (2026-11-22) — Claude-like Light, no peach

User feedback: peach still reads pink; make Light like Claude's light mode with other colours.

- Light: ivory page #FAF9F5, white cards edged by a hairline ring and faint shadow, warm slate text (#141413 /
  #3D3D3A / #6F6E69). Accents from the same family minus the pink-leaning clay/fig: olive (done), sky (schedule and
  actions), heather (projects), manilla (mail, notes, yesterday), cactus (this week); misses are oat.
- Dark keeps its neutrals; peach is replaced by cactus (this week), manilla (yesterday), oat (misses) and an ochre
  destructive. Boot and status-bar colours match.
- Verification: `tests/ios-look.browser.mjs` light background rgb(250, 249, 245); test:all; validate; typecheck; lint
  baseline unchanged.

## Event editor (2026-11-22)

User request: remove the e-mail (Calendar account), Location and Notes fields; put Date and End date on one row like
Start and End.

- `event-editor.tsx`: no Calendar select or "Google · Primary" line, no Location or Notes. New events go to the default
  writable calendar (as before when only one exists); editing keeps the event's calendar, location and notes unchanged
  (still carried in the form, so saving never wipes them). Permission errors still show.
- Date | End date and Start | End are two-column rows (`.v2-ev-pair`); Save (wide) and Close sit side by side in both
  themes, no glow.
- Verification: `tests/ios-look.browser.mjs` (no Location/Notes/Calendar, Date and End date on one row, no sideways
  scroll, Light and Dark), `tests/ux16-calendar-week-endtime.browser.mjs`, calendar-fill-delete; test:all 715 pass.

## Round 8 (2026-11-22) — UI direction as a skill, helper copy removed, compact rows

User request: explanatory sentences aren't needed (dates are); a single control (All day) shouldn't take a row; set
this as the app's design direction and review the whole app.

- Direction recorded as the project skill `.claude/skills/ui-review/SKILL.md` (copy rules, compact layout rules,
  palette, review checklist); `CLAUDE.md` and `docs/design/DESIGN_SYSTEM.md` point to it.
- Helper copy removed or cut to a status word across Home, Mail, Calendar, Weekly, Projects (LAM, grants, mail,
  forms), 30 Days, Personal OS, Library, Search and Settings (~70 places): consent/OAuth notes, sync and storage
  explanations, "Saved in this browser", provenance badges ("Written by you"/"Source unconfirmed"), policy notes.
  Kept: errors with their action, loading lines, one-line empty states, dates/counts/status, destructive confirms,
  the Open-Meteo attribution (licence).
- Compact rows: event editor All day on the Title label row; Weekly ‹ range › on one row (was three rows);
  Settings › Connections icon · name · status on one row; duplicate section headings under Settings tabs hidden
  visually (kept for screen readers).
- Verification: test:all 715 pass; validate, typecheck, lint baseline; browser: ios-look (event editor All day on
  the Title row), calendar-fill-delete, ux16 calendar end time, thirty-days-manage (updated copy), save-label-light,
  dock-fixed-ios. `home-weekly-concept.browser.mjs` fails at its error-state step since the Home bootstrap
  (2026-11-20) serves the weekly card — pre-existing, unrelated to this change.

## Round 7 — Curlio mood (2026-11-24)

Request: unify colours and type with the "컬리오 홈 화면 리디자인 컨셉" reference; animated, weather-linked Home sky with
mountains and a city; scenic project headers; Korean tabs; Settings › 화면 모드 낮/밤, 언어 (영어), 움직임 › 동작 줄이기.

| Area | Change |
| --- | --- |
| Tokens | Violet / lavender / cream / mist (Light), night indigo (Dark) — `theme-ios.css` Round 7. |
| Type | System font stack everywhere (onboarding's Noto/serif and the calendar serif watermark removed). |
| Home | Hero sky + vector landscape (`home/scenery.tsx`): 4 periods × clear/cloud/rain/storm/snow/fog, CSS motion, still under Reduce motion. Home cards solid like every screen. |
| Projects | Still landscape cover behind the title row, mood per project (`project/project-cover.tsx`). |

Verification: `tests/ios-look.browser.mjs`, `tests/home-redesign.browser.mjs`, `tests/home-weekly-concept.browser.mjs`, `tests/settings-preferences.browser.mjs`.

## Round 8 — points of colour, covers, Home top (2026-11-24)

| Area | Change |
| --- | --- |
| Accents | Sunrise gold for Day N and streaks; violet → apricot progress; livelier section tiles; a colour per to-do icon by topic. |
| Home | No app name; date and weather as two small lines in the top bar; round profile photo beside the greeting; greetings by hour (6 slots × 3, Korean/English). 오늘 지킨 일 title opens 30 Days. |
| Covers | Painted still landscape (morning, day, sunset, night by the hour; framing per project) on projects and 30 Days. |
| 내 정보 | 화면 모드 낮/밤, 글자 크기 기본/크게, 언어 (영어), 동작 줄이기 — out of 전체 설정. |

## Round 9 — Home sky in Dark by day (2026-11-28)

| Area | Change |
| --- | --- |
| Home (Dark) | User screenshot at 14:17: "in dark mode the daytime screen looks like night". Dark no longer dims the Light sky (`brightness(.66) saturate(.92)` made morning, day and evening the same grey dusk as night); it has its own deeper palette per period — blue by day, periwinkle in the morning, violet in the evening — running into the dark page. White text ≥ 3:1 on the sky's top. Night unchanged; snow land stays light by day. Status-bar colour follows (`home-hero.tsx`). |

Verification: `tests/home-redesign.browser.mjs`, `tests/design-audit.browser.mjs`, `tests/ui-spacing-audit.browser.mjs`; before/after captured at 390 px Dark, day.
