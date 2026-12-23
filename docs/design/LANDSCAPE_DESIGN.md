# Landscape design — benchmark translated into this app

Owner direction, 2026-12-01: benchmark the complete Oura experience rather than copying only the serif. This is the current visual contract and supersedes the older all-solid-card/sheet-boundary direction. The photographic alpine background was generated for this app; Instrument Serif approximates the supplied display font, without claiming it is Oura's original face.

| Reference technique | Product application | Rule |
|---|---|---|
| A landscape carries both mood and information | Home's real daily-completion arc and habit-growth graph sit directly over the scenic layer | Decoration has no border, radius or hit area; fade to the page's exact token, never to a hardcoded near-match |
| The background grows quiet as content appears | Full-width mountain scene fades into the reading area; no sheet lip below Home | Text remains legible in both themes; no fixed image layer or overlay over the status bar |
| Large metric, quiet explanation | Main number 48–62 px/300, section title 15–17 px/500, row 14 px/400, meta 11–13 px | Units are smaller, labels stay explicit, only one hero metric dominates |
| Editorial English headline | Self-hosted Instrument Serif, 32–42 px/400, for English greetings | Interface labels, Korean and numerical data use the existing platform sans; no decorative serif on checkboxes or axes |
| Minimal top controls | Bare search/add/back glyphs, 23 px stroke icons | Invisible target at least 44×44; preserve keyboard focus, accessible names and menus |
| A restrained glass layer | Capsule theme controls, segments, buttons and dock | Thin border and moderate translucency; editors and dialogs have solid, readable surfaces; reduced transparency removes glass |
| A small related colour family | Mineral teal page, mint progress, blue forecast, lavender supporting accents, muted gold milestones | Destructive remains rose; imported calendar colours stay original; no rainbow gradient or glow on every card |
| Charts as precise marks | Thin arc, solid actual-data line, dotted conditional forecast, smaller bars | Never smooth away observations or invent data; keep real percentage scale and units; forecast is an upper bound, not a promise |
| Selective grouping | Task/event/project lists keep low-contrast surfaces; key charts lose their boxes | Do not turn every surface transparent; maintain row separators and stable content geometry |
| Deliberate whitespace | 12–16 px rhythm within working groups, 20–32 px between major sections | No empty blocks to simulate premium design; dense task names still fit without collisions |

Implementation: `app/components/v2/landscape-design.css` scopes tokens and presentation through `data-design="landscape"`. All app-shell views inherit controls, surfaces and palette. Home and habit insights add scenic composition; project covers reuse the photographic scene and flow into their summaries, with project identity retained in their colour swatches.

Home's arc is the selected challenge's actual checked-items percentage, using the existing list through React context. It does not fetch another endpoint or create a readiness score. Its challenge title identifies the denominator. Historical/future browsing never reinterprets it as today's completion. No eligible items display a dash, not a fake score.

Verification: compare dense mobile Light/Dark at 360/390/430 and desktop at 1440, plus English, actual checkbox updates and reversal, menus/editors, calendar-first paging/swipes, fixed-height growth transitions, true forecast ceilings, source colours, no horizontal overflow, no page errors, reduced motion and the repository polish/spacing/design audits.

## Dark-only and compact Home update — 2026-12-01

Dark is the only active appearance, including boot, onboarding and guest settings; previous Light/Auto choices are retired. Home profile photo sits below the upper-right actions independently of the centered name/greeting. Both language pools use short full one-line messages, not truncation. Large gauge marks sit at actual arc-length 20/40/60/80 positions. Home bottom padding/margin drops from 26+14px to 10+0px, working stacks from 24px to 16px and Home groups from 20px to 14px, without reducing touch targets or meaningful chart height.

## Shared card and type rhythm — 2026-12-01

Home section headings never split into two lines beside their actions. Long mentor prose prefers native sentence boundaries, retaining decimals and punctuation; sentences too wide for the screen can wrap at words. Greetings remain one full centered line. Compact cards share a 28px scenic icon/period row, full-width 22px title, 8px gap and 32px-high 10×3 progress grid. Local authored SVG landscapes diversify the ten existing meaningful icon presets without changing saved choices or adding network requests. Standard durations use uppercase M/Y; exact nonstandard day counts use uppercase D. Dock labels retain 5px separation below their icons.

