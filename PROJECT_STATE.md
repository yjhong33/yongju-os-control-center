# Project State

## VALUE-PREVIEW-02 — locked insights and 예시 보기 (2026-11-29)

- VALUE-PREVIEW-04: 새로 열림 on just-unlocked insights (this browser, the day first seen) and the report's first week → latest week and most-grown habit strength. Facts only, per user: hedge notes and 근거 lines removed, the 66-day citation shortened to one line; cards a little tighter. Same insights read, no API change. `TASKS/VALUE-PREVIEW-04.md`.

- Frontend only on `claude/stoic-hopper-5olx2y` from friends edition `0f847ec`. Locked insight cards show days recorded toward them and open a read-only sheet of the same panels on the fictional demo records; no API, schema or onboarding change. First-screen preview stays removed. Verification and follow-ups: `TASKS/VALUE-PREVIEW-02.md`.
- Deployed at user request (2026-11-29, second): `42bfed1` (VALUE-PREVIEW-04 and the facts-only cleanup) fast-forwarded to both deployment branches; Mobile trial deployment #229 (46297087528) and Friends Worker deployment #68 (46297089291) success. No migration.
- Deployed at user request (2026-11-29): `f3fd8d4` fast-forwarded to `codex/mobile-deploy` and `claude/friends-edition`; Actions Mobile trial deployment #228 (46292616235) and Friends Worker deployment #67 (46292617736) both success. No migration. Phone check of the live screens not done from this session.
- VALUE-PREVIEW-03: the habit strength curve continues as a dotted line to 성공 (same formula, every counted day kept); a new habit shows that line from today instead of nothing. `TASKS/VALUE-PREVIEW-03.md`.

## Culio guest onboarding — local implementation (2026-11-29)

- 2026-11-30 guest alignment: Google first, guest second, storage below; preview entry removed. Account and new guests share the same six-screen onboarding with device-only guest writes. Latest home/calendar54f6ddc preserved, final820/820 plus wizard/account/offline/transfer/browser checks Pass. Result: `docs/results/GUEST-ONBOARDING-ALIGN.md`.
- Deployment requested by user: latest app510372c preserved; both deployment branches fast-forward to `a651970`. Final integrated816/816/build/types/bundle/browser Pass. CI/active Worker verification blocked by current environment network policy; do not treat push as deployment success. `docs/results/CULIO-ONBOARDING-RELEASE.md`.
- Follow-up refinement: one primary guest start, small preview/login links, and the existing account insight charts reused by local/demo data without account API calls. Actual screen evidence and verification: `docs/results/CULIO-ONBOARDING-REFINEMENT.md`.
- User confirmed this repository is Culio with its previous name. Independent `codex/culio-value-first-onboarding`, based on friends edition `6278b05`; guest local-first CRUD, isolated read-only examples and opt-in authenticated import. No production deployment, migration, real account import or deployment-branch push.
- Contract and local verification/release limits: `docs/contracts/culio-value-first-onboarding.md`, `docs/results/CULIO-VALUE-FIRST-ONBOARDING.md`. Existing account authorization remains required; only friends edition exposes the data-free guest surface.

## Mobile startup flow (2026-10-29)

- Independent codex/mobile-startup-flow from actual deployed70d7852. Internal Curlio full-screen launch removed, dashboard skeleton immediately visible, tasks/materials load regionally. Existing YH install icons restored with version URL and manifest revalidation; no storage/session reset, no Claude light theme rewrite.
- Local final536/536, docs/types/lint/build/startup browser Pass. Deployment and real OS cold/resume status: docs/results/MOBILE-STARTUP.md.


## LAM mail recovery + UX-24 integration (2026-10-26)

- Latest verified private Worker source `8f7586249f7ee06a0b1e0b7f53693794e0f37409`, Actions `40320784631` success, Worker `19029d9c-f68e-48c7-a84e-d85846a1238e`. Backend4e34ce5 plus Claude809ff54/1f64e2e integrated; no main merge/schema/new scope/cost/provider send. Original worktrees preserved.
- Actual owner ledger/UI19→22: Day29 10/24, Day30 10/25, Day31 10/26. Existing foreground sync inserted them; two explicit bounded manual reprocess calls returned0new/3duplicates with stable IDs. Original19 metadata/IDs preserved, records0→0; all3 stored body hashes match original Gmail section extraction. Final list/source panel and three details verified.
- Self-addressed Daily mail labels corrected for10/25–26; existing07:00KST cloud briefing prompt and narrow Gmail delivery filter now verify/apply Daily. No test email/manual generator run. Daily/Study scheduledSync still null/not run yet: actual future Cron and updated generator success unverified. Legacy Quiz/Answers classification remains a Claude follow-up; stored question/answer content is intact.
- Exact integrated536/536, docs/types/lint/build and UX24/UX03 browser regressions Pass; CI private auth gate and no-pending-migration gate Pass. Report/proof: `docs/results/LAM-MAIL-RECOVERY.md`, `docs/evidence/lam-mail-recovery/`. Follow-up proof-only commits do not deploy.


## UX-18 home, Gmail/LAM, grants integration (2026-10-23)

- Claude final frontend `8ae29f5` and Codex UX-18 backend contracts `d151b21`, `e2e2d4f`, `d0b4763` are integrated in `codex/ux-18-home-mail-learning`. User-approved remote D1 schema and home settings API are deployed and verified.
- Remote private trial D1 `e04c7fec-66e9-439c-8c06-4ffd786b3bf1` now has 25 migration rows through `0024_ux_18_account_display_settings.sql`. Before-apply export restored in isolation: integrity ok, FK violations 0, 61 existing app tables unchanged. Current account settings row version 3, 3 sections, 6 project IDs. Detailed evidence/backup hash is in `docs/results/UX-18-db-approval.md`.
- Deployed Gmail safe phase sources `310a4ff` (Actions `39910512020`) and `77ffff5` (Actions `39911991596`) passed. Latest Worker version `df84fa89-6b8f-4122-b652-ef0b9415dd5a` is 100% on the private trial URL. The only completed provider sync diagnostic remains `gmail_sync_message_import`; read/parse/lesson/store subphases are now separately reported without raw errors. The post-cooldown browser action encountered an expired app login session before a provider sync; read-only D1 confirms the prior sync failure timestamp/count are unchanged. Direct app sign-in is needed before the single live sync can identify the subphase.
- Actual Gmail audit found 20 old diary messages and 4 independent lesson mails; remote app D1 contains 18 diary messages, 0 `Daily 브리핑`, 8 lesson sheets/imports. New lesson import is not verified. Existing Daily/Study bindings and 8 user lesson records are preserved. Visible-app polling exists; there is no Gmail/LAM cron.
- The deployed Notion app GET read 5 existing `공고·기회` records, while the existing collection upsert reports `notion_permission_required` (403). Existing integration needs edit permission on that database. The Korean grants UI correctly distinguishes list-read success from failed auto-save. No Notion write was issued in this session.
- Current evidence and open user actions: `docs/results/UX-18-integration.md`, `docs/results/UX-18-db-approval.md`. Gmail app storage, Notion upsert after permission repair, offline Gmail cron, and physical-device verification remain incomplete.

