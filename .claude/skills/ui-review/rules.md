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
- **C9 Plain words over jargon**: say what a number means to a person ("습관 지수 42점", "이번 기간 최대 24/30"), not a model
  term ("습관 강도", "0 → 42 → 80"). Units always shown. (2026-11-30)
- **C5 Warm voice.** The app is a mentor beside the person: greetings and lines are gentle, either weather only or warm encouragement only, selected by date, on one complete line (2026-12-03 latest revision); never curt ("푹 쉬어요" alone). Greeting = small centered name + complete centered greeting. The photo sits independently at the upper right (2026-12-01). The name is
  exactly what the person set in their profile.
- **C6 Say what a tap does when it is not obvious** — with a small chip ("눌러서 현황 보기"), never a paragraph.
- **C7 Charts say what their axes are** (short axis labels or unit words); weekday stats show weekday names.
- **C8 No statistic without enough data**: weekday patterns need ≥ 14 days; nothing "by weekday" after day 1; a
  caveat line only when the data is thin.

- **C10 One Home greeting, one line** (2026-12-03 latest owner revision): choose either actual weather OR a warm thought for the local date, never concatenate both. Prioritize rain/snow/storm/fog; unknown weather uses encouragement. Complete centered one-line ko/en copy at 320px/Large, no wrapping, ellipsis, clipping, marquee or shrinking to hide long copy.

- **C11 Uppercase durations** (2026-12-01): `30D`, calendar/fixed `3M`, `6M`, `1Y`; arbitrary exact periods retain `37D`/`72D` rather than misrepresenting them as months.

- **C12 Concrete conditional forecast** (2026-12-01): say “남은 N회 다 지키면 X점” / “Keep all N remaining: X pts”, with the actual available dates and weighted score. No vague “기간 내 최대” or repeated upper-bound helper below the curve.

## L — Layout and spacing

- **L1 Nothing touches an edge** ⚙ (ui-spacing-audit). Equal insets on both sides of a corner control; equal gaps between
  repeated items. (2026-11-25)
- **L2 Same thing, same structure.** Section titles are either all inside or all outside their cards on a screen (Home:
  outside). Equal-count grids use equal cell sizes and gaps. Compact cards normalize to 10×3; detailed calendars retain actual dates (2026-12-01).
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
- **L12 A scene flows into its content** (2026-12-01, supersedes the rounded-sheet boundary). Background and charts form one scene; fade into the exact page token. No card edge, hard seam or sheet lip between Home scenery and the working content. Keep real content groups readable.
- **L10 Popups are sized to their content.** ⋯/⋮/+ menus: as wide as their words (≥ 148 px), 42 px rows, 14 px labels,
  bare icons (no 30 px tiles), 14 px radius. Sheets: 17 px title, 12 px rhythm, 44 px actions. Nothing in a popup is big
  "because there is room". (2026-11-30)
- **L11 No action that leads to where you are**: a menu drops the item for the current screen (no 현황 보기 on 현황).
- **L9 Touch targets ≥ 44 px; no sideways scroll at 320–430 px; no pinch-zoom of the app shell (Android).**

- **L13 Compact working rhythm** (2026-12-01): Home theme-to-checklist gap ≤30px on phones; working groups generally 8–16px apart. Preserve photo/chart composition and 44px hit areas.

- **L14 Short headings never wrap** (2026-12-01): Today, Needs Attention and peer section names stay together beside counts/actions. Long Home prose prefers sentence boundaries after punctuation; keep complete, unclipped greeting copy. ⚙ P5
- **L15 Shared compact card anatomy** (2026-12-01): same icon/period row, full-width title, 8px gap and 10×3 progress geometry across habit/goal Home and Projects cards. Dock labels keep a visible gap below icons. ⚙ P5

- **L16 Home composition** (2026-12-02 owner revision): pre-a913fdd spacing is restored; do not force the earlier dense first-screen budget. Keep the title clipping fix. Center the weekly thought and its label independently of the edit icon; retain an unframed line and real editing. ⚙ P5
- **L17 Stable reflection surface** (2026-12-02): no date/weekday/Day strip or bottom dots row in Home checks. Swipe and keyboard paging plus a compact header reflection toggle retain access. Task/reflection pages share the same card height; the reflection title is top-centered and the field stays transparent on focus, scrolling long text inside. ⚙ P5 and home-first-screen.browser.mjs

- **L18 Direct habit growth** (2026-12-02): habit detail opens directly on its growth index without the dedicated calendar tab, pager or dots. Slightly soften only the tree backdrop for readability. Lift Home checks 8px by reducing hero bottom padding.

- **L19 Full-width project surfaces** (2026-12-02): use shared page gutters and one full-width card per row; project summaries read status → next task → resources. Habit and goal current cells share the same inset border and pulse. Load active habit summaries in parallel with the list, without per-card serial reads.
- **L20 Readable suggestions** (2026-12-02): no habit rule-pinning action or pinned block; suggestions emphasize an actionable phrase and their existing evidence. Home supplies the font/body/meta scale. Blur only the painted scene, never a backdrop covering dock or text; no bottom haze layer.

- **L21 Discovery before inventory** (2026-12-02): insights lead with one closed-record finding and exact comparison counts/dates. Long habit/history lists disclose below it. Immersive story and forecast surfaces bleed to the mobile viewport; text/controls retain 24px insets. Check painted clipping ancestors, not just element dimensions. Keep existing Home and habit growth illustrations.
- **L22 Gesture ownership** (2026-12-02): free screen space shares the dock order; local pagers/charts/calendars, controls, input, selected text, multi-touch, modals and browser-edge gestures take precedence. Vertical scrolling stays native. Short arrivals and disclosures honor both system and app Reduce Motion.

## V — Colour and visuals

