> Owner withdrew this introduction after its successful deployment. This document is historical. Current action: `TASKS/2026-12-14-revert-reference-intro.md`.

# Codex Result Report — reference introduction

## Outcome
- 상태: Completed
- Added a manual, three-page introduction to the signed-out app beginning, following the supplied clean image-led reference in the current mineral palette. One centered26px/500 headline,14px supporting line, one hero visual, three44px dot targets and52px pill action. No automatic advance or arrival-hidden text/buttons. Last Start/Skip opens existing Google/guest/Kakao entry choices; Google remains white.
- First alpine scene, then the actual current pattern explorer captured from fictional demo records (marked example), then meadow/restart. KO/EN graphics and text. Root contains no account input or private requests.
- Finishing the introduction marks only `culio-intro-seen` in session storage. Fresh guest/account setup skips the old repeated introduction and begins at name; saved setup drafts/completed records take precedence. Actual provider URLs, returnTo/invites, legal links, authenticated Home, guest storage and all save APIs remain unchanged.

## Changed files
- `lib/oidc/landing.mjs`, `public/onboarding/intro.js` and four exact public introduction assets (`intro.js`, meadow image, two locale pattern PNGs).
- `lib/oidc/auth.mjs` exact static asset allowlist only; no directory or data/API expansion. CSP retains self-only script/img and no inline script.
- `app/onboarding/onboarding-flow.tsx` reads the session-only tour marker after saved state resolution.
- Owner design rule and related root/auth/guest tests; `manual-welcome-entry.browser.mjs` now verifies the new manual tour instead of the superseded orbit landing.

## Verification
- Types and project validation pass. Both personal/friends builds pass; same runtime8f5bd91 (db12a11 only adds tests and an accurate comment).
-11 focused source tests pass. Final9 auth/guest Worker tests pass, including every new exact public asset and sibling/private denial.
- Personal actual built Worker browser320Large/390/430English reduced/1440English and390×667 pass, including real touch swipes both ways, explicit dots/Next/Start/Skip, resize, delayed JS/image, no autoplay/overflow/private API reads, JS-off anchor navigation. Screens reviewed390/320; board `/workspace/outputs/intro-onboarding.png` generated from actual screenshots. Friends same five-case browser and JS-off checks pass, including real fresh setup skipping the old tour, name draft reload, habit creation/check, root reentry preserving records, and keyboard paging/resize. Spacing/design audits pass. Final polish rerun passes: its first run scanned the still-visible pre-existing launch cover during CPU contention and reported its Moment Lab brand as English; the audit now explicitly waits for that cover to be hidden before scanning the actual screen, keeping all language/geometry gates unchanged.

## Completion
- [x] Three simple consistent pages, no new decorative orb or invented analysis UI.
- [x] Manual navigation, reduced motion, immediate copy/buttons, native JS-off fallback.
- [x] Final friend setup/record preservation and full UI gates.
- [x] Both existing authorized Worker activations.

## Assumptions and limits
- Existing signed-in accounts retain their normal app entry; this is the signed-out first-contact introduction.
- Pattern hero is a static screenshot of real UI with fictional records, not personal live data. Existing actual interactive charts remain in the app.
- Physical Safari and live provider consent are not claimed. No new API, schema, resources, billing, auth bypass or private data copies. Existing release branches only; main untouched.

## External impact / next action
- Both existing authorized release Workers activated after final checks; actual run/Worker versions are recorded below. No extra user permission needed within the session's established rollout scope.

## Release candidate
- Runtime8f5bd91;593c958 only adds test/readiness proof and docs. Final local polish/spacing/design, both intro browser matrices, types/builds/docs and9 auth/guest checks pass. Both existing Workers activated from report-only successor db1999f, as recorded below.

## Remote release evidence
- Source db1999f5d6d778db6f2e5f2b328e7364fb8dad73 promoted atomically to both existing release refs.
- Friends run49275083518 success: Workeracf2ea18-8deb-4056-abc0-41c61417e0c4,7/7, bundle check passes, no pending migrations.
- Personal/friends UI runs49275083638/49275083427 both success; actual polish/spacing steps pass. Personal full deploy49275083800 success: Worker5ac290b5-eac3-4f57-9b45-f4a7f8e9e257,902/902, existing migration-history/Secret-D1 bindings/activation/private access all passed.

- Required gates all pass. Later completion/handoff commit is proof-only, not a new runtime rollout. The root/app introduction and its assets are the tested source; no changes to data, auth contract, service resources or main.
