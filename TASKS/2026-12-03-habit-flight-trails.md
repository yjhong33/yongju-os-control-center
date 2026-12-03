# Habit flight trails and insight motion

Status: Ready

Owner: rounder habit ribbons, show only completed portion (including 76%) as a dark-to-bright flight trail ending at an icon slightly wider than its band. White edges, stronger shading; lower legend to make room. Follow-up: borderless translucent grey popup grip, smoother pull/release, chart reveal starts on each entry. Latest: comparison rails communicate rightward progress toward 100%, not a lone point.

Scope: concentric circular ribbon geometry truncated at real rate, restrained mineral gradient per trail with brighter icon end, no unknown/remainder fill, semantic glyph/legend. Taller plot and lower legend; preserve real counts/positions and zero/null. Popup grip retains keyboard focus accessibility via contrast only, 44px hit area; requestAnimationFrame drag updates and cancel-safe return/exit animation with motion reduction. Replay date-bar reveal on popup mount without animating future/missing data as completed. Comparison adds a thin zero-to-rate fill, right-only destination arrow and 0/100 end labels, real values/counts unchanged.

Validation: geometry unit checks (zero/null/clamp/end boundaries/shared circles), focused ko/en 320/390/430/1440/Large flow including ties, partial tail emptiness, popup repeated entry/drag/cancel/reduce/Back focus; project/type/build, three UI audits, first-viewport budget. Existing personal Worker only, FF deployment, exact source/binding/private-access proof. Friends excluded. No new API/data migration/cost/permissions.

Owner additions: last wave point slightly larger (5→6px), halo roughly doubled (8px/2px→16px/4px); inset actual endpoint to keep full glow within card while contour continues to edge. Review overall graph/card motion: extend existing SurfaceMotion to insight/project cards and start finite chart reveals on viewport entry; no invented values, no looping decorative sweeps, cancel on system/app reduced motion, retain readable content if observer unavailable. Thin progress rail fills reveal from zero, with real percentage unchanged.
