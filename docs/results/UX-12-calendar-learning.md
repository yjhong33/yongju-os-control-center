# Codex Result Report — UX-12

## Outcome

- 상태: Partial — implementation, Claude frontend integration, final checks and approved private Worker deployment complete; actual owner authentication/consent and app ledger import remain pending. Owner authentication, real Calendar consent and authenticated Gmail ledger import remain distinct from implementation.
- Calendar OAuth failure was reproduced from the user's existing callback error page: Google returned the required owned-events/email scopes plus `email openid`, while the old callback required an exact set. Required capability coverage now accepts identity aliases/extra previous grants and stores the actual grant. State/PKCE/account/refresh/owner validation remain enforced.
- Same private Worker target only: https://yongju-os-private-trial.yongju5138.workers.dev/ . No main merge, resource/cost/public-scope change, migration, permanent deletion, AI call or arbitrary personal-calendar test.

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| `lib/calendar/api.mjs`, `transport.mjs`, Worker/framework routes | required-scope coverage; explicit bounded manual update and selected target, ETag/requery/idempotency/unknown handling; unrelated Notion writes stay gated |
| `lib/life/legacy-records.mjs`, Tasks/Life/Journal APIs | existing journal table: bounded owner read and versioned relation-only link; retire standalone note create/content edit while retaining project memos, archive/export/shared storage |
| `lib/gmail/import-store.mjs`, `workspaces-api.mjs`, `learning-coverage.mjs`, LAM API/parser | same-owner/thread/Day relation, source-ID dedupe, delivery kinds and saved-ledger coverage; canonical Calendar/project materials and existing answers remain intact |
| Claude UX-12 frontend, Calendar editor/live/source wiring, Tasks retained-records pane | structural bar/fade/pager, source-specific states and stale response protection, shared lesson renderer, target permissions and draft/unknown preservation, retired note entry points and old URL redirects |
| tests, TASK, contracts and evidence | integrated API/data/viewport/security checks and source/provenance mapping |

## Source and integration

- Backend checkpoint ff03c34 (this task starts at de6bb6a); functional wiring46f7ef0, contract tests e7e5eb3.
- Claude frontend **bcf8976**, handoff **f8a9949**, based on deployed543dd79. Final clean committed source read directly; no WIP copied and no other conversation messaged. Merge **5bb3210**, follow-up e831f11.
- Claude layout/pager/shared `LessonContent` retained. Contract resolution uses the bounded Tasks retained-record API and CAS PATCH, not a full original-text re-submit. Old `#tasks-notes` aliases also work. The separate archive page now redirects into Tasks, including archived preserved rows; no independent My Note menu or editor returns. Existing source-note-to-task backend is retained, without automatic conversion.
- Calendar source switching keeps the editor mounted but hidden for LAM, preserving typed input and op IDs. Canonical material IDs are passed to Claude's shared on-demand lesson renderer. Source errors are not empty days; old multi-source URLs default to Google consistently.
- Claude reported prior UX-11 UI UX Pro Max guidance applied; no new UX-12 skill search/installation was claimed. No dependency/lockfile/new external runtime asset host change; screenshot evidence assets are not app-loaded graphics.

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| `pnpm validate:project` | Pass | 13 required documents; final source review |
| `pnpm exec tsc --noEmit` | Pass | integrated source e831f11 |
| `pnpm lint` | Pass | 0 errors, 29 existing warnings |
| `node --test tests/*.test.mjs` | Pass | 468 tests, 0 failures on integrated source; old archive/scope expectations were corrected to the approved contract, not production data |
| `pnpm build` | Pass | six data-free private HTML/RSC shells; existing vinext manifest deprecation warning retained |
| `ux12-integration.browser` | Pass on final integrated application source e831f11 | real built Worker/isolated D1 and synthetic Google: selected-calendar UI PATCH, raw Korean CRLF/evidence/archive preservation, CAS/project isolation, legacy URL, single-source/date/view, stale Google response, class/arrival/study separation, undated lesson, unknown verify without duplicate, pinch vs keyboard,360/390/430/1440 |
| `ux12-mobile-width-swipe.browser` | Pass | final integrated source: bar structure/hit testing/scroll/landscape, fade, six patent tabs and both swipe directions, rapid/ignored gestures, direct links, shared lesson body, source failed vs empty, consent-return mock status, My Note removal/retained CAS links; both themes and360/390/430/1440 |
| Additional browsers / strict design audit | Pass | ux11-api, ux04-work-projects, ux08-home-calendar-lam-settings, ux10-design-english, ux11-mobile-polish; AUDIT_STRICT=1 initial run exit0, no findings. Native phone/PWA/WebKit/VoiceOver are not claimed |

