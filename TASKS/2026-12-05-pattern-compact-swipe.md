# Compact pattern rhythm and direct chart swiping
Status: Completed

Owner requests smaller, calmer typography, a shorter chart and a more balanced composition, plus left/right swiping directly on the graph to navigate records. Refine the existing approved A layout: modestly reduce the tooltip/type/date circles/chart height and excess vertical gaps; align the date connector with circle centres and share tooltip/guide geometry constants. Keep44px hit areas and readable metadata. The plot and tooltip use one direction-locked relative pointer gesture with no initial jump, tap-to-inspect, native vertical scrolling, keyboard/range and date-button alternatives. Preserve staged sequential animation, accurate selected values, current/future semantics, replay, ko/en, Large zoom, both reduced settings and local API isolation.

Verify focused real-touch tests (swipe starting away from selection, both directions, tooltip/guide drag, vertical scroll and keyboard/date/drill-in),320/390/430/1440 and ko/en/reduced/Large; required UI audits, types/project validation/build. Inspect actual screens. Existing personal/friends deployment authorization persists for this corrective continuation; CI full877 source tests before personal activation and friends access/bundle checks, then record exact source/version proof. No onboarding, API/schema/auth/data changes, main/force push, new resources or fees.

Result: `TASKS/2026-12-05-pattern-compact-swipe-result.md`; same runtime2fe6321 on personal/friends,877/877 and7/7, both UI workflows and isolated touch/Large/reduced/local checks pass.
