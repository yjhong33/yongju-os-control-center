# Codex Result Report — pattern callout

## Outcome
Status: Completed. Today/future placeholders and selection information now follow the completed historical bars/average line. The selected bar connects to an information tooltip that can itself be dragged through history.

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
- [x] Final friends verification and existing-target rollout proof.

## Scope and authorization
Onboarding and backend/auth/data contracts unchanged. No schema, new resources, fees, AI assets or real-user writes. Existing user authorization covers concrete screen review then the same personal/friends rollout. Tests use synthetic local fixtures; no physical-iPhone or real-account OAuth claim. Proof-only successor remains on the working branch after release.

## Verified release proof
Both existing release branches deployed exact source `fa3694d314670f859f9c85608bdd3904cdec6b3e`. No force push/main merge or migrations added.

| Target | Workflow/job | Result |
|---|---|---|
| Personal | [47458370226](https://github.com/yjhong33/yongju-os-control-center/actions/runs/47458370226), job145477475092 | Success,877/877,0 failures. Source/Secret/D1 checks, activation and private-access steps pass. Worker `b5812332-d344-42ab-8a37-2dee8d0f2c96`. |
| Friends | [47458370048](https://github.com/yjhong33/yongju-os-control-center/actions/runs/47458370048), job145477475175 | Success,7/7 access tests, bundle check pass, no migrations to apply. Worker `d2657199-34df-4088-a955-7c1bd18e2e4f`; curlio deployment confirmed. |
| Personal UI | [47458370107](https://github.com/yjhong33/yongju-os-control-center/actions/runs/47458370107) | Success. |
| Friends UI | [47458370007](https://github.com/yjhong33/yongju-os-control-center/actions/runs/47458370007) | Success. |

Personal: https://yongju-os-private-trial.yongju5138.workers.dev/
Friends: https://curlio.yongju5138.workers.dev/
Actual synthetic rendered screen shown before promotion: `.sites-runtime/insight-interactions/explore-390-motion.png`. Final friends touch checks also cover dragging the connector above the bars; local example inspection remains API-free. Geometry checks use atomic rectangles to avoid sampling different frames during a panel entrance; all bounds/assertions remain unchanged.

No remaining requested work. This proof-only successor stays on the working branch; do not redeploy documentation.
