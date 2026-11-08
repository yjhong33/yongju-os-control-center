# Personal OS v2 design gap review

Audit target: current `feature/personal-os-v2` screen after this update. This is a provisional item-by-item comparison against the checklist supplied in the task message. The task names `PERSONAL_OS_DESIGN_HANDOFF_v2.md` §1–§5 and `prototype-v2-reference.html`, but neither file is present in this worktree or the current remote PR #57 HEAD (`1c41650`). The complete prose, exact component specifications, and §3 color values therefore cannot yet be checked. Once those source files arrive, this table must be reconciled against their actual wording and measurements.

| Area | Target / checklist item | Current implementation | Result | Remaining gap / reason |
|---|---|---|---|---|
| Route and shell | Five Personal OS sections within Curlio | `/life/experiment`, authenticated with the existing helper; retains the existing Life mobile nav and adds five top section tabs | 의도적으로 유지함 | Main has no project detail route. Existing Life route is the least disruptive parent. The bottom nav remains; section tabs are above content. |
| Today hero | “오늘의 초점” | Hero title changed to “오늘의 초점”; priority task and fast completion appear in the hero | 수정함 | Exact hero hierarchy, dimensions and copy await handoff comparison. |
| Today mode | Auto KST 17:00 switch plus manual override | Server passes request time and KST date; client updates the clock each minute; manual morning/evening and automatic reset controls are present | 일치 (체크리스트 기준) | Exact icon/segmented control treatment and mode transition remain unverified without prototype. |
| Today block order | Morning/evening use different block order | Morning order: focus → tasks → habits → reflection. Evening order: focus → reflection → habits → tasks | 수정함 | This sequence follows the supplied checklist intent, but the canonical order cannot be confirmed without the handoff. |
| Habit row | 48px one-tap check and ⋯ state picker | Primary control is 48px, toggles success ↔ unknown only; 44px More control opens a bottom sheet | 수정함 | None from supplied checklist; exact row spacing and state glyph shapes await the source. |
| Habit state sheet | 2×2 states; success/N/A/unknown save immediately; failure waits for cause then explicit save | Two-column state picker; non-failure states save and close immediately; failure shows optional cause chips and “실패로 기록” | 수정함 | Needs interaction verification in browser beyond screenshot coverage. |
| Habits section | 7-day strip, date selection, four states, failure causes, streak | Seven day buttons change selected date; rows show status, cause and streak; More sheet supports all four states and causes | 수정함 | Exact strip layout and any per-habit filters await the handoff. |
| Task state controls | In progress / On hold / Completed segments | Three `aria-pressed` segment buttons | 수정함 | Labels and counts are included; exact visual tokens await handoff. |
| Open tasks | Overdue / Today / Upcoming groups | Open status is grouped by overdue, today, and upcoming (including undated tasks) | 수정함 | Automatic overdue status changes remain disabled. |
| Task edit | Confirm “Discard changes?” before losing edits | Radix AlertDialog asks “변경 내용을 버릴까요?” when an edited task sheet closes dirty | 수정함 | No server writes exist by design; behavior is demo memory. |
| Reflection flow | One prompt per step, seven progress cells, previous/skip/next/finish | Six prompt steps plus a seventh finish step, with a seven-cell progress bar and back/skip/next/finish actions | 수정함 | Exact wording and whether skipped answers are shown as blank or a named skip state await source review. |
| Reflection finish | Answer preview, free journal, add answer 6 to tomorrow | Finish step previews all six answers, edits free journal, and can add answer 6 as a tomorrow task | 일치 (체크리스트 기준) | Draft remains device-local; persistent API is outside this demo-only PR. |
| Decision journal | Six accordions, completion state, blank interpretation | Six expandable fields with per-field “작성됨/작성 전”, total completion count, and empty interpretation | 수정함 | Exact accordion ordering and title copy await source review. |
| Insights readiness | 3 recorded days / 7 or 10 / 30 before showing rates | Pure metric helper hides rates until those thresholds; unknown excluded; N/A excluded from success denominator | 일치 (체크리스트 기준) | Rate formulas are covered by unit tests; visual rule still awaits source comparison. |
| Insights summary | Average success and record rate cards | Two summary cards average metrics from habits that meet the readiness threshold | 수정함 | Average weighting/empty-state language should be verified against handoff definitions. |
| Habit history | Per-habit 30-day grid, 15×2; state shape and screen-reader summary | Each habit has 30 individually labeled 44×44 targets in a horizontally scrollable 15-column grid; glyphs distinguish success/failure/N/A/unknown; selecting a day changes date and section | 수정함 | Playwright confirms grid dimensions, target sizes, labels and page-level horizontal overflow. |
| Status colors | §3 exact light/dark values; retain Curlio primary/font | Existing cyan primary and font remain; provisional semantic colors plus a QA-only light rendering currently use approximations | 차이 | Exact values cannot be read because the handoff file is absent. Do not treat this as v2 token compliance until source is present. |
| Motion | 120/160/180/240ms tokens | Four CSS custom properties added; transitions use 160ms for controls, 180ms for content and 240ms for sheets | 부분 일치 | 120ms token exists but is not yet assigned to an interaction. Reduced motion remains honored. |
| Typography and touch | 16px body; 44px minimum; primary checks 48px | Main body inherits 16px; primary habit check is 48×48; date strips, segments, actions and grid targets are at least 44px | 부분 일치 | General target scan passed for covered controls; exact §1–§5 prototype dimensions still need comparison when source files are available. |
| Light/dark screenshots | 360/390/430px × light/dark, all five tabs | Playwright screenshot suite captures viewport screenshots; light is a QA fixture while production app remains Curlio dark-only | 수정함 | 30 committed screenshot files are generated; light rendering is visual QA only, not a production theme implementation. |
| Persistence boundary | Demo adapter, never imply server save | In-memory Demo adapter remains; reflection draft is localStorage; Demo badge and language identify non-server persistence | 의도적으로 유지함 | API/D1 and production integration are explicitly out of scope. |