- **V1 One palette, one meaning per colour** ⚙ P1 (2026-12-01): mineral teal/charcoal and muted mint for primary/progress, blue forecast, lavender supporting accents, soft gold milestones. Dark only uses deep blue-green surfaces (2026-12-01). Rose remains destructive. Source calendar colours retain their original meaning. See `docs/design/LANDSCAPE_DESIGN.md`.
- **V2 Real data keeps its real colour** (an event shows its Google calendar's colour).
- **V3 No boxes that don't belong** ⚙ P3. Inline text typed in place (week theme) draws no field box or focus rectangle;
  the container responds instead. A sheet's or dialog's title that receives focus on open draws no box either. Quotes/mentor lines are bare text, no card.
- **V4 Translucent over decoration**: today's cell, chips over the month watermark — never an opaque block hiding it.
- **V5 Landscape mode** (2026-12-01, supersedes the illustrated moon clock): the mountain scene stays dark; no Day/Auto choice or sunset-driven theme switch. Weather effects remain. Scenery and data share a backdrop, while semantic checks and calendar dates stay readable.
- **V6 App icon = Home gauge over the ridge** (2026-12-04 owner choice "B", supersedes the lavender tile): favicon, header
  icon, installed-app/maskable PNGs and Android splash share `public/favicon.svg` artwork — alpine dusk sky, two mineral
  ridges, mint→white 72% arc with a faint remainder and a glowing head dot. Sign-in landing uses the bare gauge mark in white on
  the dusk ground; the start screen is a bright, fresh morning sky (owner: "상쾌하게 시작") with deep-teal mark and ink; `30 DAYS` wordmark is light (300) capitals, lightly tracked (~0.08em; owner 2026-12-04: wide spacing felt loose). Never a black or violet tile.
- **V8 Nothing drawn over the status bar.** No top blur or fade layer when scrolling — content simply scrolls under
  the status bar (2026-11-30: a grey fog band, then a glass blur, then "상단 블러기능 삭제해줘").
- **V9 Selected states are in the palette too**: segments, toggles and chips use violet-tinted fills in both themes
  (2026-11-30: Dark's selected 낮/밤 segment was a brown left from Round 5). Check controls below the fold, not only the
  first screen.
- **V7 Destructive looks destructive**: confirm dialog's main button in the danger style (solid rose in Light, tinted rose
  well in Dark), Cancel focused first; the sheet's 삭제 in rose text.

- **V10 Editorial hierarchy and quiet controls** (2026-12-01, Oura reference): bare header glyphs with 44px targets, translucent capsule controls, light 48–62px hero metrics, selective English display serif. Charts sit on scenery or the page; actual lines remain distinct from conditional forecasts. Follow reduced motion and reduced transparency.

- **V11 Dark only** (2026-12-01): no Day/Auto picker, persisted mode choice, sunset listener or onboarding light override. Retired stored settings and OS light preference cannot change the app appearance. Gauge dots indicate actual path-length percentages 20/40/60/80.

- **V12 One growth language** (2026-12-01): seed 0–19, sprout 20–39, flower 40–59, fruit 60–79, roots 80–100; use the same thresholds in model, graph and milestones. Habit and Home gauges share the same path/viewBox/arc marks — since 2026-12-08 a 200° circular arc (`lib/ui/gauge-arc.mjs`, r 115) — between the old wide flat-topped dome and a tight 220° dial the owner found too narrow; 0/100 sit beside its ends. Actual history is a continuous solid line at every width; only the future is dotted (avoid normalized draw-dashes with non-scaling strokes). Habit insights have a local tree scene; Home retains mountains. ⚙ P5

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
- **S3 Fresh contextual copy** (2026-12-03 revision): cached weather fills only pending reads; fresh weather and hourly time slots refresh the greeting. Keep selection stable within that context.
- **S4 No flicker** on launch or splash; Home's top blur appears only once scrolled.

## M — Motion

- **M1 Rich motion by default** (2026-12-02 owner correction, supersedes static other screens): restore expressive screen/tab arrivals, scroll-triggered card reveals, gauge and continuous-history reveals, live point breathing and tactile press/check feedback across the app. Only explicit app/system Reduce Motion suppresses movement. No broad haze, layout shift or repeated rewards.
- **M2 Onboarding is slow and ordered**, soft and friendly (floating cards, squishy pill buttons), dark like the app (2026-12-01).
- **M4 Editorial arrivals** (2026-12-04 owner, Oura "Blood Pressure Signals" reference: "smooth, varied, especially how
  things appear — apply it everywhere"): `editorial-motion.tsx/.css`. Each reading block (hero, page head, cover, card,
  sheet, tab rail) waits for the same lower arrival line, then plays once in order: eyebrow/date → headline (soft top-down
  sweep, blur to sharp) → figures counting up → body → actions; chip/tab rows glide in from the right; whole to-do cells
  rise together; the rose horizon rises and glows; Home/teaser scenery settles from a closer, softer view. Never animate
  charts (`[data-scroll-reveal]` stays SurfaceMotion's), inputs being edited, or layout; never rewind; Reduce Motion
  shows everything at once. New screens get this for free by using the existing block classes.

## W — How to work (so the user doesn't have to point)

1. Before calling UI work done, look at it the way the user does: iPhone width 320/390/430, dark only (also with retired Light/Auto settings),
   Korean and English, with **realistic dense data** (long labels, many events, empty and full states, low and high rates) — and
   open the menus, sheets and dialogs on that screen.
2. Run the audits: `tests/ui-polish-audit.browser.mjs` (P1–P4), `tests/ui-spacing-audit.browser.mjs`,
   `tests/design-audit.browser.mjs`. When a new class of slip is reported, add a check for it to ui-polish-audit.
   The same audits run in GitHub Actions on every push to the deploy and claude/** branches
   (`.github/workflows/ui-polish-audit.yml`, no secrets, reports without blocking a deploy): check its result after a
   deploy, including after Codex pushes.
3. When the user reports one instance, find every other instance of the same class before replying.
4. Record each new rule here with its date and the user's words, in the right section.

P5 in `ui-polish-audit.browser.mjs` protects bare 44px header symbols, the continuous Home scene and unboxed growth graphs. `tests/landscape-design.browser.mjs` additionally checks the hero metric against real checkbox changes and captures both themes and English.

- **L23 Half gutters / Home grid** (2026-12-02 owner correction): use shared 8px mobile / 18px desktop page gutters with safe-area maxima and synchronized bleed offsets. Home project cards return to two columns; Projects stays a full-width list. Card inner controls retain safe insets. Saved-colour mineral gradients share one anatomy. Owner clarification: lower-right percentages mean calendar period elapsed for both habit and goal cards, with the inclusive day fraction (10/30 = 33%); task completion stays in its own counts. No period means unknown, not a task-derived fallback.
- **L24 One selected record date** (2026-12-02): actual today is a subtle date marker, never a second selection. Calendar selection, loaded checklist/reflection and URL follow the last tap; late loads/save refreshes for another day cannot override them. Disable old-day writes during an uncached switch.
- **L25 Chapter bookmarks / record waves** (2026-12-02): remove duplicate period sticks from the challenge header, keep Home/project cells. Records / Insights hang directly under the landscape title as two bookmarks. The dark blue grain/wave lead depicts actual closed daily completion with unknown dates left as gaps and concrete comparison counts.
- **L26 Preview → focused chapter** (2026-12-02): below the main insight, avoid a long stack of all analysis. Use a sideways topic collection with representative real graphs, short concrete copy, visible next-card affordance and 44px arrow/keyboard alternatives. Open only the chosen details in an accessible native modal; preserve Back/Escape/focus and drill-in return. Local examples remain API-free and unknown values remain unknown.
- **M3 Natural rain** (2026-12-03 owner request): use independently phased foreground/background droplets with varied positions, lengths, speeds and gentle wind drift. No repeated stripe sheet or synchronized curtain. Keep effects behind text, non-interactive, weather-driven, and off under explicit motion reduction.

- **L27 Aligned period metric** (2026-12-03): mixed Home habit/goal cards share label, number and day-fraction baselines at the same bottom inset. Growing habit bodies push the shared footer to the bottom; extra task rows or a missing period cannot shift the number. Verify ko/en and narrow Large text, including 100%.

- **L28 Unframed chapter tabs** (2026-12-03 owner revision): Records / Insights keep only icon and label with a small soft selected tint. Remove bookmark cuts, borders and large filled surfaces; 44px row/touch targets, keyboard focus and swipe behavior remain. This supersedes L25’s bookmark shape.

- **L29 Portrait insight previews** (2026-12-03 owner): insight topic cards stack vertically, each with a real scenic image and overlaid representative graph/data. Use portrait proportions, app-scale sans typography (22px titles, 32px metrics), legible dark gradients, no carousel arrows/count. Supersedes the horizontal-preview collection in earlier rules; tap-to-detail and Back/focus remain.

- **L30 Quiet project marks** (2026-12-03 owner): project icon graphics are original thin-line abstract glyphs on soft circles, not vivid square mini-scenes/emoji. Use only four visible low-chroma families (mist/moss/sand/stone), clear selected/focus states and 44px targets. Preserve legacy stored keys; retired rose renders in the sand family.

- P1 mineral exception under L30: the exact approved low-chroma project colour and its existing past-cell 55% mix are intentional, including sand/stone. Keep rejecting unrelated warm surfaces. The audit checks the actual approved token and exact computed blend rather than exempting whole cards/screens.

- **L31 Compact rhythm previews** (2026-12-03 owner): halve the tall insight previews to about 240–280px on phones, keep vertical stacking and 44px actions. Completion uses a dark grainy actual-data blue wave rather than a scenic photo; growing habits use layered contour ribbons with real percentage markers/labels. Supersedes L29's tall portrait ratio. Detail sheets reuse the topic's softly blurred backdrop, leave content sharp, remove the visible return capsule in favour of a pullable/tappable accessible header grip; preserve Escape/Back/focus. Short pulls snap back. Recovery definition sits beside the title and the summary/day link does not leave a large blank gap.

- **L32 Sheet grip focus** (2026-12-03 owner screenshot): a full-width invisible grip hit area must never inherit a giant rectangular focus outline. Place its keyboard focus indicator on the small rounded pill only, keep a >=44px target and blend the sticky header edge-to-edge into the sheet with a soft lower fade. Never globally disable focus indicators.

- **L33 Home concept and journal** (2026-12-03 owner): remove the secondary gauge context line and reclaim its 19px above the greeting. Weekly label and concept share one compact row; separate pencil edits transparently in place, Enter saves and Escape cancels. Concept text opens a read-only scenic date/title history at /weekly, with existing details expandable; no title/body editing boxes there. Saves use CAS and preserve body/project/reflection metadata. Supersedes the centred stacked label/title layout.

- **L34 Clear finding anatomy** (2026-12-03): habit identity first, small direction/delta, exact date range, aligned previous/recent percentage-and-count rails on a shared 0–100 scale. No oversized disconnected daily wave competing with the comparison. Compact Home/project working gaps while preserving 44px targets.
- **L35 One insight popup** (2026-12-03): every topic uses the same top-aligned full-height popup and translucent sticky header; the grip sits near its top, inside the safe area. Content length never changes the opening position or dismissal. Preserve scroll, Back, Escape, focus restoration and pull-to-dismiss.
- **L36 Insight first and compact comparison** (2026-12-03): Insights left/default, Records right; explicit log/date intents, keyboard and swipes follow this order. Inline 44px habit chevron selects one active habit and updates the exact closed-window evidence and drill-in together, including zero and insufficient data. Comparison uses thin arrow rails/real percentage markers, compact vertical rhythm and a visually smaller CTA with its 44px hit area preserved.
- **L37 Complete pattern contour** (2026-12-03): full-card wave uses closed observations and an honest observed-date domain; unknown interior gaps remain gaps. The terminal contour reaches the card edge, while the last real point sits inset with a tiny round white core and contained blue halo. No internal vertical cut caused by trailing unrecorded dates, no large light wash and no invented samples. Blurred artwork hides the decorative point; both motion-reduction settings stop its breathing.
- **L38 One continuous habit field** (2026-12-03): habit preview uses adjoining curved colored surfaces with no empty bands between them, a shared backing against raster seams, muted mineral gradients and quiet contours. Subdue the image rather than placing competing lines on a bright photo. Floating semantic glyphs match the legend and encode real percentage positions; keep close markers distinct, including ties at 100%, and never invent unknown values.

- **L39 Insight first-viewport clearance** (2026-12-03): remove the blank band below chapter tabs and compact the main insight lead so its habit CTA clears the floating dock on a 390×844 phone. Validate 59px top / 34px bottom safe areas plus standalone status-bar clearance, at scroll zero in ko/en; preserve all 44px targets, readable type and the landscape composition.

- **L40 Large-text viewport budget** (2026-12-03): test first-screen insight CTA clearance with Large text too. Content zoom must not magnify an empty landscape along with the type. Normalize only the mobile scenic cover budget, keep tab positions stable across both chapters and retain full text/control sizes.

- **L41 Habit growth rhythm** (2026-12-03): habit title returns to 22px/28px; reclaim outer gauge and forecast-caption whitespace while retaining actual gauge geometry and fixed score scale. Index → stage → explanation paragraph gaps increase 20% (2px → 2.4px). High actual/forecast values keep their top paint clear of the caption.

- **L42 Completed flight trails** (2026-12-03): growing-habit ribbons use concentric circular boundaries and dark-to-bright completed trails with thin white edges, stop at the real icon position (zero/null remain honest), and never paint the unearned remainder. Floating icons slightly exceed band thickness; lower legend to reserve graphic space. Supersedes L38's full-width backing where rates differ.
- **L43 Progress and deliberate motion** (2026-12-03): comparisons fill zero-to-rate and point toward 100%. Borderless translucent grey grip with contrast-only keyboard focus. Frame-scheduled sheet drag has smooth snap-back and exit. Actual-data bars restart on popup entry; finite chart reveals begin on viewport entry, with both reduced-motion settings honored. Last wave core 6px and bounded 16px/4px halo, fully inset.

- **L44 Shared insight height and Home entry** (2026-12-03): 자리잡는 습관 uses the shared insight-card height, compact earned-only trails/legend inside it. Wave brightness slowly returns over 4s with bounded halo and reduced-motion fallback. Home period percentages are real, accessible own-project links; avoid nested anchors and leave task checks independent.
- **L45 Reflection gesture ownership** (2026-12-03): an idle reflection field must allow horizontal card paging. Tap/Enter enters the same inline editor, focused editing keeps text gestures; blur saves and returns to swipeable reading. A completed swipe cannot open the keyboard. Available day boundaries take precedence over switching challenges; preserve vertical scrolling and drafts.
- **L46 Compact project header** (2026-12-03): Home name sits beside the icon, moving automatically only when it overflows. Replace duration chips with actual day/total at the top right. Remove the visible elapsed label and duplicate bottom day count; retain meaning in the metric's accessible name and its real project link. Shrink natural card height while aligning paired metrics and preserving task targets.
- **L47 Scroll-linked reveal** (2026-12-03): initial viewport plays immediately; below-fold surfaces and finite data animations track their entrance visibility, reverse when scrolled back, and restore completed card styles so fixed menus are not trapped. Capture internal scroll too. Reduce Motion shows complete static data.
- **L48 Dock after saving** (2026-12-03): input blur must not reveal the dock into the still-shrunken keyboard viewport. Keep the full-height baseline until restoration, bound the wait, and refresh the fixed anchor before showing the dock. Preserve scroll position and iOS no-lift behavior; test native event saving and delayed viewport restoration, not only ordinary scrolling.
- **L49 Readable Tips** (2026-12-03): use the literal Tips heading, one full-width swipeable action card at a time, a clear muted-mint action title and high-contrast 14px prose. Keep actual evidence behind an accessible information disclosure. Use 44px paired controls, native snap/keyboard paging and local gesture ownership. Remove the duplicate visible start→current score beside Index change; preserve actual curve and forecast.

Owner 2026-12-04 — Initially visible insight charts must keep their immediate entry and join reversible scroll motion on scrolling too. Gauge, comparison rails, earned ribbons, history and forecast must decelerate gently without overshoot; never reverse data or accessible values. Use frame-rate-independent settling and honor both reduced-motion controls.

Owner 2026-12-04 — Trend popup date, weekday and weather charts build sequentially with a visible cadence (~1s per bar, staggered across the group); tab reentry restarts playback. Page scrubbing must not finish popup graphs. Scrubbed groups use a shared timeline preserving delays. Pattern light lands gently from above; recovery percentage follows the actual animated earned arc in both scroll directions.

Owner 2026-12-04 — Habit history, current point, forecast dashes and terminal marker share one travelling reveal. Forecast must continue the solid line rather than appear independently; reverse scroll removes the forecast first. Keep guides stationary, forecast dashed and all actual/forecast values unchanged.
Owner timing follow-up 2026-12-04 — Scroll reveals should finish around viewport center, not when the graph barely enters at the bottom. Dragged popups remain opaque and mounted throughout the entire offscreen exit; retargeted release clicks must not close them early.
Latest owner correction 2026-12-04 — Pattern-rhythm immersive wave stays fully visible and static; only the endpoint light lands and breathes. Do not reintroduce a wave fill/reveal when expanding shared motion.

Latest owner revision 2026-12-04 — Remove scroll rollback. Reveals advance only once, retain progress on reverse scroll and stay fixed after completion. Preserve initial visible animation progress when scroll control begins. Pattern endpoint light starts 88px above its target and lands softly; static wave and independent breathing stay unchanged.

Owner 2026-12-04 — Habit-taking-root icons fly on each circular band's leading edge with the same eased/staggered timeline. Bands and glyphs share one scroll target. This plot alone completes around 60% viewport height; other graphs retain center landing. Completed state stays fixed, reduced motion is static.

Latest owner revision 2026-12-04 — Supersedes scrub/high-water timing above: cross a lower viewport line (~84% height) once, then autoplay using time even if scrolling stops. No rollback or scroll-dependent speed. Preserve stagger, shared icon/trail timing and history→forecast continuity. Pattern wave remains static; only light lands from 140px over 2200ms, then breathes. Both reduced-motion modes show completed static data. Popup charts retain separate sequential playback.
Owner composition 2026-12-04 — Weekly comparison is an inset rounded card with habit selection at upper-right, no duplicated large selected title. Keep selected evidence/link consistent. Individual habit heading is 20px muted grey with smaller translucent metadata. Preserve first-viewport clearance above dock.
Owner next-round flow 2026-12-04 — Save candidates without creating a project; support device-local resume, edit/add/remove, deliberate review, then explicit start. Clearly mark local draft. Retain weekday masks and current records; persist mutation key and frozen payload before final request for safe retry. Profile uses scenic mineral identity card, real stats/badges/current round, accessible pill tabs and retained photo/editor/settings.

- **V13 Rotating real landscapes** (2026-12-04 owner: "too unreal, Lord-of-the-Rings — use real spectacular places like Baengnokdam or the Jungfrau"): Home hero and project/challenge covers show one real, freely licensed photograph per app launch, picked before first paint from `lib/ui/scenes.mjs` (session-stable, never the previous launch's). No AI-generated or colour-graded fantasy scenes there. Bright skies get a top shade and soft text halo. Every photo keeps its author/licence in `scenes.mjs`, listed on Profile → 사진 출처. Topic scenes (tree for habit growth, insight cards) are separate.
Owner onboarding revision 2026-12-04 — First contact matches the scenic mineral app: quiet photographic landscape, light system typography, native selectable insight illustrations explicitly labeled as examples, clear existing sign-in and guest actions. No forced tour, timed page switching, animation gate or guaranteed health/habit claims. Core setup is name + first habits (2 steps), then a real saved summary; weekly intention/connections are optional after setup. Preserve guest/account isolation, reload drafts, old step/OAuth resume, errors and retry; complete only after successful save. Honor both reduced modes, Large, safe areas, keyboard and44px targets. Supersedes the earlier Gowun Dodum/cloud/4-step composition.

Latest owner ORBIT revision 2026-12-04 — Supersedes the previous onboarding-only dark landscape/two-step design. Pre-auth and onboarding use the selected bright ivory ORBIT health-tech concept, original centered four-step layout, white Google pill and restrained varied blue/lilac/mint/peach/butter accents. Welcome has the only large generated sculptural ring; setup uses small authored curves. Typography whispers: titles22px/400, body13/21, meta11, brand32/350; fields16+ and hit targets44+. Keep readable contrast and Large/reduced options. Demo check never writes records. Preserve all draft/retry/API/OAuth isolation fixes. This is a scoped light exception; never recolor the authenticated app or undo its newer editorial/profile/trend work. Show real rendered screens before authorized deployment.

Latest owner product refinement 2026-12-04 — ORBIT felt AI-generated. Supersede its generated hero ring, repeated ribbon ornaments and arbitrary pastel surfaces with actual authored habit-example controls, native grouped rows and functional accents. Keep the original centered four-step layout and white Google action. Use platform headings22px/500 and body14px/22 with normal readable tracking; preserve inputs16+,44px targets, Large/reduced and every data/OAuth/draft/retry boundary. See docs/onboarding/PRODUCT-2026-12-04.md for official product references and implementation rationale. Authenticated app remains unchanged. Show actual rendered screens before prior-authorized release.

Owner interaction revision 2026-12-04 — Defer onboarding. Remove unexplained weekly mini-bars from goal summaries. Home reflection reading must support native horizontal touch paging across yesterday/today, with vertical scrolling and focused text editing reserved. A presentation visit replays finite charts/editorial arrivals on route/query return and collection popup return, while scrolling within a visit never rolls back. Cancelled count-ups restore the authoritative target before restarting; date/weekday/weather AND period changes restart the whole sequential graph. Pattern light uses the requested percentage's x position on the existing static contour, lands softly and never bridges an unknown gap. Project choices become Glacier/Lagoon/Dune/Iris/Aurora with brighter mineral tokens; persisted five keys remain unchanged and rose is visible again. Pattern detail reserves the chart for native touch/keyboard date inspection, a precise date/rate/count readout and an explicit record link. Graph-type swipes remain outside the plot. Iris/blue glow stays near the selected actual observation; future/current/unknown states never become fake zeroes. Both motion-reduction modes show final static data.

Audit timing 2026-12-04 — Geometry assertions measure the settled final layout after visible finite arrivals finish; a fixed delay can catch a Home metric8px below its card while entering. Do not skip elements or loosen edge thresholds. Ignore intentionally paused below-fold charts and infinite weather/breathing when waiting.

Owner pattern callout 2026-12-05 — Actual historical bars AND their moving-average line finish before today/future placeholders and the selected marker arrive. Derive this from the shared playback timeline, cap future-placeholder staggering, preserve static immediate reduced-motion views and replay on date/period/popup return. Replace the detached data readout with a quiet light tooltip connected through a thin guide to the selected bar; reserve headroom and clamp it at both plot edges. The tooltip, connector and plot support historical date scrubbing, with no initial grab jump, native vertical scrolling and range/keyboard/button alternatives. Ignore bubbled lost-capture events from tooltip text when capture transfers to its parent. Preserve real values, unclosed/unknown states, explicit record drill-in and local API isolation.

Owner approved A mockup 2026-12-05 — Pattern popup has an actual-date rail in reference-like violet, selected date ring and outlined today/dotted future. Old previous/next chevrons removed; native keyboard/range and date buttons remain. One SVG path runs continuously from cream tooltip through selected observation to baseline, with 0/50/100% grid and quieter80% target. Large rate, small date/count typography. Date selection and drag share original values; all history/average animation completes before annotation/current placeholders. Respect both reduced modes and replay on reentry.

Pattern guide geometry — SVG viewBox dimensions use CSS pixels (offsetHeight/contentRect), never a zoomed getBoundingClientRect height mixed with unscaled width. Check joined endpoints through getScreenCTM under Large-text zoom; do not relax the1.5px join limit.

Owner compact refinement 2026-12-05 — Pattern metric23→19px, capsule144×62→128×52, chart160→132px and headroom84→66px; calmer12px trend copy,28px date circles with44px hit areas, shared legend/record footer. A single plot pointer owner handles relative horizontal swipes from any start point and tooltip/guide drag without a grab jump; taps inspect an exact date, vertical gestures remain native. The native range remains keyboard/assistive input with pointer events disabled. Keep data, single guide, CSS-pixel Large zoom geometry, animation order and all replay/reduced semantics.

Owner restoration 2026-12-05 — Keep the original mint-to-transparent area under habit index history visible inside the shared curve draw group. Disabling its old child fade must also clear its base opacity0. Fill ends at the actual current point; dotted forecast stays unfilled. Area and line reveal/replay together; both reduced modes show the same completed gradient.

Owner local comparison correction 2026-12-05 — Updating the top comparison habit changes only its own card. Preserve compare URL persistence, local rail arrivals, accurate values and drill-in/Back/reload; exclude compare from shared motion-visit identity so neighbouring cards do not restart or refetch. Real project/item/date/tab navigation, cached returns and explicit popup-return replay still start visits.

Comparison first-load identity — Client motion keys use the authoritative browser URL from the first render; data-free static shells may expose empty router search params until the first local history update. That sync must not turn the first card selection into a global visit. SSR still uses router values; genuine navigation/query/return replay stays enabled.

Owner bottom-reachability correction 2026-12-05 — Insight dialogs must end inside the real viewport under Large-text content zoom. Compensate viewport/top/bottom dimensions with the existing inverse content scale; keep enlarged text. The single scrolling box retains intrinsic non-shrinking chapter content and real bottom safe-area padding. Test a long final reflection expanded at maximum scroll: expand/collapse control and final line stay above the home-indicator zone, with native body scrolling and day drill-in preserved. Shared chart/footer/drag-dismiss geometry must still work.

Owner fixed pattern landscape 2026-12-05 — Supersedes the older actual-data wave and completion-percentage light positioning. Use one static decorative contour for all projects, label the actual summary percentage Completion rate / 달성률, and anchor only the landing light by completed calendar days / inclusive configured project days. Nov12–Dec11 has30 days; Dec5 is23 completed days (23/30). Full period caption replaces misleading daily/fluctuation captions. Real date/weekday/weather popup data remains unchanged. Local habit/period choices never deform artwork or move its period anchor. Keep landing, replay and reduced motion.

Weekly entry parity 2026-12-05 — Common personal/friends design and default Mail visibility share the same source; respect explicitly saved preferences and separate accounts/owner-only datasets. The global This week's theme action opens current-week editing; the history journal includes a create/edit current-week entry. Preserve body, linked project IDs and reflection on versioned saves; failed loading must not expose an empty writeable form.

Owner notes compose 2026-12-05 — Notes insight collection includes an inline current-day create/edit action beside its heading. Keep the sheet, selected date, period and scroll context; reuse project/date reflection storage and idempotent retry, retain failed drafts, and sync the log value/cache without global refresh or chart replay. Never write on opening/cancel; only active-period today is editable here. Past history remains readable and drills into its exact date. Verify Large/keyboard/44px/ko-en and bottom safe-area behavior.

Owner reflection calendar 2026-12-06 — Composer has the shared native date chip, bounded to project period and today, with no clear button. Choose a date without navigating tabs or writing records; full-history values are independent of the collection filter. Today/yesterday remain editable under existing server rules, older dates read-only. Preserve per-date drafts on switching and retry keys by date. Save exactly the selected date and preserve scoped log/cache/draft acknowledgement safeguards. Keep upstream ended-period and onboarding changes.

Owner correction 2026-12-06 — Notes collection itself must show a month calendar before opening the writer. A date chip inside the composer is insufficient. Mark actual reflection days, current and selected days; tap a day to read that day's entry/empty state directly in the same sheet, with explicit All entries reset. Choosing a day sets period All; choosing a period clears day selection. Preserve writing/date permissions/drafts, bounded month navigation, week-start preference, keyboard controls and44px day targets at320Large. No navigation/write/global refresh just for browsing.

Owner notes spacing correction 2026-12-06 — Remove the visible collection heading and day count. Move today's writer to the period toolbar above the month calendar, only in notes. On a selected day show its date once in the compact calendar selection row and remove the duplicate date/Day badge above its body; retain record drill-in on that single date link. Multi-entry lists keep their dates. Tighten calendar-to-body gaps while retaining44px controls and bottom safe-area padding.

Comparison count-up stability 2026-12-06 — Reserve final figure width in CSS layout units, never zoomed/transformed viewport units. Keep comparison percentages and their fractions right-aligned throughout the count, including1→2→3-digit transitions and reservation cleanup. Preserve original inline styles, reduced-motion final values and local selection isolation. Verify actual frame geometry relative to the rail during first entry, replay and Large text.

Owner reflection month swipe 2026-12-06 — Calendar day area supports left next/right previous month, within existing arrow bounds. Horizontal intent alone captures a pointer; native vertical scrolling/pinch zoom, date taps, keyboard and selection remain intact. Drag must not accidentally select its release date or dismiss the sheet; short/canceled/vertical gestures do not navigate. Browsing months never writes or changes the selected reflection.

Owner modal scroll isolation 2026-12-06 — While any native modal is open, lock document/body scroll and prevent boundary chaining. Keep the active dialog's own native scrolling, calendar horizontal swipes and grip dismissal. Lock must last through nested dialogs and release automatically on close/navigation/unmount, retaining original page position. Reserve scrollbar gutter to avoid desktop horizontal shifts. Never disable all touch movement on the dialog or hide overflowing content to mask the background bug.

Owner touch scroll intent 2026-12-06 — Habit-rate rows must not gain a selected/hover fill when a finger rests or starts scrolling. Fine mouse hover/press may highlight; keyboard focus remains visible. Native touch scroll cancels activation; only a real tap/click opens a habit. Never prewarm habit data just from touch-down during scrolling. Check held touch, vertical movement, canceled/sticky hover and genuine tap/Enter navigation.

Owner manual welcome 2026-12-07 — Public welcome must remain until the user explicitly activates a provider or guest link, including returning guests with device records. Never auto-redirect just because guest-started exists. Headline, explanation and actions are readable at first paint, without delayed blur/fade/clip. Decorative motion must not gate those controls. Keep guest records, preference restoration and direct app/auth routes unchanged; broader first-screen redesign remains a separate decision.

Owner four-step welcome 2026-12-07 — Audience is people repeatedly pursuing the same goals. First welcome cycle is 기록→분석→개선→강화 (owner chose 개선, not 조정/설계). Match four equal ring segments to four visible labels and accessible description. Core diagram/copy/actions must be readable immediately; only decorative orbital light may move. Headline 매번 같은 목표, 이제는 다른 흐름으로. Preserve manual entry, no data claims about the decorative ring, actual stored records/provider links and restrained typography.

Owner guest home continuity 2026-12-07 — Finishing login-free setup must lead into the actual product's scenic home composition, live completion gauge and habit tiles, not a separate-looking legacy workspace. Share presentation with account Home; retain local name/week/checks and explicit edits/missed/archive/account linking. Never mount account readers, show owner/sample records or silently import just to achieve visual parity. Preserve consent/auth isolation and marker-labelled demo mode.

Owner landing example fidelity 2026-12-07 — Introduction examples reuse actual product components/styles and fictional marked records, rather than marketing-only charts or unimplemented recommendations. Example checks are memory-only, charts retain real date/drag/keyboard behavior and never write/import device/account records or fetch private data. Interactive plots own horizontal gestures before story paging. On each story-page change reset its scrolling viewport to the title; embedded app roots fit content instead of inheriting full-app minimum height. Preserve the welcome's manual entry and setup drafts/auth contracts.

Owner recovery/date clarity 2026-12-07 — Blue lower-left item-calendar dots mean wet weather, independent of completion: show a matching Rain/snow legend and include weather/cause status in each day's accessible label. Pattern date rail initially selects today and centers it synchronously in layout units even in a newly opened native dialog or Large-text zoom; resize/reentry and ended/no-today fallback remain valid. Merge the Hard day overview into Finding your way back, preserving the actual return arc and streak continuation plot in one collection/detail destination; legacy hardday URLs map there. The second plot has true streak-day positions,0/50/100% guides, named axes, real period caption and risk marker without invented calendar dates or gap interpolation. Register new plot with existing once-only viewport autoplay/reduced controls. Preserve the explicit withdrawal of check-time-based golden time.

Owner Toss reference 2026-12-08 ("디자인이 너무 별로, TOSS 앱을 참고해줘 — 색은 다르더라도") — Supersedes M2 and the Pacific-dawn/ORBIT/whisper onboarding looks for the sign-in landing and onboarding only. One solid deep blue-green ground (no gradient sky, glass, grain or orb); bold left-aligned questions 26/700 (landing 28/700) with a 16px grey line under them; a thin mint progress bar instead of "1 / 3"; flat filled fields (14 radius, even mint ring on focus); habit choices as list rows (40px icon tile · 17/500 label · check circle on the right); segmented controls on one surface; a 56px, 16-radius CTA with no arrow, sticky at the bottom. App palette stays (mint primary, blue, sand). Any "how Home will look" preview must be the real Home composition (scene, date, 0% gauge, name + the same greetingFor line, 이번 주 line), never an invented card. The authenticated app is unchanged.

Owner insight tiles 2026-12-08 ("병렬로 배치, 카드 크기는 같게"; 2-column grid chosen) — Insight topic previews sit two abreast in a grid whose rows are all one height (`grid-auto-rows:1fr`, also under Large text). A tile holds title, top-right chevron (whole tile is the button), one figure and one small chart: rhythm % + wave, habit ribbons + rates, return gauge + "고비 · N일째", type name + unlabeled radar (rings/spokes, strongest axis gold), notes day count. No kicker. Named radar axes with scores and the streak line chart with its axes live in the chapter popup. Supersedes L29/L31 vertical stacking and the in-card streak plot of the 2026-12-07 recovery revision; an odd last tile stays in the left column.

Owner insight revision 2026-12-08 (photos: recovery chapter, tile grid, comparison card) — (1) 다시 돌아오는 힘 chapter is per habit: a chip row (전체 + each habit) drives the pause numbers, the next-day fact, "지금 N일째 쉬는 중" and that habit's own 이어가기 곡선; 전체 lists habits as rows that select one. (2) The vague next-day % is no longer the headline: tile and chapter lead with 다시 시작까지 N일 (lower median of missed runs that ended with a kept day) and a 1/2/3/4+ day pause histogram; the next-day share stays as a secondary fact. 자리잡는 습관 is a symmetric half-circle rainbow (0% left foot, 100% right foot, faint dashed full-arch track, earned part only painted). 패턴 리듬 wave sits above its caption. (3) Compact: tiles ≥184px, 15px titles, 24px figures; the comparison card puts label · rail · value on one line per week, dates and 살펴보기 share one footer row, no 0–100%/완료·기록 helper lines.

Owner next-round tile 2026-12-08 (photo: full-width 다음 라운드 보관함 bar between the comparison card and the grid) — Mid-round, saved next-round habits are the sixth and last insight tile (`next-round-tile.tsx`), same card language as the five topics: title, 담아둔 습관 N개, up to three saved names and +N, opening the same plan sheet. It appears only once something is saved; the full-width entry stays only in the closing (last day / ended) report.

Owner naming 2026-12-08 — The recovery tile is 다시 시작하는 힘 (The power to restart) everywhere it appears (insight grid, onboarding preview, welcome slide); its metric label is 습관 회복력 (Habit resilience). Grid tile titles use balanced wrapping so a narrow Large tile never leaves one syllable alone on the second line.

Owner tile type 2026-12-08 (photo, circled: 달성률 · 습관 회복력 · type name · notes line · 담아둔 습관) — Every insight tile has one subtitle style for the line under its title: `.insight-teaser-sub`, 12/17px, `--v2-text-2`, 3px under the title. Titles and chevrons sit at the same offset in every tile. `compact-home-swipe-scroll` asserts all three.

Owner 고비 chart 2026-12-08 ("이게 뭘 나타내는지 모르겠어 이어가기?") — The streak-day chart (recovery chapter and the 오늘의 고비 sheet) is titled 며칠째가 고비일까 and plots 끊긴 비율 per streak day, so the 고비 is the peak, marked in gold with its %; the sentence under it gives "N번 중 M번". Ticks read "N일째"; no separate axis title. It stays a line chart (owner earlier: "바그래프말고 선그래프").

Owner 고비 chart scrub 2026-12-08 ("스와이프하면 좌우로 이동해서 다른 데이터 포인트도 볼 수 있게, 기본은 현재 상태") — The 며칠째가 고비일까 chart opens on the 고비 (gold), and a horizontal swipe or tap moves the inspected streak day. That day shows its % and "N번 중 M번", with its tick in bold. A vertical drag still scrolls, and arrow/Home/End keys work through `role=slider`. The 고비 sentence under the chart does not change. `hardday-chart-scrub.browser.mjs` covers it.

Owner promo review 2026-12-08 ("수정된 디자인을 기반으로 온보딩 랜딩 페이지랑 다른 홍보용 페이지들 재검토 및 수정") — Promotional surfaces follow the shipped app, never an older copy of it. Any drawn Home gauge (onboarding 홈 미리보기) uses `HOME_ARC_PATH`, never a semicircle. Names match the tiles: 패턴 리듬, 다시 시작하는 힘, and the chapter section 습관 회복력 (the tile's subtitle). The 개선·강화 example shows only the restart story (습관 회복력 + 며칠째가 고비일까), not the record summary. The example card bleeds 12px (6px at ≤350px) into the page gutter so the example checklist has its real label room. Unused preview markup (the old `wellness-welcome` slides) is deleted, not left to drift.

Owner 자리잡는 습관 2026-12-09 (photo, circled the keystone network: "삭제해도 될 것 같고, 무지개 그림을 안쪽에 다시 배치해서 어떤 습관이 잘 만들어졌는지") — The 자리잡는 습관 chapter opens with 잘 지킨 습관: the tile's rainbow at full width, top three habits by completion with their rates (상위 3개 when there are more). The 핵심 습관 network and its kept/missed-day bars are removed from the UI. On the large rainbow the 0%/100% labels sit under the feet so no marker covers them.

Owner 다음 라운드 보관함 2026-12-09 ("누르면 장바구니처럼 습관목록이나 추천목록 이런게 나와야") — The 보관함 sheet is a basket: 담아둔 습관 on top (icon, name edited inline with no field box, whole-round keep rate chip, 빼기), then shelves to add from with a `+ 담기` pill per row — 이어가면 좋은 습관 (this round ≥ TARGET_RATE), 다시 해볼 습관 (below it, ranked by rate), 새로 시작해 볼 습관 (FOCUS ideas by 몸·마음·배움·생활, English mirror in the English edition). Adding moves the row up into the basket; an emptied shelf disappears; ideas already in the round or basket are not offered. Rates always read the whole round, whatever period the insight chips show. The 계속 모으기 / 시작 전 검토 footer stays pinned to the sheet bottom like a checkout bar. Opened without rates (30일 리포트, item insights) the round's habits sit on one 이번 라운드 습관 shelf. Checked by `tests/next-round-cart.browser.mjs`.

Owner 보관함 재미요소 2026-12-09 ("재미요소도 있으면 좋겠는데 너무 단조로운 느낌") — Play stays tied to data: the basket opens on a dawn-meadow hero with a light 44px count and a 12-pocket tray (one pocket per slot; a saved habit glows in its icon hue, empty pockets dashed). `+ 담기` flies the habit's icon along an arc into its pocket — or into the start button's count badge when the tray has scrolled away — and the pocket pops on landing; no flight or pop with reduced motion. Shelf icons sit in a ring filled to the keep rate (mint at ≥ TARGET_RATE); starter ideas are tappable chips. Footer is a two-column grid so the badge never wraps the label at 320 Large.

Owner 패턴 캘린더 2026-12-09 (photo of 요일별 · 주별 달성률 · 전체 기록: "재밌는 데이터인데 더 잘 한눈에… 캘린더도 재밌는데 월이 없네") — A habit's 패턴 tab shows one weekday-aligned calendar instead of three blocks: columns follow the week start (일 first by default), each weekday's rate is a small bar over its column (strongest mint, weakest rose, labels too), each row ends with that week's rate and a thin bar, the running week's bar is dotted (이번 주), and the month is written on the first day and on every 1st. The lead line names the outlier rather than listing days ("월요일만 약해요"; both sides only when each has ≤ 2 days; "요일마다 고르게" under a 25-point spread). Checked by `tests/item-pattern-calendar.browser.mjs`.

Owner 습관 바꾸기 2026-12-09 (photo, circled the icon + 운동 title: "제목에서도 눌러서 다른 습관 바로 볼 수 있게") — On a habit's page the icon + title block is one tap target (a small ▾ after the name; the ⋯ menu stays separate) opening 다른 습관 보기: the challenge's habits with a rate ring and whole-round %, the current one checked. Picking one replaces the page in history (뒤로 still returns where the habit pages were opened from) and keeps the tab being read. Single-habit challenges show a plain title. Checked by `tests/item-habit-switch.browser.mjs`.

Owner 습관 유형 설명 2026-12-09 (photo of the 습관 유형 sheet: "밋밋한데 이게 최선인지… 설명이라도 있으면 좋을 것 같고") — The type explains itself from the person's own counts, not generic helper copy: under the name, two chips show where each word comes from (1st score gold → the adjective, 2nd mint → the noun, each with its score name and value); the radar grows in once and is followed by 다섯 가지 힘, the five scores strongest-first, each with its icon, a bar and one data sentence (e.g. "놓친 다음 날 4번 중 3번 다시 지켰어요"); tapping a row lights that axis on the radar (aria-pressed). Totals never repeat a score: 달성률 (= 꾸준함) became 지킨 횟수, and 최장 연속 names the habit it belongs to. Explanations on this sheet are allowed only as sentences built from the person's numbers.

Owner 회복 컴팩트 2026-12-09 (photo of 다시 시작하는 힘: "여백이 많은데 컴팩트한 디자인으로 수정") — The recovery chapter keeps every fact but drops empty bands: the usual pause (big number + sentence) and its 1·2·3·4일+ bars share one row (bars 80px, no headroom above), the three facts are slim content-sized cells that never wrap mid-phrase (320 Large included), the 며칠째가 고비일까 heading carries the period as "11.13–12.12" instead of a separate 프로젝트 기간 line, and the streak chart is shorter and tops at 50% when no day broke more than half the time (100% otherwise) so the line fills the plot. The block is ~25% shorter at 390 (695 → 516px).

Owner 무지개 둥근 끝 2026-12-09 (photo of 잘 지킨 습관: "띠 끝이 뾰족한데 끝에 둥근 아이콘에 맞는 상태에서 늘어나도록") — A habit band never ends in a radial cut: its earned end is a half-circle cap (radius = half the band) centred on the glyph, and the glyph is a little wider than the band so the cap sits fully under it. The band grows along its own arc with that round nose — no left-to-right clip wipe — so the glyph rides the nose at every frame: CSS times the flight via the registered `--habit-grow` (eased, paused while waiting for scroll reveal, 1 under reduced motion) and HabitRibbons redraws the arc at that share.

Owner 보관함 시작 후 2026-12-09 (photo of the plain "다음 라운드가 준비됐어요" card: "장바구니처럼 하라 하지 않았나") — The basket never collapses into a bare notice. After its round starts it is a receipt in the same cart look: the scenic hero names the new round with "새 라운드로 옮겨 담았어요", the count and only the filled pockets (popping in one by one; no empty slots that suggest more can be added), the dates and length; then 새 라운드에 담긴 습관 with each habit's ring and this round's %, "새 습관" only for habits that were not in this round; the footer pairs 보관함 비우기 (removes the tile) with 라운드 열기. The tile reads 새 라운드로 옮김 instead of 담아둔 습관.

Owner 보관함 시작 후에도 담기 2026-12-09 ("보관함을 누르고 나서도 그 안에서 추가할 수 있게 해줘야지") — Supersedes "no empty slots" above: after its round starts the basket keeps the 12-pocket tray (count n/12) and every shelf, idea chip and the new-habit field, and 담기 adds the habit to the started round at once through the existing add-item route (`thirtyDaysApi.addItem`); its pocket shows dimmed until the write lands and is given back with an alert if it fails (409: already there or full). On open the list is read from the started round itself, so habits added or archived on its page show here too.

Owner 무지개 겹침 2026-12-09 (photo of the 자리잡는 습관 tile, circled the 100%/93% icons on the "100%" label: "겹치는데 해결해줘, 100% 표시가 없어도 될 것 같아") — The rainbow has no 0%/100% axis labels anywhere (tile and chapter). On the tile each end icon is the band's width + 1px (it still covers the round nose), so icons of neighbouring habits at close rates do not overlap; tests assert no two end icons intersect.

Owner 회복 한 화면 2026-12-09 (photo: 11 habit chips wrapping into four rows above the record summary: "한 페이지에 나올 수 있게 좀 컴팩트하게") — The 다시 시작하는 힘 chapter tells the restart story on the first screen: 습관 회복력 comes first, its habit chips are one swipeable row however many habits there are (edge fade while more chips are off-screen, `data-no-swipe`), and the 고비 chart and its sentence end within a 844px-tall phone screen at 390/430 (tested). 기록 더 살펴보기 follows after the 고비 chart instead of leading.

Owner habit entry 2026-12-12 — A new project's default Insights must expose habit creation and starter recommendations above the empty comparison, not bury them in the log editor. Keep a quiet compact add/recommend entry for populated projects too. Recommendations are the existing bilingual Body/Mind/Learning/Daily-life ideas, excluding active labels, and open a prefilled existing add sheet; choosing/canceling never writes. Preserve weekday/icon/IME/duplicate/restore/12-item/error guards and the active Insights/project context on save and refresh. Ended/read-only/full projects retain their limits. No invented AI/personalized recommendation claim or new data/API flow.

Owner compact habit entry 2026-12-12 — Supersedes the large add/recommend panel and initial expansion from the previous revision. Use a single unframed44px action row, Add habit | Habit ideas, without a card, heading/count or second row. All projects start with recommendations collapsed; reveal categories/ideas only on explicit expansion. Keep actual add-sheet validation, saved records and same Insights context unchanged.

Pattern halo boundary 2026-12-12 — Initial/final project-period lights need the same20px halo clearance as intermediate points. Keep the original timeline/contour within a24px horizontal plot inset and extend only its flat edge artwork to full bleed; caption remains16px inset. Verify0/100% at narrow two-column widths and Large text after finite arrival, retaining the original P5 threshold.

Owner reference intro 2026-12-14 — The signed-out beginning follows the supplied clean three-page reference: one centered quiet heading (26/500), short14px line, one large visual, three dots and a pinned pill Next/Start. Mineral teal/graphite/green; local alpine and meadow photographs plus the actual shipped pattern explorer captured from isolated fictional records, visibly marked example, with KO/EN captures. This supersedes the Toss landing composition, not the existing setup fields or app. No autoplay, arrival hiding or new orb; native swipe and JS-off anchor fallback, explicit final entry choices, Google stays white. Finish/skip sets only a session tour marker; fresh setup goes to name, saved drafts/completed records remain authoritative. No private reads, new recommendations, API or authentication changes.

Owner rollback 2026-12-14 — Explicitly withdrew the just-added reference introduction. Restore the pre-intro sign-in landing and original setup introduction; remove the separate three-page photo carousel and its session-marker shortcut. Existing data/auth/habit entry/halo fixes remain. Do not reintroduce the rejected carousel from the preceding historical note without a new request.

Owner event end time 2026-12-16 — In the shared Calendar/Home editor, every valid start-time change sets end exactly60 minutes later for existing as well as new events, including next-day/month/year rollover and returning to the start day. End remains manually editable until Start changes again. Opening, title-only edits and all-day dates keep their original behavior; saves retain existing etag/idempotency/unknown-result safeguards.

Owner project actions and transition 2026-12-16 — Habit-project details expose a bare44px ellipsis beside the period calendar: localized Project delete uses the existing confirmation,30-day trash/undo and list return. Home chip switches keep the current usable card until fresh target data is ready, latest request wins, and failures retain the current selection. Ready data transfers directly even without localStorage, preserving project-key isolation for checks/notes. Switched cards skip whole-surface/editorial arrivals; only content moves12px at opacity≥.8. Restore rail position before paint, respect reduced motion, keep empty active projects selectable with Add and keep the daily quote stable.

Owner Home habit check with one challenge 2026-12-21 — When the original 30-day round has ended and exactly one other habit challenge runs today, Home still shows 오늘 지킨 일 for that challenge (read by its id, no chip row), and the hero counts its habits. /active keeps naming the ended original, so it must not decide Home. Test: tests/home-single-challenge.browser.mjs.

Owner iPhone widget 2026-12-23 — The Home Screen widget "오늘 지킨 일" (apps/ios-shell/ios/App/TodayWidget) keeps the Home card's look: dark card #1B2A30, cells #283C44 radius 11, empty ring / mint check, Phosphor duotone icons in their hue colours, checked cells with the folded top-right corner and struck label, the violet→peach bar and the n/m pill. Small shows icon tiles, medium six cells, large up to twelve with the challenge line. A widget tap is drawn at once and saved by Home with the person's session when the app opens (no token in the widget). Change the card's colours or icons in the app and the widget together. Test: tests/ios-widget-bridge.browser.mjs.
