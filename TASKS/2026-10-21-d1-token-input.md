# D1-TOKEN — 배포 사전검사 자격증명 입력 처리

- Status: Completed — hosted run 39453847842 passed credential normalization, 398/398 tests, build, exact read-only migration-history comparison, deployment and private-route checks.
- Branch: codex/d1-token-preflight-fix-20261021; isolated worktree preserves UX-04 original's uncommitted reports.
- Baseline: 18ac9dbb6ec900b686edca2bc0b3bde2e0a4fdaa on existing codex/mobile-deploy.
- Design review: Pass. Credential is data only; accept raw legacy/scannable token, quoted/Bearer wrapper, or the exact official Cloudflare user-token verification curl example. Never evaluate shell input. Reject arbitrary commands, wrong destinations, ambiguous values and global-key prefix without displaying input.
- Scope: preflight helper, early CI input validation, related tests and result record. Remote operation is only `SELECT name FROM d1_migrations ORDER BY id`, exact-compared with source migration files. No DDL, DML, token registration, permission expansion, Worker business logic or external business writes.
- Findings: run 39453430451 confirmed the existing GitHub secret is the dashboard verification command, not a raw token. Input normalization passed without disclosing the value. The run was cancelled before migration preflight/deployment after source inspection showed Wrangler `migrations list` calls `CREATE TABLE IF NOT EXISTS`. Replace it with `d1 execute` of the fixed metadata SELECT; missing, extra, duplicate or unreadable history blocks deployment.
- Verification: related tests; document validation; build; diff check; existing hosted full tests and final deployment/private-route gates.
- Completion: actual Actions run passes input validation and read-only migration verification, then deploys the same private Worker. If credential remains invalid/revoked, user replaces GitHub secret directly; do not bypass preflight or fall back to deploy credential in CI.
- Credential-format source: https://developers.cloudflare.com/fundamentals/api/get-started/token-formats/
- Deployed source: 6426f4eebdd46742c4d756d3545d416d20414b2f. Worker version: 1a941f74-271c-40be-a60d-7de82d9cbb8a. Time: 2026-10-21 01:04 KST.
- No token replacement/permission expansion, migration application, user-data writes or external business writes performed. Gmail setup and first actual Cron invocation remain outside this fix's completion evidence.
