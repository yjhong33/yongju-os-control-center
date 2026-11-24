# First-run review (onboarding · first Home · loading) — 2026-11-24

Goal (user): open the app and think "pretty — so this is how it's used", without a long tour or an empty screen.
Reviewed on the friends build (Curlio), where onboarding runs; the personal app is its beta.

| Area | Found | Changed |
|---|---|---|
| Cold start on a slow connection | Until the stylesheet arrives the page barely renders frames, so the launch motion froze on frame one: a faint ring left of centre, the wordmark still faded out (seconds on 3G) | First frame is the whole lockup (no fade-ins, only the small rise/turn); the lockup stays hidden until its wordmark has streamed in (`app/layout.tsx`) |
| Onboarding length | Welcome + 6 steps + Ready = 8 screens; Calendar and Gmail each had a screen | Calendar and Gmail share one Connect screen (one row each) → 5 steps; old saved progress resumes on Connect |
| First Home | Filled by onboarding (habits, this week, 30 Days) but no hint what to do first | Start guide card: 3 things to try (check a habit · look at Calendar · look at Projects), ticked automatically when done, closable (`start-guide.tsx`) |
| Language | Onboarding in Korean, Home section titles and empty states in English | Home titles/empty states, Edit Home and Reorder projects follow the language setting (Korean by default) |

Not changed here (follow-ups): tab bar labels are still English; React hydration warning #418 on SSR pages (dates are
formatted in English on the server and Korean in the browser, `lib/ui-locale.mjs`).
