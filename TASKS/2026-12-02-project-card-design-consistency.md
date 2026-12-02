# Full-width cards, coherent summaries and clear habit suggestions

Status: Ready — owner requests common full-width box design; habit card loading parity, consistent current-cell pulse/border and post-grid content order; remove habit rule pinning, emphasize suggestions, fix bottom haze and align typography with Home.

Use the existing page gutters, full-width mobile project/Home cards and habit panels, consistent status → next task → resources summaries. Read the existing aggregate today endpoint alongside project-list reads instead of serial per-card period/day requests for active habits; preserve failure fallback, existing stored data, checking and navigation. Standardize current progress indicators without changing their meanings or 2.4s reduced-motion-aware pulse.

Habit suggestions remain read-only; remove rule buttons/state/display without deleting stored user content. Present the key action and existing evidence with restrained emphasis. Use Home's platform font and title/body/meta scale. Fix haze by filtering only a painted scene layer, disabling the broad bottom fade, and keeping dock/content above it. No new API, migration, permissions, cost or resources.

Validate types/build, relevant unit checks and meaningful browser scenarios covering active-habit aggregate loading, goal/habit card anatomy and markers, responsive full-width surfaces, suggestions and bottom-scroll dock clarity, languages/large text, existing polish/spacing/design audits. Deploy only to the already authorized private Worker and retain exact activation/access proof.
