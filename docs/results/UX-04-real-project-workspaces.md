# Codex Result Report — UX-04

## Outcome

- 상태: Partial
- 한 줄 결과: UX-04 backend/UI integration, additive D1 changes, and local validation are complete and pushed. Existing deployment workflow stopped safely because its Cloudflare API token cannot query D1 (error 7403); the Worker was not deployed. Live Gmail also awaits its dedicated OAuth setup and owner consent.
- Worktree: `.sites-runtime/ux-04-project-workspaces`
- Branch: `codex/ux-04-real-project-workspaces`
- Baseline: `origin/codex/mobile-deploy` at `5b7ad7b8999732cfeefec22accc65a3934afc31d`; Claude UX-04 source was read-only at `d921652` (`claude/UX-04-work-projects`). Neither source worktree was modified.

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| `app/api/gmail/**`, `lib/gmail/**`, `worker/private-api.mjs`, `worker/cloudflare.ts`, `cloudflare-env.d.ts` | Gmail 전용 OAuth/read-only API, 선택 라벨·프로젝트 binding·수집 및 status 연결 |
| `app/api/project-modules/**`, `lib/projects/project-module-api.mjs` | 계정별 workspace 연결을 server DB로 유지 |
| `lib/projects/project-mail-actions-api.mjs`, 관련 프로젝트 UI | 원문 근거가 있는 메일 요청 후보 편집·수락·취소·복구와 기존 project step의 멱등 연결 |
| `lib/projects/program-api.mjs`, `app/components/v2/project/patent-project-workspace.tsx`, `worker/cloudflare.ts` | 확인된 공식 출처 추적과 앱 내 마감 알림; 주간 source check는 실행당 2 URL로 제한 |
| `app/components/v2/project/**`, `app/components/v2/lam/lam-project.tsx`, `app/projects/projects-screen.tsx`, `app/settings/settings-screen.tsx`, `app/components/v2/v2.css` | Claude UX-04 화면을 실제 사용자별 API에 연결하고 Lam/특허 workspace 제공 |
| `db/schema.ts`, `drizzle/0017–0020*`, `drizzle/meta/*`, `scripts/mobile-deploy-migrations.json` | append-only workspace/Gmail schema와 정확한 migration hash guard |
| `.github/workflows/mobile-deploy.yml`, `scripts/prepare-mobile-deploy.mjs`, `scripts/assert-mobile-d1-migrations.mjs`, `wrangler.jsonc` | 원격 migration 상태 선검사, 승인된 두 Cron 등록, 기존 schema guard 유지 |
| `tests/**`, `docs/contracts/ux-04-work-projects.md`, `docs/contracts/project-workspaces-user-intent.md`, TASK | 소유권·멱등성·오류·source 경계와 실행 증거 |

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| UX-04 관련 테스트 | Pass | 16/16; owner scope, Gmail mock/empty, candidate evidence and dedupe, cron source/deadline separation |
| `node --test tests/*.test.mjs` | Pass | 393/393, 0 failures, final code state |
| `pnpm validate:project` | Pass | Project documentation validation passed (13 files) |
| `pnpm lint` | Pass with warnings | 0 errors, 29 existing warnings; no rule suppression added |
| `pnpm exec tsc --noEmit` | Pass | No TypeScript errors |
| `pnpm build` | Pass | Production client/server build completed; Gmail and workspace API routes present |
| `git diff --check` | Pass | No whitespace errors |
| Trial D1 backup/isolated restore | Pass | Export 114,887 bytes, SHA-256 `6490e08e2498e41a5adee3f621405aa3ad1128868d23407e7836cf47278cdad3`; all 41 pre-existing application tables row-compared equal after restore, integrity `ok`, FK violations 0. Backup resides outside repository in a permission-restricted temp directory. |
| Trial D1 migrations | Pass | Existing history checked, 0017–0020 applied in order on the same trial DB; final pending list empty. No SQL is run by deployment workflow. |
| GitHub Actions deployment | Blocked | Run [39445079038](https://github.com/yjhong33/yongju-os-control-center/actions/runs/39445079038), source `3ea6f01787ea2566f75c8b1854fad5e79e90dc80`: source validation, build and tests passed; the read-only D1 preflight was denied by Cloudflare with error 7403 (account invalid or token not authorized for D1 query). Worker deploy and private-route check were skipped. The local authenticated Wrangler identity separately read the same trial D1 migration history with no pending entries. Guard was not bypassed. |
| Browser suite | Not run | Playwright is not installed in this worktree. The browser test now exercises real project-module API calls; authenticated trial UI check is still pending deployment. |
| Follow-up preflight change | Pass locally, not pushed | Added a distinct D1-read-only secret path after the CI failure; `node --test tests/mobile-deploy.test.mjs` passes 7/7, `pnpm validate:project` and diff check pass. It requires explicit review of account-wide D1 Read before push. |

## 완료조건 판정

- [x] User-scoped workspace links include Lam, development history and patent workspaces; existing links are not guessed by title.
- [x] Gmail backend is read-only and supports selected labels, bounded paging/dedupe and existing Lam lesson parser reuse. Mock tests do not count as Gmail connection evidence.
- [x] Mail request candidate can be reviewed/edited before accepting; acceptance creates one existing project step with source evidence and idempotency. No payment, reply or submission is executed.
- [x] Reminder records and official-source change markers are owner-scoped and deduplicated; weekly checking is bounded to two due URLs per run. Daily run creates alerts only from explicitly confirmed dates.
- [x] Migrations and isolated restore checks preserve existing trial DB rows and relations.
- [ ] Existing Worker deployment and authenticated UI save/reload check: blocked by CI token permission; current live Worker remains `9f4dea48-10b2-408a-8a5d-a9ef9d6e8224`.
- [ ] Gmail live OAuth, label selection, and live read/sync: pending separate Gmail client server settings and owner consent.
- [ ] First real scheduled execution: pending deployment/propagation and an actual invocation.

## 가정

- The two reviewed schedules use Cloudflare Cron Triggers: weekly source checks at `0 1 * * 1` UTC and daily deadline alerts at `0 15 * * *` UTC. Their deployment does not prove a schedule has executed.
- Request interpretation not explicitly supplied by the user remains a candidate for review; no generative AI API or heuristic claim of understanding was added.

## 잔여 위험

- Gmail integration remains unconfigured on the trial Worker. Secret-name inspection showed `GMAIL_CLIENT_SECRET` and `GMAIL_TOKEN_KEY` are absent; no credential values were read or printed. A live Gmail read cannot be claimed until OAuth is configured and the owner consents.
- `gmail.readonly` is a Google Restricted scope; Google may require additional verification/security assessment depending on app audience and deployment. While an OAuth app is in Testing, refresh tokens for non-basic scopes expire after seven days. See [Google OAuth scopes](https://developers.google.com/identity/protocols/oauth2/scopes) and [OAuth refresh-token expiration](https://developers.google.com/identity/protocols/oauth2#expiration).
- The GitHub Actions deployment token cannot currently access the D1 query endpoint. Cloudflare returned 7403. Their permission reference documents `D1 Read` as the read permission; because account permissions are account scoped, a separate token may read D1 resources throughout the selected account, not just this trial DB. See [API token permissions](https://developers.cloudflare.com/fundamentals/api/reference/permissions/) and [D1 query API permissions](https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/query/).
- Cloudflare documents Free Workers' 10 ms CPU cap per invocation and account Cron-trigger limits. Cron/source behavior still needs actual deployed invocation evidence; no CPU measurement is inferred from local tests. See [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/).
- No exact browser viewport evidence was collected because Playwright is unavailable here. Automated test coverage and build success are not visual/mobile browser validation.
- 2027 funding program announcements and deadlines remain unverified until checked against official sources. The implementation does not publish 2026 reference information as a confirmed 2027 announcement.

## 외부 영향과 승인

- 외부 발송·공개 확대·비용·삭제: 없음
- Gmail: backend route is ready, but Worker lacks its Gmail-only OAuth secret/token key and the owner has not completed the site OAuth consent in this task. No live Gmail calls were made.
- D1: only the approved existing private trial D1 received append-only migrations after export/isolated restore checks; existing user rows were preserved.
- Used secret values: none displayed or saved to this report.

## 후속 작업

- The isolated task branch now prepares to use a separate `CLOUDFLARE_D1_READ_TOKEN` only for preflight; this follow-up is not pushed yet. The existing deployment token remains unchanged. To unblock, create a Cloudflare API token with `Account → D1 → Read` for the existing account, then save it directly in GitHub repository → Settings → Secrets and variables → Actions → New repository secret named `CLOUDFLARE_D1_READ_TOKEN`. Cloudflare documents D1 Read as an account permission, so it can read D1 resources throughout that account, not just this trial DB. Review that scope before creating it. Do not send the token value in chat. Then the follow-up commit can be pushed and the same workflow rerun. No new database or Worker is needed.
- After deployment, perform read-only authenticated UI checks for workspace links and patent/Lam screens. Do not create mail candidates or alter user work unless the owner chooses to do so.
- To enable live Gmail, add the Gmail-only OAuth Web client settings to the existing private Worker: variable `GMAIL_CLIENT_ID`, secret `GMAIL_CLIENT_SECRET`, secret `GMAIL_TOKEN_KEY` (32 random bytes encoded base64url), and variable `GMAIL_REDIRECT_URI=https://yongju-os-private-trial.yongju5138.workers.dev/api/gmail/callback`; register that exact callback and request only `https://www.googleapis.com/auth/gmail.readonly`. Then the owner connects in Settings → Connections → Gmail, chooses labels, and maps each label to a project/category. This authorization is separate from Google login and Calendar.
- Confirm the first actual weekly/daily Cron executions from Worker logs before describing scheduled checks as active.