## Rooted growth scene — 2026-12-01

Habit detail uses an original locally hosted tree photograph (`rooted-tree.webp`, ~92KB WebP), retaining mineral teal dusk, a soft horizon and a fade into the exact page token. Home retains its mountain. The habit-index gauge now shares Home's actual Bézier path, viewBox and 20/40/60/80 path-length dots. Five stages partition the existing weighted index: seed 0–19, sprout 20–39, flower 40–59, fruit 60–79, roots 80–100. Graph guides and milestone crossing counts share that definition. The forecast caption says “남은 N회 다 지키면 X점” / “Keep all N remaining: X pts”; N includes only available scheduled occasions and X keeps the actual weighted formula. Remove the repeated upper-bound helper line; the dotted future curve remains conditional and bounded by the period end.

Observed history stays solid at all scales: the old normalized dash-draw animation combined with non-scaling strokes left half the trace missing on wide screens. Remove the historical draw dashes; keep the future conditional line dotted and the thin stroke constant.

## First-screen Home composition — 2026-12-01

Reduce Home's reserved gauge height from 208 to 188px, its leading margin from 8 to 0, hero gaps from 10 to 4px, and Home content gaps from 18 to 12px. Keep the same arc, metric type and scenic image. Compact name/quote rhythm and checklist padding; retain 44px expanded row hit areas and 44px date arrows. The short todo title has intrinsic width rather than an ellipsis. Historical Korean headings use compact numeric dates. The weekly concept becomes a transparent, unframed line with its existing edit link/inline save, no related-project second row; those links remain on Weekly. A 390×844 iPhone budget includes safe-area 59/34, installed top inset, real photo, 11 tasks and a long two-sentence quote, with the first six checks and card above the dock. Smaller and Large-text screens retain readable type, full short headings and normal vertical scrolling.

## Owner composition revision — 2026-12-02

Restore the pre-a913fdd hero/name/quote/gauge/top/content/card spacing; the earlier strict first-screen density budget is superseded. The shared arc is slightly fuller (same endpoints, vertical tangents, 15px higher crown), with path-length marks retained. Center the unframed weekly thought and its label independently of the right edit glyph. Delete Home checklist date/weekday/Day metadata and bottom dot-row DOM. A compact reflection toggle shares the existing header; swipe and keyboard arrows retain task paging. A responsive invisible grid sizes a shared task/reflection viewport, so focus, long input, autosave and status cannot grow the card. Reflection uses a top-centered title and transparent scrollable field with normal 16px editing text.


Owner revision, 2026-12-02 — full-width surfaces and clearer suggestions: Home/Projects cards and habit cards fill the available content width inside existing page gutters; use one column, including the two habit statistic boxes. Project-list cards share status → next task → resource rows after the 10×3 chart. Active habit cards use the existing aggregate today read started alongside the list, with supplied summary data at mount. Current habit/goal cells share a 1px inset outline and the existing 2.4s pulse, with reduced-motion support. Habit suggestions are read-only: emphasize action words and show their existing evidence, without rule pinning. Typography follows Home's platform sans, 15px section headings, 14px body and 12px evidence. The tree is a separately painted pseudo-element filtered by 2px; no backdrop filtering of scene content and no broad bottom-fade layer.


Owner revision 2026-12-02 — discovery-led insights: preserve the existing alpine Home composition and tree habit-growth hero. Lead the account report and local insight view with one observation, explicit closed-date windows and numerator/denominator comparison rails. Compare the latest closed seven calendar days with the seven before, with at least three scheduled observations in each and a 10-point difference; otherwise a weekday observation requires at least fourteen distinct closed dates, two occurrences of the weekday and a fifteen-point descriptive contrast. No inference is shown when evidence is thin; completion counts remain available. These are descriptive records, not causal or predictive claims.

Mobile narrative and finish-line sections extend through the outer page gutters with 24px inner insets. Ordinary supporting sections use bare glyphs, thin separators and varied numeric type, with long records behind native disclosures. Local pager clipping is moved to the full main viewport so edge-to-edge paint and inner text are not cut; Large text accounts for the existing 1.12 content zoom. The detail lower half reads discovery → current rhythm/week → bounded finish line → milestones → history. Existing calculations, data, illustration and the growth hero remain intact.