## 현재

- 2026-11-09 Personal OS v2 운영 구조 통합: 실제 Worker 배포 로그의 source SHA `31379b8fcfbd8a62ad0f83ec9324a23ec56618cd`를 기준으로 `feature/personal-os-v2-production-integration`을 분리했다. PR #57의 별도 schema/API/OAuth는 포팅하지 않고 운영 OIDC, `data_json` Personal OS API, 기존 `gmail_connection` 토큰 경로를 유지했다. PR #55 반복/습관 UI와 PR #56 metadata-only Gmail Needs Attention을 기존 구조에 적용했고 Weekly Reflection은 additive 0029 및 세션 사용자 범위 API/UI로 보완했다. 운영 D1 변경·PR merge·배포는 하지 않았다.
- 격리 D1에서 migration 0000–0029와 Personal OS CRUD·mutation replay·사용자 격리를 검증했다. Personal OS/Gmail 통합 테스트, typecheck, lint, build를 재실행했다. Preview 전용 DB/Secret 및 Cloudflare Worker 배포 권한이 없어 Preview URL과 인증 브라우저 테스트는 차단 상태다. 실제 Gmail consent/메일 및 운영 D1 적용은 미검증. 자세한 대조: `docs/personal-os/05-production-reconciliation.md`.

- 2026-11-07 Curlio Personal OS 통합: 독립 `codex/personal-os-integration`에서 API 9a731a0와 Claude live UI f5c023b를 통합했다. 초기 사용자 과제 8개·습관 5개, 반복 규칙/날짜별 결과, 습관 편집, 원문 회고/결정, 사용자별 초안과 실제 HTTP 연결을 구현했다. 이전 Personal OS API 단계 기록은 아래 이력으로 보존한다.
- 실제 로컬 D1에 migration 0000–0006을 --local 적용하고, 브라우저 기록→새로고침 및 서버 프로세스 재시작→새 브라우저 재접속에서 동일한 투두 완료/회고 원문을 확인했다. DB 백업·schema와 테스트 결과/스크린샷은 ignored outputs/curlio에 있다. 운영 DB 변경·배포·PR 병합은 하지 않았다.
- 통합 검증: Personal OS 55/55, 전체 node tests 159/159, typecheck·lint·validate:project·build 통과, 실제 API 브라우저 20개 시나리오 통과. 상세/제한/재실행: `docs/personal-os/INTEGRATION_RESULT.md`, 계약: `docs/contracts/personal-os.md`.
- 생성형 분석은 구현하지 않는다. 별도 reflection_analysis 테이블은 비어 있으며 source와 분리된 향후 확장 지점이다. 반복은 daily/weekly를 날짜 방문 시 생성하며 background cron은 없다.

- 2026-11-07 Personal OS API: `codex/personal-os-api`에서 사용자별 D1 저장 API·UUID 멱등 POST seed·과제/습관/회고/결정 원문 저장·공유 모델 기반 Insights를 구현하고 로컬 검증했다. 과제 동시 수정 충돌은 409, 삭제와 겹친 수정은 404로 거절해 기록 유실·재생성을 막고 요청별 KST 시각을 고정했다. PR #50에 후속 보완을 반영한다. 계약: `docs/contracts/personal-os.md`, 결과: `docs/personal-os/CODEX_RESULT_2026-11-07_API.md`.
- 이 변경의 운영 D1 적용·배포·화면 연결·main 병합은 하지 않았다. additive migration은 `drizzle/0005_fixed_sersi.sql`이며 기존 데이터 보존과 이전 Life 조회 호환성을 임시 SQLite에서 확인했다.
- 선행 화면 PR #49(head `86fc673`) 재검토: 과제 시트 Back 처리·포커스 제한 결함이 남아 main에 병합하지 않았다. 사용자 지시의 대안에 따라 기존 `codex/personal-os-api`에 `claude/nifty-ramanujan-nzd9wb`를 병합해 선행 브랜치를 기반에 포함하고, PR #50 기준도 해당 브랜치로 변경한다. 이력 재작성 없음. 화면 파일은 선행 소스와 바이트 단위로 동일하다. 검토: `docs/personal-os/PR49_REVIEW.md`.
- Personal OS 검증: `pnpm test:personal-os` 35/35(규칙 17 + API 18), `test:life` 6/6, `test:lam` 5/5, `test:search` 7/7, `pnpm validate:project`, `pnpm build` 통과. 실제 운영 세션/D1 smoke test와 UI 연결은 후속 검증 대상이다.

