# Codex Result Report — production upload failure

## Outcome
Root cause confirmed; minimal upload compatibility fix under review. Activation remains unverified.

## Scope and evidence
- Repository: yjhong33/yongju-os-control-center; production branch codex/mobile-deploy.
- Original failed run 42680514800, attempt 4, job 129472065542: release summary withheld raw output and reported authentication_or_permission without HTTP status or numeric code. It cannot establish an authentication root cause.
- Dedicated worktree /private/tmp/yongju-upload-fix preserves the original dirty worktree.
- PR #60 merge f94868b7f35c456ca6884e8c9730e5fc2635f500; application build and CI 42821938661 passed. PR was merged before CI finished; later success does not erase this ordering error.
- Instrumented deployment 42821957274 failed without an allowlisted HTTP event. Baseline version b1e59ed6-3a87-45bd-8094-982b54289405 passed all Secret/binding gates, including GMAIL_TOKEN_KEY=secret_text and DB=e04c7fec-66e9-439c-8c06-4ffd786b3bf1.
- Request target account 5969393c681c24f1c7ffffe855da74e8 and Worker yongju-os-private-trial match the existing Cloudflare dashboard and workers.dev subdomain.
- PR #61 extends instrumentation to Wrangler service preflight and strips ANSI controls before extracting numeric codes; only fixed reason identifiers are returned. No headers, bodies, query strings, cookies or token values are printed.

## Hypotheses A–F
A. Target account and Worker match the dashboard; baseline reads succeed. Identity/permissions of the exact GitHub secret cannot be inspected from GitHub.
B. No environment field is configured on the production job; both baseline and release receive secrets.CLOUDFLARE_API_TOKEN. Repository secret updated 2026-11-09T20:01:56Z; the original run was created before this and attempt 4 ended after it. Secret values were not read or compared.
C. Official Workers authorization docs list Editor for versions upload. Dashboard token summary shows Workers edit access on this account and no IP filter. This does not prove equality with the opaque GitHub secret.
D. --keep-vars and --strict are supported by pinned Wrangler 4.135.0. Strict mode can abort noninteractive uploads for remote conflicts before version creation; investigate using fixed identifiers.
E. Existing baseline Secret/D1/other binding gates pass. Candidate safety cannot be confirmed until upload succeeds.
F. Existing category detection scans all stdout/stderr for broad terms including scope/permission. It is a heuristic and cannot alone prove an API authorization error.

## Validation
- Diagnostic/security tests 9/9; validate:project pass.
- Application source build passed; PR #60 CI all checks passed. Application source unchanged by diagnostic follow-up.
- Production browser displays Curlio home, but direct Gmail labels API returns unauthenticated. Home display alone does not verify a valid owner session. Fresh Google login, authenticated CRUD/saves and provider labels success remain unverified.

## External effects and boundaries
No preview, token regeneration, permission changes, user record edits, D1 restoration or new resource. Only approved production pipeline executions. Raw Wrangler output remains withheld.

## Remaining
Identify actual HTTP/code or CLI reason, minimal fix and verified candidate activation; production feature checks must be reported separately from isolated CI results.

## Confirmed root cause (run 42825530246, job 129861720897)
The Worker is marked last_deployed_from=dash after dashboard edits. Wrangler 4.135.0 runs downloadWorkerConfig during versions upload and fetches routes and custom domains for a dashboard comparison. The same current Actions credential returns HTTP 200 for service, bindings, subdomain, environment, schedules and secrets, but HTTP 403 / Cloudflare code 10000 for:
- GET /accounts/5969393c681c24f1c7ffffe855da74e8/workers/services/yongju-os-private-trial/environments/production/routes
- GET /accounts/5969393c681c24f1c7ffffe855da74e8/workers/domains/records
Wrangler wraps the underlying errors, hiding the HTTP/code. The POST version upload never occurs. This is an unrelated routing metadata permission requirement in the CLI's dashboard preflight, not demonstrated version-upload permission failure, keep-vars failure or binding conflict.

A: wrong target account ruled out by matching dashboard and successful authenticated resource reads. B: Environment override absent; a fresh push run uses current repository secret and reproduces selective 403, not a stale rerun alone. Secret value equality with dashboard token remains opaque. C: version API permission not tested in failing path because POST is never reached. D: strict removal alone cannot avoid the preflight (metadata fetch happens first). E: baseline bindings pass, no candidate exists yet. F: permission category is directionally correct for the two reads but misleading when attributed to version upload; broad scope/permission keyword classification is fixed.

## Minimal compatibility fix
Keep Wrangler 4.135.0 for builds, baseline/candidate inspection and activation. Add pinned npm alias wrangler-upload=wrangler@4.100.0 for candidate upload only: its official source does not download dashboard routing metadata during versions upload. Keep --keep-vars; remove the modern --strict CLI conflict flag on this legacy upload path. Strict binding inheritance remains in the API request (bindings_inherit=strict), and the independent pre/post Secret/D1/full binding identity/plaintext comparison gates remain mandatory before traffic activation. No token or permission change is required by this workaround. Diagnostic probes become opt-in.

Mocked CLI regression verifies a dashboard-origin Worker reaches POST versions without routes/domain reads. Actual Cloudflare authorization remains enforced on that POST; this is not token impersonation or a 403 bypass. New candidate must pass existing gates before activation.

Cloudflare references: https://developers.cloudflare.com/workers/authorization/workers/ (Editor sufficient for existing Worker versions and bindings); https://developers.cloudflare.com/api/resources/workers/subresources/routes/methods/list/ (routing reads accept Workers Routes Read/Write). The failing legacy /domains/records and service-routes endpoints are not the documented public endpoints, so an exact minimal permission for both is not proven; no speculative permission expansion is requested.
