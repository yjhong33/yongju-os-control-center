# Codex Result Report — UX-14

## Outcome
- 상태: Partial — implementation and final local checks complete; deployment and actual device confirmation tracked below.

## Changes
- Tab swipe: removed opacity entrance and delayed repeated page scroll corrections; header/panel scroll reconciled in layout effect before paint. Locally clip translated panels, preserve vertical/inner horizontal gestures and reduced motion.
- Reopen: atomic CAS-protected PATCH promotes done→todo to next only when no other live next task exists; updates life_projects.next_action in same batch. Existing explicit next task remains selected. No migration or provider writes.
- Home: bounded carousel width, no negative inline track margins; prevent horizontal root/track overscroll chaining without locking zoom or hiding the document overflow.

## Verification
- Targeted steps API: 3/3 Pass, including new reopen/other-next/stale-version regression.
- Initial built Worker browser: 360/390/430 Pass, actual UI Reopen → Home → reload, bidirectional patent swipe, no data-enter opacity animation, no horizontal document movement/width growth during touch drag, root/track overscroll settings.
- Typecheck and targeted lint: Pass.
- Final source full suite/build/browser results pending below.
- Browser uses synthetic owner and isolated D1 with headless installed Chrome. Real Android compositing/elastic overscroll has not been directly verified.

## Boundary
- Existing private Worker only. No main merge, new resource/cost, schema, credentials, OAuth, external messages, source data cleanup or arbitrary production task mutations.
- Local screenshots .sites-runtime/ux14/home-{360,390,430}.png.

## Follow-up — YH manager launch and owner sign-in
- User-authorized scope extension: YH manager mobile name, dark launch artwork with existing YH mark, preferred Google owner login.
- Manifest/application metadata/apple title/theme background updated; existing favicon kept and rasterized at 192/512 for installation. Authenticated manifest link uses credentials, gateway remains enforced.
- Data-free home JS/data loading state displays charcoal launch screen without artificial delay; failures remain actionable. OIDC failure pages use same dark brand.
- Authorization adds login_hint from server-configured ownerEmail; no email in client/manifest/static shell, no prompt=none loop, session TTL and state/nonce/PKCE/token/owner verification unchanged. Google may still require interaction.
- Integrated upstream Calendar edit handoff d5d3806 before final build.
- An initial full run overlapped a rebuild and failed when dist/server was replaced; its results are invalidated. Final build completes before full suite/browser tests.
- Final browser assertion exposed the older .v2-project-panel fade-in (opacity ~0.35 immediately after change); removed this as well instead of relaxing the opacity assertion.

## Final integrated checks
- Final build Pass, private data-free shells 6. validate:project, typecheck, targeted eslint and diff-check Pass.
- Final unit suite: 471/471 Pass, 0 failed, after build (no concurrent dist regeneration).
- Final built browser: 360/390/430 Pass, UI reopen→home→reload, immediate panel opacity=1, swipe clipping/document scrollX, manifest name/background, launch heading/document title.
- Launch screenshot .sites-runtime/ux14/yh-launch.png visually inspected. Existing logo and minimal charcoal design retained.
- Real-device Android elasticity/compositing and Google account interaction remain unverified; no claim of guaranteed silent sign-in.

## Integration follow-up
- Calendar notes-only title-preservation change 7dfa43c integrated in merge d220b328da3a8812e39795b2885b93596fdd67ca.
- Rebuilt integrated source and reran UX-14 mobile browser and calendar-edit.browser: both Pass. Calendar test verifies no-change save, ETag/op ID advancement, notes-only whitespace preservation and unknown-result requery without redispatch.
- An extra isolated 1440 desktop probe stalled during fixture initialization and was terminated (only owned probe processes). It did not produce desktop screen verification; no desktop success is claimed.
- Release workflow: https://github.com/yjhong33/yongju-os-control-center/actions/runs/39725846636 . Status recorded after completion below.

## Deployment completion
- GitHub Actions 39725846636: success; release d220b328da3a8812e39795b2885b93596fdd67ca, CI471/471 Pass, 0 failures; build and private gates passed.
- Worker 3c418f77-3181-4262-8aba-9a082b462f61 deployed 2026-10-22 14:07:43 KST, existing target https://yongju-os-private-trial.yongju5138.workers.dev/ . Fresh anonymous root GET303 preserves auth boundary.
- Actual Android gesture/OS splash, authenticated owner UI, and silent Google sign-in remain user-device checks; deployment success alone is not their verification.
