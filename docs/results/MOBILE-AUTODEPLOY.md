# Codex Result Report — MOBILE-DEPLOY

## Outcome

- Status: Partial. Dedicated GitHub deployment branch and workflow registered; hosted deployment awaits one-time API token registration and actual Actions success evidence.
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
- Actual hosted workflow/deployment: pending; local checks are not reported as remote success.

## Remaining conditions

- User creates and enters deployment API token directly in GitHub encrypted secret; API-token values must never enter chat, Git or logs.
- Existing account ID and free-only confirmation variables are configured through GitHub UI; verify saved state before hosted run.
- New schema/migrations require separate reviewed database procedure; arbitrary branch push does not deploy.
- Free included minutes and cloud task quotas can stop work. A configured boolean is evidence bookkeeping, not a billing enforcement mechanism; actual account budget provides the paid-usage stop.
- Post-deploy smoke failure reports failure but does not automatically roll back database or code. No actual rollback performed.