Interaction: a Home habit-card insight link enters the correct challenge/tab; Back preserves its position. Unclaimed screen surfaces navigate the primary dock order, yielding to nested gestures and controls, selection, multi-touch, modals and 24px browser edge zones. Short 260ms arrivals, 140ms press feedback, comparison-rail reveals and 240ms native disclosure transitions replace long staggered entrances. System and app Reduce Motion disable decorative motion. Attachments contained still images; no video-specific timing observation is claimed.

Owner revision 2026-12-02: default outer page gutters are halved to 8px mobile / 18px desktop, with device safe areas retained. Immersive story bleed and project-cover offsets use the same gutter variables, compensated for Large-text zoom. Inner card/control insets stay readable. Home's project collection returns to two columns (2×2 for four cards); Projects stays a full-width list. Saved project colours drive restrained blue/teal/olive/lavender mineral gradients. Lower-right large percentages show actual completed/total tasks, or today's scheduled habits with an explicit daily label; absent denominators use a dash.

Motion is intentionally expressive by default: 420ms route arrivals, 520–560ms panels and viewport-triggered surfaces, staggered reveals, 800–1300ms comparison/gauge/history reveals, 360ms disclosure and tactile press/tab feedback. Actual history remains a solid stroke and reveals with clipping rather than normalized draw-dashes. No content waits hidden for JavaScript; animated surfaces return to their original geometry with no retained fixed-position containing block. Explicit system/app Reduce Motion cancels/prevents these animations.

Further owner refinement: the challenge header drops the duplicate period-cell panel and promotes Records / Insights to bookmark tabs immediately beneath its scene/title. The lead discovery uses dark charcoal, grain and a blue area wave calculated from the last fourteen closed daily observations; absent days split the shape rather than becoming 0%. Comparison dates/counts remain explicit. Today receives only a subtle dot when another record date is selected; a single selected surface, per-day checklist/reflection, URL and late-response guards follow the final tap.

Insights now uses progressive disclosure: below the lead finding, a native scroll-snap collection previews completion, habit growth, recovery and reflections (three local topics). One representative graphic/count and one short line per card; arrow and keyboard alternatives accompany horizontal touch. Only the chosen chapter mounts inside an accessible native dialog, retaining the existing graphs/filters/history and explicit data gates. URL chapter state supports browser Back and returning from a habit. Existing tree imagery ties reflection to the same visual world without adding decorative data or large downloads.

Rain refinement: deterministic random per-drop channels provide independently phased positions, lengths, widths, speeds and small wind/sway differences (40 rain drops, 54 storm drops). CSS transforms/opacity animate the small background particles; no repeated stripe sheet, hydration randomness, per-frame JavaScript or new weather read. Clear weather and explicit motion reduction stop the effect. The latest delivery instruction limits this release to the personal app; friends deployment is excluded.

Owner clarification: the card's large percentage is calendar period elapsed, for both habit and goal projects. Day 10 of 30 = 33%, with an explicit Period elapsed label and 10/30-day fraction; future/finished periods clamp to 0/100 and missing dates remain unknown. Daily/task completion counts retain their separate meaning. All mixed Home card footers share label/number/fraction baselines and bottom insets regardless of body length.

Latest chapter-tab revision: remove the bookmark shape and all framing. Keep icon/label in a 44px row (formerly 66px including padding), with only a narrow soft radial tint around the selected label; preserve accessible focus, arrow keys and swipe navigation.

### Portrait insight cards — owner revision 2026-12-03

Insight previews now form one vertical list of portrait 4:5 cards, with 16px gaps and a readable 560px maximum desktop width. Locally hosted alpine dusk, rooted tree and newly generated meadow dawn scenes carry the app’s quiet mineral palette. A dark gradient supports chart/text contrast without replacing the image. Titles use 22px/500, data 32px/400, units 14px, copy 12px in the platform font. No carousel arrows/count; each entire card opens its existing focused detail chapter. Existing chart/press animation and reduced-motion settings remain. Meadow art was generated for this app from a landscape-only prompt; no reference screenshot/UI or third-party branding is embedded.