- Phase: 2 진행 — Task 20 AI 라이프 운영체제 제품 설계, Task 21 Life Data Core, Task 22 AI Workroom Shell, Task 25 내부 Run·Review 완료, Task 27·28 Partial(구현·검증 완료, 배포 대기)
- 사이트: Mission Control v33 owner-only 배포 완료(코드 기준 최신은 Task 28, 배포 전). AI 작업실 내부 실행·결과·검토 흐름 반영
- AI 실행 원칙: 2026-10-05 최신 결정 D-016에 따라 사이트 내 생성형 모델 API는 현재 목표 범위에서 제외. ChatGPT·Claude 프로젝트에서 직접 실행하고 사이트는 결과·이력을 관리한다. `main`에는 Task 28의 Gemini 호출 코드가 남아 있어 별도 정리 TASK가 필요하며, Gemini key 연결은 현재 blocker가 아니다.
- 홈: Task 28에서 인증 필요 "오늘 브리핑" 중심으로 전면 재구성 — 목표/메모/Lam 학습에서만 날짜 계산, Google Calendar는 미연동(구조만 준비)
- 데이터: 서버 전용 adapter가 핵심 Quest snapshot·읽기 상태, 사용자별 Lam 학습일지·Life Data Core·AI 요청·Run·Review를 Sites D1에 보존
- 개발 체계: 비공개 GitHub 공통 저장소에 Codex backend / Claude Code frontend 역할, per-task branch·worktree, API contract와 PR 검증 규칙을 둔다. Sites production source와 GitHub main의 정합성은 별도 TASK에서 검증한다.
- 외부 연결: 사용자 비공개 GitHub와 Codex Cloud 실제 연결 및 첫 task/PR/merge 완료
- 메일: 발송 금지, KITECH 항목 승인 대기

## Curlio Personal OS 최종 QA 상태 (2026-11-08)

- 상태: 로컬 통합·검증 완료, 운영 대기. `codex/personal-os-final-qa`에서 Curlio v2 Personal OS와 OIDC 보호 Worker API/D1을 연결하고, 배포 환경과 같은 빌드된 Worker + 격리 SQLite D1 브라우저 흐름을 확인했다. 배포 대상은 기존 Sites 앱이 아닌 Cloudflare Worker `codex/mobile-deploy`다.
- 테스트: `pnpm test:personal-os` 54, `test:life` 14, `test:lam` 5, `test:search` 9, 전체 `test:all` 597 통과. 실제 브라우저 19개 체크, typecheck/lint/validate/build 통과.
- DB: additive migration `drizzle/0026_personal_os.sql`은 테이블 10개와 nullable project period 필드 2개를 추가한다. 보호된 원격 export 복구 드릴에서 기존 62개 테이블 행·열 보존, integrity OK, FK 위반 0을 확인했다. 운영 D1은 아직 migration 전 상태다.
- 운영: 익명 URL redirect와 API 401만 읽기 확인했다. 운영 인증 데이터 smoke test, migration, 배포는 실행하지 않았다. migration과 배포는 사용자 승인/PR 검토 후 진행한다. 정기 rollback은 additive schema를 유지한 Worker version rollback이다. 백업 복구는 그 이후 작성 데이터 유실 위험으로 비상 절차다. 상세 A–H 보고 `docs/results/PERSONAL-OS-FINAL-QA.md`, 계약/실 경로 `docs/contracts/personal-os.md`.

## 완료

- 제품 헌장과 마스터 프롬프트 v1.0
- 자율 개발 마스터 프롬프트 v2.0
- 첫 Mission Control 화면
- Sites 빌드·비공개 배포 검증
- Phase 0 개발 문서와 자동 문서 검증 명령
- 첫 Codex 왕복 시험 TASK 설계 검토 통과 및 Ready 전환
- READY-001 Codex task 실행, PR 검토, squash merge 및 owner-only 배포 완료
- YQ-20·YQ-14·YQ-8 실제 Notion 속성 조회와 캐시 상태 UI 검증
- Notion live read adapter와 6개 오류·fallback 테스트 구현
- Notion live adapter PR #5 merge: `3024efa7baabfda6d64cd8214546a2800d5e9ae2`
- Notion runtime 동적 렌더링 PR #7 merge: `eb352c5a05f01a2f235bc5a94411624316ff0014`
- Notion 오류 정규화 PR #8 merge: `080933566308c7d6177079e37bb46222fb94e8e8`
- `YONGJU OS Reader`를 Read content와 Quest Database 한 개로 제한해 live smoke test 완료
- Notion live allowlist·page size 제한, 30초 중복 억제, 24시간 stale 보존, bounded retry 적용
- live/cached/stale/empty/permission/schema/timeout과 조회 시도·마지막 성공 시각 UI 구분
- Sites D1에 핵심 Quest 최소 snapshot과 최근 읽기 상태 단일 행을 영속 저장
- live 실패 불변성, 24시간 stale·expired, 7일 보존, 저장 장애 격리와 동시성 계약 검증
- Notion live 상태와 D1 persistence 상태를 독립 모델·UI로 분리
- metadata-only 관측, migration/version 불일치 감지와 비파괴 recovery drill 검증
- Task 09 비파괴 Recovery Check와 상태별 권장 조치 UI 검증
- Task 10 최근 완료·현재 진행·다음 예정과 8개 기능 상태 첫 화면 표시
- Task 11 오늘의 진행·다음·검증 완료와 승인 placeholder 분리 표시
- Task 12 AI 계속 진행·용주 확인·명시적 승인·막힘 분리와 사용자 행동 최대 2개 표시
- Task 13 실행·기능 상태의 검증 시각과 최신·주의·오래됨 분류, stale 현재 상태 제외
- Task 14 기능별 `live 확인`·`저장 상태 확인`·`상태 점검`·`배포 검증` 근거 출처 분리
- Task 15 runtime 상태와 사용자 개입 경계를 `지금 판단`·`최우선 행동` 한 건으로 요약
- Task 16 사용자 확인·AI 진행 항목에 24시간 최신성 계약 적용
- Task 17 최근 완료·오늘 실행·사용자 개입을 단일 검증 원장에서 파생
- Task 19 Lam 답변·오답·복습 단서를 사용자별 D1 원장과 일기형 히스토리로 보존

## 증거

- Task 26: 서버 전용 Responses API, 사용자별 10회/UTC일, 2,000 출력토큰, 45초 timeout, 자동 재시도 없음, 도구 없음, store=false, 원자적 실행 선점 및 실패 원장 구현.
- Task 26 검증: 전체 테스트 86/86, build, project validation 통과. provider는 mock 검증이며 live OpenAI 호출은 0회.
- Task 26 추가 typecheck: 기존 Life/Lam/Mission Control 타입 오류가 남음. 이번 Workroom 변경의 타입 오류는 수정.
- 감사 보정: Sites 최신 기준은 Task 25/v34이나 GitHub main은 Task 21 closeout에 머물러 있음. 기존 Task 22–25 소스를 보존하며 동기화 PR에 포함.

