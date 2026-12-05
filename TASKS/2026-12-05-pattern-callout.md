# Pattern chart staged present and connected draggable callout
Status: Completed

Owner wants the right-hand today marker to appear after the historical bar animation, and an Oura-reference connected vertical guide with information at its end, draggable onto historical bars to inspect the selected day.

Scope: existing pattern-record explorer only. Shared timing drives actual historical bars first, then today/future placeholders and the selection guide/tooltip. Tooltip date/rate/count connects to the selected bar and is draggable without a jump, with native range, keyboard/previous-next alternatives and record drill-in retained. Clamp tooltip at narrow edges and reserve headroom; preserve vertical scrolling, chart-type gesture ownership, local API isolation, today/future/unknown semantics and reduced-motion preferences. Keep date/weekday/weather/period/modal/route replay. No onboarding, data/API/schema/auth changes.

Verify timeline helper, real touch tooltip drag and chart scrubbing, exact selected-day values, edge/resize320/390/430/1440/Large, ko/en, system/app reduced, filter and popup replay; build/types/project validation and required UI audits. Show actual render and use existing authorization for same personal/friends rollout, then record exact source/Worker proof. No new resources, main/force push or real-user data writes.

Result: `TASKS/2026-12-05-pattern-callout-result.md`; deployed sourcefa3694d on personal/friends,877/877 and both UI server runs pass.