### Quiet project glyphs — owner revision 2026-12-03

Projects share ten original 24px SVG line marks, kept intentionally symbolic and drawn with 1.35px round strokes. Cards, headers and all three project appearance pickers use soft circular surfaces close to the scenic background, without bright miniature landscape tiles. Four visible mineral colours are mist (#81969e), moss (#879c92), sand (#a99c86), stone (#96929f), with lighter desaturated ink. Selection is a fine circular ring; keyboard focus remains distinct. Stored rose values remain valid and visually join sand without migration or automatic writes. Icon keys/labels and stable default hashing are unchanged.

### Compact rhythm previews and detail continuity — 2026-12-03

The owner revised the tall cards to roughly half height: compact vertical cards use a 236–320px minimum with content-driven growth for Large text. Completion uses the existing observed-data grain wave on mineral navy, without a mountain photo; missing observations remain gaps. Habits use three soft contour bands, numbered markers placed on a 0–100% horizontal scale, and real label/value rows. The remaining previews keep their scenic backgrounds. Each detail sheet repeats its topic’s artwork in a separately blurred non-interactive layer; foreground data is sharp. The visible return capsule is removed. The header grip is a 44px accessible close control and a pointer-based pull handle: 72px downward drag closes, short/cancelled pulls snap back, content scroll remains native, Escape/Back/backdrop and focus restoration stay intact. The recovery definition is inline with its heading; the day-summary section flows into it with a compact gap.

### Sheet header focus correction — 2026-12-03

The insight grip keeps its invisible full-width 44px hit area. The global button focus outline is overridden only for this handle; keyboard focus is instead drawn around its 40px pill. The sticky header extends across the sheet width with equal 16px inner insets and a transparent lower fade, removing the floating rectangular surface. Pull/tap/Escape/history behaviour remains unchanged.

### Home concept row and journal — 2026-12-03

Remove the secondary gauge context caption and reduce its block by the matching 19px while retaining the arc, percentage and Today label. The weekly label, concept and separate 44px pencil share one centred row. Editing replaces the text in place with a transparent 16px input and check control; it adds no container, preserves metadata with versioned saves, supports Escape and returns focus to the pencil. Text navigation opens /weekly as a read-only, date-grouped journal over muted meadow imagery. Past titles remain visible together; body/reflection details expand without reinstating the old editing form. Other project/preview editors keep their contract.

### Real landscape rotation — owner revision 2026-12-04

Home and project covers rotate one real photograph per app launch (Hallasan's Baengnokdam, the Jungfrau region): the owner found generated scenes too fantastical. Photos are freely licensed Wikimedia Commons files, cropped to 2:3 portrait and resized to 1024×1536 WebP; author, licence and source for each live in `lib/ui/scenes.mjs` and are listed on Profile → 사진 출처 ("cropped" noted as the modification). CC BY-SA files stay under the same licence. The pick happens before first paint (no image swap), is kept for the session and avoids repeating the previous launch. Bright skies receive a top shade and a soft text halo so white hero text stays readable.

## Editorial arrivals — owner revision 2026-12-04

Reference: Oura "Blood Pressure Signals" screen video ("smooth, varied, especially how things appear — apply it across
the app"). `app/components/v2/editorial-motion.tsx` + `editorial-motion.css` give every reading block one ordered,
once-only arrival when it crosses the shared lower arrival line: eyebrow/date → headline (top-down soft sweep, blur to
sharp) → figures counting up from zero → body → actions. Chip and tab rows glide in from the right, to-do cells rise
together, the rose horizon behind a finding rises and glows, and Home/teaser scenery settles from a closer, softer view.
Charts keep SurfaceMotion's own timing; nothing animates layout, rewinds, or plays under Reduce Motion (rules M4).

## Scoped ORBIT first-contact exception — 2026-12-04

The owner selected a bright ivory health-tech onboarding with translucent blue/lilac/mint/peach/butter graphics, white Google button and quiet22px titles. It restores the original centered four numbered steps and replaces the earlier scenic/two-step first contact. This light treatment applies only to welcome/onboarding; current Home, profile/settings palette, graphs and editorial motion remain unchanged. Full contract: `docs/onboarding/ORBIT-2026-12-04.md`.