- Phase 0 실행 설계: `TASKS/2026-09-25-phase-0-completion.md`
- 첫 왕복 TASK: `TASKS/READY-001-codex-roundtrip-status-card.md`
- 로컬 품질 명령: `pnpm validate:project`, `pnpm build`
- Notion adapter 경계·정규화 모델: `lib/notion/`
- Codex task: `task_e_6ab7d85c974883328e32d1a47060bce6`
- GitHub PR: `yjhong33/yongju-os-control-center#1`
- GitHub merge: `a7db845d6968018009f18f209d9a8e44428489b6`
- Sites v5 source: `d695a4d007b84d401ae405f2444aa9be87cf1271`
- Sites v5 archive: `sha256:a31a0408d7a7435832ea269848a01a69a8a598ccaad0705be5dadb3f81b0d042`
- Deployment: `appgdep_6ab7dc1dcefc8191b9a697823dfa951f`
- Task 05 실행 증거: `TASKS/2026-09-27-notion-live-credential-smoke.md`
- Sites v10 source: `d8c7998253dc12f27c476f20d647165d425c71e0`
- Sites v10 archive: `sha256:28907777abf974c2d0a73946bd0dde01dc8002bcc3ee864161cf3f26e39a85cf`
- Sites v10 deployment: `appgdep_6ab920482ec881918caad71926b6e4ee`
- Task 06 실행 증거: `TASKS/2026-09-27-notion-live-display-hardening.md`
- GitHub Task 06 merge: `c44b20a8fc856e13e29779706f6eae03d95fa626`
- Sites v11 source: `b60ee32ed42c0eca4da3c061c4f80a09fae90c69`
- Sites v11 archive: `sha256:f1fc28c27ff1fde379b0ec03531fb2e48f8f3b2ac27eed0a7bbbb87ce04454c5`
- Sites v11 deployment: `appgdep_6ab92f1d66288191bdfbcb3a5be4ba31`
- Task 07 실행 증거: `TASKS/2026-09-27-notion-persistent-snapshot.md`
- GitHub Task 07 PR: `yjhong33/yongju-os-control-center#12`
- GitHub Task 07 merge: `33eacd89861e0ff53df2b0eecc092d27b2a3c758`
- Sites v12 source: `662c5bffcd7f7d7d4f2a16c3842c86906ddf8417`
- Sites v12 archive: `sha256:5d691584b8c8cbc09141d6d825af1de0c007b446990e3c8cd17b52a334b0244c`
- Sites v12 deployment: `appgdep_6ab93650135c81918ad20c4963a1496b`
- Migration: D1 `DB`에 `notion_snapshot`, `notion_read_state` 생성 및 schema v1 행 확인
- Task 08 실행 증거: `TASKS/2026-09-28-notion-snapshot-observability-recovery.md`
- GitHub Task 08 PR: `yjhong33/yongju-os-control-center#14`
- GitHub Task 08 merge: `fac97eacade9f24a0c7a3e23cdf87392cd2ce6bf`
- Sites v13 source: `42f5c004a2a22a579d491f7ae3b9560fafa62572`
- Sites v13 archive: `sha256:71f5a5688a38722c9d7838cb92a3964987bda97c7ac1780eb730891f639944ef`
- Sites v13 deployment: `appgdep_6ab93cc362a881919dd895f4eaf53651`
- Recovery: credential-free SQLite에서 빈 DB migration, 재시작 복구, schema 불일치, 저장 장애, v12 rollback 계약 8/8 통과
- Task 13 GitHub PR: `yjhong33/yongju-os-control-center#25`
- Task 13 GitHub merge: `f192271c1d5e0d80a477bf6beb1eb75e0e2b9e6a`
- Sites v18 source: `5632efe2a39b1dcaf953d3e3151fe4c706a35125`
- Sites v18 archive: `sha256:bd792c08dfd1be93ffe6a1f2fa8ee29b1f822b86e314c90ab0ba5b9be8705351`
- Sites v18 deployment: `appgdep_6ab9ca0dbaf8819197de7e0a52fbb4ce`
- Task 13 운영 확인: 관련 테스트 55/55, Worker 오류 0, owner 1명, 외부 방문자 0명, D1 schema 무변경
- Task 14 GitHub PR: `yjhong33/yongju-os-control-center#27`
- Task 14 GitHub merge: `507e1a3672d939a47c3fb6aca5eea89e923e83cf`
- Sites v19 source: `56540b93de337ad9c70f189ef545afb3fc2ac833`
- Sites v19 archive: `sha256:28d4c43acfc65a3d24f14e870b817f2118a5ec0eeec651747e91d19a75a2a2fe`
- Sites v19 deployment: `appgdep_6ab9cc0204c4819184f9b9f3c3636c6b`
- Task 14 운영 확인: 관련 테스트 56/56, Worker 오류 0, owner 1명, 외부 방문자 0명, D1 table 2개 유지
- Task 15 GitHub PR: `yjhong33/yongju-os-control-center#28`
- Task 15 GitHub merge: `3795e72bca617b40e98c7c6047cbfcba2d0e152e`
- Sites v20 source: `174dbce4d5a7883555ae64ad14f3785c1272bc41`
- Sites v20 archive: `sha256:90b05df40d7f94336cd234df9048c2df595198b6a62076d45b9ede73e321c381`
- Sites v20 deployment: `appgdep_6aba042cb5dc8191813b2a6d9f1d2b36`
- Task 15 운영 확인: 관련 테스트 61/61, Worker 오류 0, owner 1명, 외부 방문자 0명, D1 table 2개 유지
- Task 16 GitHub PR: `yjhong33/yongju-os-control-center#29`
- Task 16 GitHub merge: `b68a0be7734c65e1a1531fd16ea786dc327c9d68`
- Sites v21 source: `59c4ebff062d348b9fe6e6fd4f66619b4e544420`
- Sites v21 archive: `sha256:2ab793d0e972a6f6de3dd3973eae3a41974a4929674399d70887f4947b678e50`
- Sites v21 deployment: `appgdep_6aba05b77d788191bf091a1791c69b6c`
- Task 16 운영 확인: 관련 테스트 62/62, Worker 오류 0, owner 1명, 외부 방문자 0명, D1 table 2개 유지
- Task 17 GitHub PR: `yjhong33/yongju-os-control-center#31`
- Task 17 GitHub merge: `b603c14283f6ca2a0f428a5868a6ee5914b8fcce`
- Sites v23 source: `fd8f915f0daf959024ebaa46c490e40dcbeece37`
- Sites v23 archive: `sha256:08f316c6249390d893b43ca06d3beaf53d6e498c3b003da1b1f61030bc131824`
- Sites v23 deployment: `appgdep_6aba7354b4548191953ba761ebf72e20`
- Task 17 운영 확인: 전체 테스트 65/65, Worker 오류 0, owner 1명, 외부 방문자 0명, D1 table 2개 유지
- Task 19 GitHub PR: `yjhong33/yongju-os-control-center#33`
- Task 19 GitHub merge: `add4c3c1cc93e673a131573dae1c69abcfd86eee`
- Sites v25 source: `4679ea2db205e24fab8a52682a22f5a9fe030d93`
- Sites v25 archive: `sha256:11000e24741ec58f6a71adb6a166558e026f4c6b990d22c0b309b5d0efd3dc42`
- Sites v25 deployment: `appgdep_6aba8b9394ac819184d544cbcaa914fe`
- Task 19 운영 확인: 전체 테스트 70/70, Worker 오류 0, owner 1명, 외부 방문자 0명, D1 table 3개 확인
- Task 20 설계: `TASKS/2026-09-29-yongju-os-life-operating-system.md`
- Task 20 감사: Notion snapshot/read-state 각 1행, Lam 일지 0행; 개인 일지 본문은 열람하지 않음
- Task 20 연결 점검: Site runtime에는 Notion 설정만 있음; Gmail·Drive·Calendar는 ChatGPT 작업 환경에서 profile 확인 가능하나 Site runtime에는 미연결
- Task 20 경계: 설계 문서만 작성, 사용자 데이터·운영 코드·배포 변경 없음
- Task 21 구현: Life Data Core D1 schema, 인증 API, 목표·프로젝트·발자취 화면 및 Migration 0002 추가
- Task 21 테스트: 신규 5/5, Lam 5/5, Mission Control 22/22, Notion 14/14, persistence 12/12, Recovery Check 9/9; build 및 project validation 통과
- Task 21 브라우저 확인: preview에 ChatGPT 인증 중계가 없어 `/life` 브라우저 시각 확인은 제한됨; owner-only live Site는 확인된 상태 유지
- Task 21 GitHub PR #35 merge: `1d9546db145e631108ac00ff3a3786af25a8adfa`
- Sites v26 source: `4e03dc720029e0255016c880e6c6121d9d861c3d`
- Sites v26 archive: `sha256:a2e57630a5d724de853a32b14ba83a70746aa842d1d6ae95d42a02afa9b78741`
- Sites v26 deployment: `appgdep_6abaa4dd8f4081919a12b033977e1350` (`succeeded`)
- Task 21 운영 확인: owner 1명, 외부 방문자 0명, D1 기존 3개·신규 4개 테이블; 사용자 기록 변경 없음
- Task 21 closeout GitHub PR #36 merge: `ba49e466ddbc787677d0dcd4b00325ee70ea327b`
- Task 22 구현: 요청 입력·희망 역할·목표/프로젝트 연결을 내부 저장하는 AI Workroom Shell; 실제 모델 호출 없음
- Task 22 검증: AI 4/4, Life 5/5, Lam 5/5, Mission Control 22/22, Notion 14/14, persistence 12/12, recovery 8/8, recovery-check 9/9, build/project validation 통과
- Task 22 배포: Sites v27 source `51c1909583e3838f023076159ba49f6fa6f884e8`, archive `sha256:cb4a6ad86a25bc287391bddd18caf1d7846496509ee4d00e34b4184b14b4cf49`, deployment `appgdep_6abb1d16f8448191a5e20f3a96b8eb59` succeeded; owner 1명·외부 방문자 0명
- Task 23 구현·배포: 모바일 공통 하단 탐색, 명시적 form submit, 저장 상태 접근성, 모바일 본문 하단 여백을 반영; Sites v29 source `9bdfc68275f7b4d821335d0bbee488f2eccafde1`, archive `sha256:ba112e1a2412f6ab29de880c7616b16573eb320d9f7e5efc77fa6e7b79250c12`, deployment `appgdep_6abb391972c48191ac170aa39be64884` succeeded; owner 1명·외부 방문자 0명
- Task 24 구현·배포: 모바일 공통 페이지 헤더, 현재 위치·페이지 목적·대표 액션 표시, 중복 히어로 축소; Sites v31 source `319c6f3ba41bf3564f920fcd815ecb45df0f0133`, archive `sha256:8772e850b62bef3dd474eb6303309decca5eeb230b04a7106384063f0452561b`, deployment `appgdep_6abb40579fd08191ba21182ec6f5cc0f` succeeded; owner 1명·외부 방문자 0명
- Task 25 구현·배포: AI 요청의 내부 Run 생성, 실행 계획 결과, 검토 완료·수정 요청·재실행 상태 전이와 사용자별 D1 원장을 구현; Sites v33 source `93eeccd150e5c40b15cc9559d384184cdf54b8dd`, archive `sha256:cd4d4c1a027a2019e22daed08bb6ef3a7ab7f2f27072003386aed266d0810d9f`, deployment `appgdep_6abe7e677598819181d581f52aa77963` succeeded; D1 10개 테이블, owner 1명·외부 방문자 0명
- Task 27 구현: 마스터 프롬프트 기준 전체 감사 후 외부 연결 없이 가능한 세 개선 구현 — 홈 화면 상시 노출 섹션(기능 상태 8카드, Notion/persistence/recovery 진단, 초기 이정표)을 `<details>` 접힘으로 전환, `href: null` 비활성 nav(Approval Queue/Mail & Files/Runs)와 항상 빈 "승인 큐" 카드 제거, 홈·학습일지 공통 사이드바(`app/components/nav-items.ts`, `sidebar-nav.tsx`) 통합, 기존 D1 실데이터(목표·프로젝트·발자취·Lam 학습일지·AI 요청)를 owner 범위로 찾는 통합 검색(`/search`, `lib/search/search-store.mjs`) 추가
- Task 27 검증: 전체 테스트 93/93(기존 86 + 신규 7), `pnpm validate:project`·`pnpm build` Pass, `tsc --noEmit`을 변경 전 기준선과 대조해 신규 타입 오류 0건 확인(기존 7건은 무관 파일에 사전 존재)
- Task 27 범위 밖: Gmail/Drive/Calendar Site runtime 연동과 AI 콘텐츠 인박스는 실제 OAuth 연결이 없어 가짜 연결을 만들지 않기 위해 제외. owner-only 배포는 이 세션에 Sites 자격 증명이 없어 미실행 — `TASKS/2026-10-02-mission-control-ia-cleanup.md`
- Task 28 구현: 사용자 직접 피드백(날짜/오늘 할 일 중심 홈, 내부 운영 문구 불필요, AI 작업실 역할·목표 선택 불필요, 입력 부담, Gemini 희망, 디자인 단조로움)을 반영. 홈을 인증 필요 "오늘 브리핑"으로 전면 재구성(`lib/home/daily-briefing.mjs`, `app/home-briefing.tsx`, framer-motion), 메모 CRUD(`updateJournal`/`deleteJournal`, `/api/life/journal/[id]`), AI 작업실 역할·목표·프로젝트 선택 제거 및 요청 삭제, OpenAI → Gemini 전환(`lib/ai/gemini-runtime.mjs`, `GEMINI_API_KEY`), "YONGJU OS 다음 개선 로드맵"(`lib/roadmap/roadmap.mjs`) 도입, Lam 학습 요약을 임의 % 없이 실제 횟수로만 표시, 학습일지 입력 폼 기본 접힘
- Task 28 검증: 전체 테스트 104/104, `pnpm validate:project`·`pnpm build`·`pnpm lint` 전부 Pass(기존 lint 오류 1건도 함께 수정), `tsc --noEmit` 기준선 대조 신규 오류 0건
- Task 28 범위 밖/잔여 위험: Google Calendar·Gmail 실제 연동 안 함(구조만), Gemini 실제 키 미연결로 mock 검증만, `/life`·`/workroom` 전체 비주얼은 아직 미통일, owner-only 배포 미실행 — `TASKS/2026-10-02-home-briefing-gemini-workroom-simplify.md`

