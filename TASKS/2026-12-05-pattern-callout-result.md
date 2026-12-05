# Codex Result Report — pattern callout

## Outcome
Status: final verification/release in progress. Today/future placeholders and selection information now follow the completed historical bars/average line. The selected bar connects to an information tooltip that can itself be dragged through history.

## Changed files
- `pattern-record-explorer.tsx`: shared playback, responsive clamped tooltip, SVG tether/vertical stem, pointer capture with native vertical-scroll ownership and no initial grab jump; range/keyboard/previous-next/exact record navigation retained.
- `expressive-motion.css`: reserved tooltip headroom, quiet light information capsule, staged today/future/selection arrival, explicit motion-reduction/static fallback; plot/guide scrubbing underneath the tooltip.
- `lib/ui/pattern-playback.mjs`: historical/average-line completion boundary, bounded future placeholder delays; no stored data mutation.
- `surface-motion.tsx`: inline examples observe the full pattern plot as one timeline; focused modal playback stays independent.
- Focused unit/browser checks, current UI rules and handoff document the new behavior.

## Verification
- Personal build/type/project validation and7 focused timing/localisation tests pass. Friends build/bundle check passes.
- Browser coverage passes390 motion,320Large/app reduction,1440/system reduction and430English: today/callout hidden before the historical timeline ends; tooltip touch drag across five past bars; first-day clamp and connector joins; native chart touch/keyboard browsing, correct selected date/value and record drill-in, date/period/route/popup replay.
- Date/weekday/weather sequential playback and reduced modes pass.
- UI polish, spacing and design audits pass. Final friends tooltip/connector touch and local API-free checks pass after rerunning their launch interrupted by workspace reattachment. The final connector-wide scrub plane and bounded future cascade are included in this friends build.
- Rendered evidence: `.sites-runtime/insight-interactions/explore-390-motion.png`, plus320Large and1440 reduced screenshots; show actual output before rollout.

## Acceptance
- [x] Present/selection information follows the whole historical animation.
- [x] Connected draggable information callout and retained input alternatives.
- [ ] Final friends verification and existing-target rollout proof.

## Scope and authorization
Onboarding and backend/auth/data contracts unchanged. No schema, new resources, fees, AI assets or real-user writes. Existing user authorization covers concrete screen review then the same personal/friends rollout. Tests use synthetic local fixtures; no physical-iPhone or real-account OAuth claim. Proof-only successor remains on the working branch after release.
