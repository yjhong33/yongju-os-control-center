# Codex Result Report — MOBILE-DEPLOY

## Outcome

- Status: Completed. Dedicated GitHub deployment branch and workflow registered; actual GitHub-hosted deployment succeeded without a local runner.
- Repository: private yjhong33/yongju-os-control-center. Deployment branch: codex/mobile-deploy. Existing main and original Sites unchanged.
- Target: existing yongju-os-private-trial Worker and existing D1 binding only. No schema, migration, runtime secret or user-data changes executed.

## Changes

- .github/workflows/mobile-deploy.yml: hosted Ubuntu, serialized deployment, fixed branch, free-confirmation gate, full tests/typecheck/build, credentials only on deploy step, private-access smoke checks.
- scripts/prepare-mobile-deploy.mjs and mobile-deploy-schema.json: fixed Worker/DB, preserve remote vars, reject schema/migration changes and unexpected public-asset or route configuration.
- tests/mobile-deploy.test.mjs: fixed destination, settings preservation, migration and authentication configuration rejection.
- Existing test fixtures: explicitly create the provenance table for historical isolated fixtures; retain provenance after legacy rollback; include shipped 0015/0016 and existing export provenance table count. No failing tests skipped.
- app/home-view.tsx: declare existing provenance response field in the library prop type. Runtime unchanged.
- AGENTS.md, docs/CLOUD_ENVIRONMENT.md and docs/MOBILE_DEPLOY.md: exact scoped mobile deployment authorization and Mac-independent operating instructions.

## Validation

- Full node unit/isolated Worker suite: 371/371 pass. Loopback-network permission required on local machine; hosted Ubuntu does not use this local sandbox.
- New deployment tests: 3/3 pass; schema changes/new migration and incorrect Worker/auth settings stop preparation.
- pnpm build, pnpm exec tsc --noEmit, pnpm validate:project, git diff --check: pass.
- Actual built configuration generation: pass. It generates a Git-ignored file and does not mutate remote state.
- GitHub account UI: Free, 0/2,000 included minutes, paid Actions budget $0/Usage blocked. No paid changes made.
- Hosted run 39366173072: Success, 371 tests / 371 pass / 0 fail, typecheck, document validation, build, configuration gate, deploy and private-access smoke all pass. Duration 2m35s.
- Run: https://github.com/yjhong33/yongju-os-control-center/actions/runs/39366173072
- Deployed source: 2b1af4ca10082893e4a2d9de765b51f6e3f4fe57. Worker: dd0a55a1-a9ff-40bb-abd5-4fcf1f2abd8a, 2026-10-20 12:50 KST.
- Initial setup runs failed safely before deployment: free confirmation absent, then built-Worker tests ran before build. Corrected ordering to validate → build → full tests → deploy. No tests skipped.

## Remaining conditions

- User created and entered deployment API token directly in GitHub encrypted secret. Agent verified the secret name only; value never read or copied.
- Existing account ID and free-only confirmation variables saved through GitHub UI and verified.
- New schema/migrations require separate reviewed database procedure; arbitrary branch push does not deploy.
- Free included minutes and cloud task quotas can stop work. A configured boolean is evidence bookkeeping, not a billing enforcement mechanism; actual account budget provides the paid-usage stop.
- Post-deploy smoke failure reports failure but does not automatically roll back database or code. No actual rollback performed.