## 다음 이정표

Gemini 실제 연결과 Google Calendar/Gmail Site runtime OAuth 경로 확정이 다음 두 축이다. 두 연결 전까지 홈의 "오늘 브리핑"은 사용자가 직접 남긴 기록에만 의존함을 계속 명시한다.

## 다음 행동

1. `GEMINI_API_KEY`를 Site secret으로 연결하고 실제 호출 1회·D1 저장을 검증한다(모델 id `gemini-2.5-flash`가 현재도 유효한지 먼저 확인).
2. Task 27·28 변경을 PR로 올리고, Sites 배포 자격 증명을 가진 세션/사용자가 owner-only 배포와 실제 모바일·데스크톱 화면 확인을 수행한다.
3. Google Calendar 실제 OAuth 연동(로드맵 rm-3)과 `/life`·`/workroom` 비주얼 통일(로드맵 rm-5)을 다음 TASK로 설계한다.

## 막힘

- Task 26 실제 모델 실행 blocker: 운영 OPENAI_API_KEY 없음. OpenAI Developers 설치는 확인됐으나 이 실행 환경에 필수 trusted 키 생성 스킬이 제공되지 않아 키 발급 불가. production isolate 강제 재시작 제어는 제공되지 않아 adapter 재생성과 D1 재조회로 재시작을 모사했다. 실제 AI 모델 실행, Notion 쓰기, 외부 발송, 승인 큐 실데이터 연결은 계속 비활성화되어 있다.
- Task 27 배포 blocker: 이 세션에 Cloudflare Sites 배포 자격 증명(`.openai/hosting.json`의 project 접근 권한)이 없어 owner-only 배포와 브라우저 실제 확인을 수행하지 못했다. 코드·테스트·빌드는 모두 통과했다.