Logs are local `/tmp/ux12-*`; durable selected summaries and log digests will be recorded in `docs/evidence/ux-12/`.

## Data reflection and OAuth

- Actual read-only Gmail discovery is documented per Day1–27 in [gmail-learning-audit](../evidence/ux-12/gmail-learning-audit.md). Eight actual messages, last confirmed **Day8**. Day2 and9–27: `mail_not_found` within the documented owner mailbox/labels/search scope. No Day27 body/date/link invented. No additional lesson above8 found; diary references to later Days are not source lessons. All eight reviewed messages have no attachment.
- Actual production app ledger/sync is **access_unavailable** until owner app login; connector mailbox reads do not prove persistence. Confirmed mail import through the existing Gmail sync path remains authorized but has not been executed in an unauthenticated app. No import failure is invented and no source answer/memo/completion is overwritten.
- Calendar grant/write tests use synthetic Google only. Actual OAuth must be repeated after the callback fix reaches production; requesting consent is not reported as capability. No real personal event was created or edited.
- Stored user project names, IDs/slugs/link keys, Korean mail/user originals, enum/API codes, original timestamps and Asia/Seoul retained. LAM Onboarding is an app-owned display label only.

## 완료조건 판정

- [x] Backend contracts implemented with existing tables/APIs, scoped manual create/update and durable read/link path.
- [x] Claude final committed frontend integrated and source conflicts resolved with raw-data preservation.
- [x] Canonical learning dates/materials and record isolation tested; Gmail mailbox audit Day1–27 recorded.
- [x] Required local integrated checks and browser evidence.
- [x] Same approved Worker deployment source/version/traffic confirmed below.
- [ ] Human authentication/actual Calendar consent and live owner ledger import confirmed. These are not implementation failures or mocked successes.

## 가정

- Existing Lam journal is the personal owner's canonical ledger exposed through its actual Lam module; no new parallel per-project store.
- Old multi-filter Calendar URLs deterministically open Google. Project tabs keep route keys todo/grants/schedule/materials/patent/records while showing the requested Korean labels/order.

## 잔여 위험

- Real phone/PWA/WebKit/address-bar/safe-area/assistive-reader behaviour remains unverified. Chromium touch/zoom/keyboard-size emulation is documented separately.
- Personal Calendar live write is not tested without an approved synthetic target. Existing account sessions/tabs are preserved, never logged out.

## 외부 영향과 승인

- Existing same private Worker Actions deployment is authorized; main remains distinct. No migration/schema/CI/lockfile change. Pipeline migration-history read gate is retained, not bypassed; no new backup/restore run is necessary without a migration.
- Mailbox operations read only. No mail send/delete/read-status operation, bulk event edit/delete/invite/notification, new AI API, data deletion or automatic note conversion.
- No actual secret/OAuth code/state/token committed or returned. Human credentials/consent are entered directly at Google, never in chat.

## 후속 작업

After the fixed deployment, owner signs in once in the preserved tab and uses Settings → Connections → Google Calendar → Choose calendars and grant access (same account). Then verify actual status and perform the authorized existing Gmail Study/Daily sync and ledger re-read in that session. Do not create an arbitrary personal event to prove the grant.

## Deployment

Release **1de3f540de68cf6f36376974cb821abcad414923**, Actions **39718648558 success** ([run](https://github.com/yjhong33/yongju-os-control-center/actions/runs/39718648558)). Exact release CI validates docs/types, builds, passes468/468 tests, checks existing D1 history without applying migrations, deploys unchanged bindings/vars and passes private gates. Worker **f6b57714-2891-4d1a-b09d-c92d8ef2bdf0**, **100% traffic**, created2026-10-22T03:49:30.035Z. CLI version matches the Actions upload result. New post-deploy anonymous check: HTML303 → /auth/login; Tasks records, Calendar status, Lam journal, Gmail lessons and Library401; private shell403. No authenticated production UI success claimed. Source/proof: [deployment-proof](../evidence/ux-12/deployment-proof.json).

The earlier tab contained stale rendered home data; a fresh Settings navigation after deployment reached Google account selection. No user login/logout or personal write was performed. Verification tab and original Calendar input tab are marked for handoff. A single bundled request asks the owner to log in and directly open the selected-calendar consent route; the previous rejected consent could not persist a grant.

Measured whole built JS/CSS gzip total336,500 →338,029 bytes (+1,529);61 files each. This is not a runtime performance or first-page-transfer measurement. No new dependency, external runtime image host or font change.

Proof-only documentation updates stay on the feature branch and are not a second deployment. Preflight baseline: Actions39708188598 success/source543dd7983cf853178259292c387f7c783e7dd812; Worker d8cd317d-8934-4628-a2ad-c9b080e1460f100%. origin/main e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82 is separate and unchanged.
