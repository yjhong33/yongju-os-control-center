# UX-12 Calendar edit follow-up

## 상태
- Ready — internal design review Pass, 2026-10-22. User reports Calendar Edit still fails after release1de3f54. Independent codex/ux-12-calendar-edit-fix, based on3f68e6a including its deployed source and proof. Existing same private Worker deployment approval applies.

## Goal and investigation
Trace actual UI/Edit permission, OAuth capability, target/ETag, saved operation and repeated edits. Do not assume prior synthetic single-save proof verifies all paths. Existing verification tab currently shows sign-in verification failure; preserve all tabs/session and do not replay callbacks or arbitrarily write real events. User symptom clarification is pending while independent code/reproduction work continues.

## Scope and design review
Reuse Calendar API/ops/cache and existing editor. Fix demonstrated contract gaps only: a successfully saved editor must not reuse its old operation key/ETag for a different later edit; permission-blocked edit must expose the existing safe reconnect action. Keep stable ID and verify-only behaviour while saving/unknown. Owner/role/nonrecurring/no-other-guests/ETag/manual_update/sendUpdates none bounds remain. No new scope beyond existing approved flows, schema, resource, migration, dependencies, real user event test or logout. Claude final layout already integrated; avoid redesign.

## Verification and completion
Reproduce before/after with built Worker, isolated D1 and synthetic Google. Cover primary/selected targets, two successive edits, no-change save, double click, unknown verify, lost grant/read-only/action; auth/state/cancel and KST boundaries through existing suites. Final validate:project, tsc, lint, node --test tests/*.test.mjs and build; affected390/1440 browser proof. Check Actions/current source before one fast-forward deployment, then Worker version/traffic/private gates. Report CODEX_RESULT_TEMPLATE; actual user symptom/root cause vs independently found defects and real-auth/write limits separate.