## 2026-10-20 모바일 클라우드 개발 소스 기준

이 브랜치는 `.sites-runtime/cf-google-trial`의 최신 로컬 구현을 복사한 개발 기준이다. 위의 Sites v33 등은 과거 이력이며 현재 Cloudflare 앱의 상태를 대표하지 않는다. Cloudflare 구현·실사용 결과는 `docs/results/remaining-user-features.md`, 개발 환경은 `docs/CLOUD_ENVIRONMENT.md`를 따른다. Cloud 환경 게시 상태는 별도 검증 전까지 미완료다. main 병합·사이트 재배포·실제 DB/credential 이전은 이번 작업에서 하지 않는다.

## 2026-10-21 UX-09 모바일 backend 진행 증거

- 독립 `codex/ux-09-mobile-backend`에서 앱 진입 OIDC, 특허 확인/취소, 실제 메일 헤더·thread·안전한 본문, 기존 공식 출처/Cron 상태 및 선택적 신규 공고 수집 계약을 구현했다. Claude의 최종 `7e2f311` 및 인계를 직접 확인하고 `56c0569`로 통합했다. 최종 검사·배포 진행 중이며 아직 배포 완료로 보지 않는다.
- 원격 0023 메일 metadata 추가 table 적용 완료, 24개 migration 이력 확인. 백업의 기존60개 table/393개 row 독립 복원·동일성·integrity·FK Pass. 기존 원문·학습·메모·외부 연결 삭제 없음. 세부 해시와 범위는 `docs/results/UX-09-mobile-backend.md`.
- 실제 현재 Worker는 UX-08 `6ac38cf`, Actions `39495702718` 성공, version `ed738923-1439-4bb6-8712-0842300dd2ce` 100%. GitHub main `e6a7ef0`와 소스가 다름을 확인했으며 임의 main 병합이나 원본 Sites 이전은 하지 않았다.
- UX-09 최종 통합 검사/배포와 실제 Google/OAuth·모바일 기기 확인은 남아 있다. 신규 공고 수집 서비스키는 현재 없으므로 구현·격리 mock과 실제 수집 성공을 구분한다. 본인 credential 입력은 `RUNBOOK.md`의 절차로만 수행한다.