## PR #51 overlap review (no merge performed)

PR #51 (`claude/personal-os-curlio-ui` against `codex/mobile-deploy`) is a separate, larger Curlio-v2-shell implementation and is currently `DIRTY` against its base. Its UI overlaps the five-section experiment, task/habit/reflection/decision/insights flows, memory adapter, and responsive/accessibility treatment. This PR was not merged or cherry-picked.

Useful PR #51-only items for a later, deliberate follow-up:

- Tab swipe/keyboard navigation, URL `pt`/`date` restoration on browser Back, and focus-return behavior for native modal sheets.
- Error-specific actions: retry for retryable failures, reload for stale state, and sign-in link for auth failures.
- Smart/due/newest task sorting and project-source labeling; recurrence is explicitly marked unavailable instead of silently simulated.
- Habit add/edit flow and a clear 7-day history interaction.
- Saved reflection-date shortcuts and stronger device-draft recovery.
- Broader built-worker E2E coverage across server error cases and motion/accessibility checks.

Those changes are not copied automatically because they depend on PR #51's `/projects?view=experiment` route, alternate Curlio v2 shell, existing v1.1 API model/adapters, and a different base branch. Review and port individual, compatible ideas after deciding whether #51 or this main-based route is the canonical UI.

## Captures

The screenshot suite writes 30 viewport-sized files to [`screenshots/`](screenshots/), one for every combination of five tabs, widths 360/390/430, and light/dark QA themes. For example: [Today, 360px, light](screenshots/today-360-light.png), [Habits, 390px, dark](screenshots/habits-390-dark.png), and [Insights, 430px, light](screenshots/insights-430-light.png). Viewport captures keep the fixed app bottom navigation at the screen edge rather than overlaying a long-page capture. The images are local QA evidence; the light rendering is not a production theme implementation.
