# D1-TOKEN — 배포 사전검사 자격증명 입력 처리

- Status: Ready — user explicitly requested resolving the failed trial deployment; scoped implementation and remote verification authorized.
- Branch: codex/d1-token-preflight-fix-20261021; isolated worktree preserves UX-04 original's uncommitted reports.
- Baseline: 18ac9dbb6ec900b686edca2bc0b3bde2e0a4fdaa on existing codex/mobile-deploy.
- Design review: Pass. Credential is data only; accept raw legacy/scannable token, quoted/Bearer wrapper, or the exact official Cloudflare user-token verification curl example. Never evaluate shell input. Reject arbitrary commands, wrong destinations, ambiguous values and global-key prefix without displaying input.
- Scope: preflight helper, early CI input validation, related tests and result record. No schema/SQL, token registration, permission expansion, Worker business logic or external business writes.
- Verification: related tests; document validation; build; diff check; existing hosted full tests and final deployment/private-route gates.
- Completion: actual Actions run passes input validation and read-only migration verification, then deploys the same private Worker. If credential remains invalid/revoked, user replaces GitHub secret directly; do not bypass preflight or fall back to deploy credential in CI.
- Credential-format source: https://developers.cloudflare.com/fundamentals/api/get-started/token-formats/
