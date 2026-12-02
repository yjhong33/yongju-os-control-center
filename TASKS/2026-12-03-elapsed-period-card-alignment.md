# Project period elapsed and aligned card footers

Status: Ready. Owner clarified that the large card percentage means elapsed project/challenge period, not daily habit or task completion (day 10 of 30 = 33%). Mixed Home habit/goal cards must share the same number baseline and bottom inset.

Use one calendar-based inclusive period calculation for every card: clamp before-start to 0 and after-end to 100, show the day fraction with an explicit period-elapsed label. No period means a dash and a short unset-period label, never a task-derived fallback. Preserve task counts, task actions, project colour, Home two-column layout and existing progress-cell semantics. Fix the growing habit body/footer so it fills the same row height as goal cards; check normal/large text and mixed content lengths.

Verify domain boundaries/leap/invalid periods, Home/Projects ko/en 320/390/430/1440 plus narrow Large text, mixed-type footer baselines, unknown/full periods, and independence from check completion. Required docs/types/build and polish/spacing/design audits. Deploy only the personal app, leave friends unchanged, and always notify the owner after actual activation.
