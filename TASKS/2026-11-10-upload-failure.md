# TASK — production upload failure diagnosis

## 상태
Running (design Ready passed). Owner Codex; 2026-11-10 user explicitly authorizes diagnosis, minimal fix, PR merge and existing production Actions deployment.

## 목표·입력·흐름
Resolve repeated versions upload failure using run 42680514800/job 129472065542, existing release script and pinned Wrangler. Preserve private access, production D1 and all bindings.

## 요구사항·데이터·도구
Capture only allowlisted Cloudflare request path, response HTTP status, numeric API error code and fixed error category. Use Node diagnostics_channel without headers, bodies, cookies, tokens or query strings. No raw error/debug logs. GitHub repository secrets remain unchanged. Existing release safety gates remain mandatory.

## 오류·재시도·구현
One instrumented execution to identify failure; no unchanged repeated retries. Correct only proven cause; inspect and test before release. No preview, user record mutation, DB restore, new resource, scope or cost.

## 검증·완료조건
Release diagnostic/security fixtures, validate:project, build and existing Actions checks; verify candidate/active version, secret_text GMAIL_TOKEN_KEY and unchanged DB. Authenticated product checks only with available owner session; report unverified separately.

## 승인·중단·결과
Stop dependent deployment on proven missing external permission and report exact endpoint/permission. Never request secret values in chat. CODEX_RESULT_TEMPLATE.md result with A–F evidence and production outcome.

## 설계 검토
Pass, Codex 2026-11-10: bounded instrumentation of existing approved pipeline; metadata allowlist, no new authority or data writes. Independent branch codex/upload-failure-fix based on actual production source c8502d3, because main is unrelated legacy source.
