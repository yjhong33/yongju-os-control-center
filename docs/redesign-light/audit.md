# Light mode audit (Phase 0, 2026-10-25)

Evidence: `docs/evidence/light-redesign/before/` — every screen in light and dark at 390 and 1440 (built Worker, isolated
D1, synthetic data and synthetic Google Calendar; `node tests/light-redesign-capture.browser.mjs before`).

## Findings (light only)
| # | Where | Problem | Why it matters |
|---|---|---|---|
| 1 | Page | Green/amber radial glow over a grey-green page (`--v2-glow-*`) | Reads as a tint or dirty screen, not a calm page; dark-mode idea carried into light. |
| 2 | Every card | 1px outline **and** shadow on every surface | Double edges make the page look busy and boxy. |
| 3 | Next Actions, Projects | Card fill 10% project colour + 30% coloured border | Four pastel blocks compete; colour stops meaning "which project". |
| 4 | Today all-day | Solid 16% blue block | Heaviest element on Home although it is just two rows. |
| 5 | Section heads | Rule under every section title, icon in role colour | Extra lines; icons compete with the titles. |
| 6 | Buttons | Neutral buttons are outlined pills; Confirm repeats a teal outline per row | Many outlines; the eye does not find the one main action. |
| 7 | Disabled buttons | Primary at 55% opacity (washed teal) | Looks broken rather than "not yet". |
| 8 | Fields | 1px outlined fields + 2px offset outline on focus (double ring) | Heavy; not the filled iOS style used elsewhere. |
| 9 | Segmented controls | Selected label teal; track and thumb low contrast | iOS keeps the selected label ink; teal there reads as a link. |
| 10 | Tabs (project, settings) | Grey band behind underline tabs | Band comes from the page glow; looks like a separate toolbar. |
| 11 | Bottom bar | Outline + strong shadow | Heavy for a floating bar. |
| 12 | Calendar | Event boxes with tinted fill + border + bar | Three cues for one meaning. |
| 13 | Settings | Section title duplicated under the tab with a rule | Redundant line. |
| 14 | First paint | `#F2F2EF` boot colour | Must match the new page colour to avoid a flash. |

Dark mode is the baseline and is not changed.