## UX-09 최종 통합 배포 확인 (2026-10-21)
- Claude7e2f311 포함 production source420c239, 기존 Actions39568863829 success. 재개 시 중복 배포 없이 결과를 직접 확인했다. 전체432/432, 타입·문서·빌드·24 migration 사전검사·비인증 차단 Pass. Worker32a90b96-5dd6-40fa-a0ba-44752ab7fc6a 100%.
- 로그인 자동진입, 날짜별 수업 자료, 특허 확인/취소/revision, 헤더 기반 메일/thread/안전한 상세, 기존5분 Gmail cached 갱신, 지원사업 출처 상태/등록 계약을 최종 UI에 연결했다. 사용자 원문/원장/날짜/연결 보존.
- 실제 인증 복귀는 Chrome ERR_BLOCKED_BY_CLIENT로 보류, 기존 탭/세션 유지. 실제 Google 쓰기·Gmail 재조회·실기기와 신규 공고 키/실수집은 미검증. 자세한 증거·사용자 동작은 docs/results/UX-09-mobile-backend.md. main e6a7ef0은 production source와 다르며 임의 갱신하지 않았다.

## UX-10 English backend checkpoint (2026-10-21)
- Independent codex/ux-10-english-contract: English generated API/auth/validation text, unchanged codes/IDs/KST/scopes and source text; project-alert query scope and additive displayLabel. Backend through0f62303 pushed; no schema/migration/dependency or original-content translation.
- Korean evidence/raw JSON preservation and identical boolean/hash dedup verified (new10/10, boundary36/36; other affected39/33 and programme/mail13 separate overlapping runs). Type/docs/targeted lint pass.
- Claude604c5f1 is still WIP with further uncommitted changes and no final handoff; not merged/deployed. Final integrated full suite/build/browser checks pending. Production read confirms32a90b96-5dd6-40fa-a0ba-44752ab7fc6a100% / source420c239 / Actions39568863829 success; no UX-10 deployment or duplicate run. Browser tool unavailable; no user session logout/closure, actual auth checks unverified. Report: docs/results/UX-10-english-contract.md.

## UX-10 final integration and private Worker deployment (2026-10-21)

- Supersedes the historical UX-10 backend checkpoint above. Backendcafb7b4 + Claude frontend7d11864/final handoff5117cfa integrated; release2e0ecf4a5c070b3db3afdc2b032ad60ce1001219 pushed FF tocodex/mobile-deploy. No main merge or original Sites migration.
- Final build/types/docs Pass; lint0errors/31existingwarnings;15 browser scripts including strict audit Pass on unchanged built runtime. CI exact release whole441/441 Pass,0fail/skip/cancel. Korean source/evidence/hash and user/account/project isolation preserved; no schema/migration/data backfill.
- Actions39617441479 deploy job119282025520 completed success. Workerba91b046-4fc5-4ec7-b4e7-899beade5285 independently read at100%; source/version matched Actions output. Existing D1 has no pending migrations, none executed. Home303, Google redirect/no forced chooser, private API401 and English missing-session403/no loop confirmed at live URL.
- Authenticated production UI, live Google writes/mailbox and native phone/PWA behavior remain unverified because browser connection unavailable. Existing tab/session not navigated, closed or logged out. Auth-only checks grouped in one follow-up session; no speculative repeated login request.
- Main remains e6a7ef0, different from deployed private Worker source. Final report and durable evidence: docs/results/UX-10-english-contract.md, docs/evidence/ux-10-integrated/. Aggregate Actions run status recorded separately; proof docs are feature-only and do not trigger another deploy.

## UX-11 integrated private Worker release (2026-10-22)

- Latest private-Worker evidence supersedes earlier checkpoint/deploy-wait notes: release543dd7983cf853178259292c387f7c783e7dd812, Claude845f1b0/0670d4a, backend3e1766e + final wiringf25b1eb. Actions39708188598 success; actual Worker d8cd317d-8934-4628-a2ad-c9b080e1460f100%. Existing DB/bindings/secrets/privacy retained; no migration/new cost/resource/main merge.
- Project-linked Tasks reuse project_steps, Notes/archive/export retained; verified selected Calendar/manual-create target and consent contract; shared LAM Research journal/date/material read plus revision-safe partial editor; multi-day KST month/day/Home data and intended Korean project tabs. Claude graphite/pinned bar/fade/swipe frontend is integrated.
- Local/CI unit458 pass; projectdocs/types/build pass; lint0errors30warnings; UX01–11 affected browser catalogue and strict audit pass (UX04 selector corrected and rerun). Built API/D1 plus synthetic Google wiring proves persistence/roles/retries; it is not personal Google write evidence.
- Anonymous HTML/API gates verified on release. A new tab using the available Chrome browser reaches Google account selection; no authenticated final screen or real Calendar grant/write success claimed. Original calendar tab and new login handoff are preserved; one bundled human login/Calendar-consent request issued, no logout/secret extraction.
- Main remains distinct historical e6a7ef0; private production source is mobile-deploy543dd79. Proof-only follow-up docs do not deploy. Result: docs/results/UX-11-project-tasks.md; durable mapping: docs/evidence/ux-11/integration.md.


## UX-12 integrated private Worker — 2026-10-22

Release1de3f540de68cf6f36376974cb821abcad414923 on codex/mobile-deploy; Actions39718648558 success,468/468 tests. Worker f6b57714-2891-4d1a-b09d-c92d8ef2bdf0100% at the same private URL. Claude bcf8976/f8a9949 integrated in5bb3210, bounded Calendar callback/manual update and Tasks preserved-record CAS wired. My Note menu/editor removed; old data/shared tables/project memos retained, archive/old note paths lead into Tasks. Actual mailbox last verified Day8(8 messages), no Day27 found in documented scope; authenticated app import and human Calendar consent still unavailable pending owner sign-in. Fresh production navigation required Google account selection; old rendered home is not authenticated verification. No arbitrary personal calendar write, migration/new resource/cost/main merge. Main e6a7ef0 remains distinct. Full report: docs/results/UX-12-calendar-learning.md, exact source/version proof: docs/evidence/ux-12/deployment-proof.json. This is proof metadata, not another deployment.

## MAIL-CONFIRM backend (2026-10-23, 로컬 완료)

- 독립 `codex/mail-confirmation`은 최신 모바일 UX-18 `9537f5c` 기반. 원본 worktree 미커밋 변경 보존.
- 기존 library ID/user-message dedupe를 재사용한 explicit Confirm, 별도 nullable confirmed_at, 인증·사용자별 범위·첫 시각 유지·no-store/first-primary를 구현했다. Gmail 쓰기·읽음 변경·승인/발송·자동 보관/숨김 없음.
- GET /api/library 및 상세에 confirmed/confirmedAt, GET /api/library?view=attention에 이번 KST 주 전체 집계·서버 페이지, POST /api/library/:id/confirm. 모바일 Worker 직접 라우터도 같은 handler로 연결.
- 최종 527/527 테스트, validate:project/tsc/lint(오류0·기존warning33)/build 및 변경 코드 lint/diff check Pass. 합성 D1/실제 built Worker 검증이며 실제 Gmail/운영 저장 검증은 아니다.
- 계약: docs/contracts/mail-confirmation.md. 결과/Claude 직접 인계: docs/results/MAIL-CONFIRM.md, MAIL-CONFIRM-claude-handoff.md.
- 새 migration 0025는 로컬만 검증, 원격 적용·배포 없음. 기존 0024 승인을 새 SQL 승인으로 확대하지 않는다. Claude UI 연결과 승인된 대상 migration/통합·배포가 남는다.

## UX-19 local integration (2026-10-23)

- Claude 최종 dab2ea6과 backend 7dbca7c의 patch-equivalent e58e14e를 직접 확인한 독립 codex/ux-19-integration. backend 중복 적용 없음. cf62f0e 문서만 a243b1d로 반영. 원본 미커밋 변경 보존.
- 카드 간격·YH 시작/아이콘·실제 Confirm/D1/전체 집계 통합. 늦은 page 2 확인을 새 summary에서 이중 차감하는 UI 결함 수정. UX06 키보드 검사는 SSR 가시성 후 client 초기화가 끝나도록 안정화(단언 유지).
- 최종 527/527, validate/tsc/lint(오류0, 기존warning33)/build, 실제 built Worker UX19·UX06·UX09 browser Pass. 합성 D1/OIDC, Chrome emulation이며 실제 설치 앱 OS splash/실데이터 Confirm/새 배포 성공 주장이 아니다.
- 기존 서비스 비로그인 gate만 실제 확인: home303→auth/login, attentionAPI401. remote schema SELECT/PRAGMA는 Cloudflare7403으로 미확인. 원격 migration0025 및 배포 미수행.
- docs/results/UX-19-integration.md 및 docs/approvals/UX-19-0025.md에 정확한 대상/SQL/해시/활성 gate 보존/필요 승인·인증을 기록. 기존0024 승인과 코드 배포 승인을 새0025 승인으로 확대하지 않았다.

UX-19 integration implementation commit: `262bf7a7c2603f4f5bd5c5dd46e235f06cb2ab61`, branch `codex/ux-19-integration`. 승인 패킷/실제 확인 범위는 위 결과 문서를 기준으로 한다.

## UX-21 mobile navigation performance (2026-10-24)

- Codex 구현은 `codex/ux-21-mobile-navigation-performance`에 있으며, UX-20 최신 모바일 수정(`095dd5d`)과 통합했다. 명시적 탭/키보드/수평 스와이프 의도 때 Home·Projects·Settings 라우트와 허용된 same-origin 읽기를 미리 시작한다. Calendar/Gmail/Notion/weather provider fetch와 모든 쓰기는 제외한다.
- 읽기 handoff는 최대 10초이며, 취소·소비·만료 때 정리한다. 준비된 기존 snapshot은 중복 갱신하지 않는다. UX-21 및 UX-09 반응형·탭 회귀 브라우저 검사 Pass.
- 통합 최종 소스 전체 테스트 527/527, project docs validation, TypeScript, lint(오류 0·기존 warning 33), private Worker build Pass. 실제 기기·로그인 세션 검증은 하지 않았다.
- `codex/mobile-deploy` `30bcde0d4ed220e28c56e41b5f00571cabf29b13` 배포 완료. Actions `40102754355` 성공; Worker `8bf52b8a-a703-4c29-aa06-856108d55794` at `https://yongju-os-private-trial.yongju5138.workers.dev/`. 기존 D1 migration 사전검사 no-pending, 이번 workflow migration 미실행. 익명 Home 303→로그인 및 `/api/projects` 401 확인; 실기기·인증된 개인 흐름은 검증하지 않음. 전체 증거는 `docs/results/UX-21-mobile-navigation-performance.md`.
# Gmail Needs Attention broad inbox integration (2026-11-08)

- `codex/gmail-attention` adds an owner-scoped, metadata-only Gmail attention inbox alongside the existing selected-label/Daily learning import. It uses existing `gmail.readonly`, broad paginated inbox discovery, Gmail History deltas, deduplicated message storage, per-thread display grouping, and deterministic non-AI classification.
- Home Needs Attention now combines existing saved materials and Gmail items with All / Action Required / Research & Insights / Daily Briefing filters, Gmail original links, read-vs-ack state, sync status, and Curlio-only acknowledge/snooze/hide/pin actions. Gmail read/archive/delete/labels are never changed.
- Additive D1 migrations `0027_gmail_attention_inbox.sql` and `0028_gmail_attention_history_cursor.sql` passed a restore drill against a fresh production export in isolated SQLite: 72 prior tables and 1,156 rows unchanged, SQLite integrity `ok`, no foreign-key violations. They have not been applied remotely.
- Synthetic Gmail/D1 tests cover pagination, History deltas, McKinsey-equivalent Research classification, Daily preservation, filters, de-duplication, actions, and user isolation. No authenticated production Gmail session was available; no live McKinsey message presence or authenticated UI persistence is claimed.
- Full test suite (600/600), `pnpm validate:project`, `pnpm typecheck`, and production build passed. Lint passed with 37 repository warnings and zero errors. PR #56 targets `codex/mobile-deploy`; remote D1 status recheck failed with Cloudflare error 7403, so it remains open and no production migration/deployment ran. API details and release boundary are in `docs/contracts/gmail-needs-attention.md` and `docs/results/GMAIL-NEEDS-ATTENTION.md`.
