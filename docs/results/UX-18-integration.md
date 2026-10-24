# Codex Result Report — UX-18

## Outcome
- 상태: Partial — 사용자 승인 범위의 D1 schema 적용, backend/frontend 통합, private Worker 배포 및 홈 설정 실 API 검증 완료. 실제 LAM 신규 메일 저장은 Gmail 동기화 실패로 미완료. Notion 자동 upsert는 기존 연결의 편집 권한이 부족함을 확인.
- 한 줄 결과: 홈 설정은 실제 원격 D1/API에서 저장·재조회되고 같은 계정 브라우저에서 유지된다. 메일 자료는 실제 앱 저장을 증명하지 못했으므로 기존 LAM 8건을 보존하고 추가 자료로 표시하지 않았다.

## 통합 출처와 배포
- Claude 최종 frontend 로컬 branch `claude/UX-18-home-cards-grants`, commit `8ae29f5b08ef3880e2ced81f8aa486e0b7371142`를 직접 읽고 통합했다. 독립 frontend mock 검사와 실제 backend 시험 빌드를 구분했고, 최종 통합에서는 built Worker + 격리 D1 browser 검사를 직접 수행했다.
- Codex backend 통합은 `codex/ux-18-home-mail-learning`에서 진행. 승인 D1·첫 통합 Worker 배포 source `c1216b200f066e70f72dfa323fcb7f6c9aec4670`, UI 안내 수정 source `8c45eb6be7c854a1dec9757811319615da506580`.
- `8c45eb6`의 Actions run [39909115971](https://github.com/yjhong33/yongju-os-control-center/actions/runs/39909115971)은 성공. 기존 private Worker version `1a8ca8be-7ad6-4f62-a744-5f1ad1406fa1`가 100% 트래픽으로 배포됐다. 사이트: [YH Manager private trial](https://yongju-os-private-trial.yongju5138.workers.dev/).
- Gmail의 첫 안전 단계 분류 source `310a4ffb775d3f268254fdd170891bcdec1b11b3`는 Actions [39910512020](https://github.com/yjhong33/yongju-os-control-center/actions/runs/39910512020) 성공, Worker version `076dfe27-d345-4e8f-8f73-8a4cabf27fce` 100%로 배포됐다.
- 후속 sub-phase 계측 source `77ffff5f618e68744ffc39527aed72522bd0cb29`는 Actions [39911991596](https://github.com/yjhong33/yongju-os-control-center/actions/runs/39911991596) 성공, Worker version `df84fa89-6b8f-4122-b652-ef0b9415dd5a` 100% 배포됐다. 추가 계측은 message read/parse, metadata/message 저장, LAM parse/lookup/save, attachment 및 일정 저장으로 범위를 구분한다.
- main 병합은 하지 않았다.

## 변경 범위
| 파일/영역 | 목적 |
|---|---|
| `app/home-view.tsx`, `app/components/v2/*` | 홈 편집·프로젝트 카드/정보·지원사업·메모·LAM UI 통합 |
| `lib/life/display-settings-api.mjs`, `/api/display-settings` | 사용자별 섹션/프로젝트 순서·아이콘/색상·CAS·복원 계약 |
| `lib/gmail/*`, `lib/lam/*`, project mail actions | 라벨 ID 동기화, 일기 내 학습 섹션·첨부 provenance, 일정 후보와 중복 방지 |
| `lib/projects/grant-unified.mjs`, `lib/projects/program-api.mjs` | 한국어 단일 지원사업 목록, 출처/마지막 확인, 안전한 동일사업 연결 |
| `drizzle/0024_ux_18_account_display_settings.sql` | 승인된 빈 설정 테이블 하나를 formal migration/history에 추가 |
| `tests/ux18*`, Gmail/LAM fixture tests | migration, real API, 소유권·CAS, 오류, idempotence, 파서 회귀 검증 |

## D1 승인 적용 및 실제 홈 설정
- 승인 대상: 기존 D1 `yongju-os-private-trial`, ID `e04c7fec-66e9-439c-8c06-4ffd786b3bf1`. 2026-10-23에 승인된 `account_display_settings` 단일 CREATE TABLE만 적용했다.
- 적용 전 백업: `.sites-runtime/private-backups/ux18-account-settings-preapply-20261023.sql`, mode 0600, SHA-256 `434331369d601ee52ad6db6277f2a1dd1d3dea728e5a67a98095522f20413b17`. 전체 export를 격리 SQLite에 복원해 integrity `ok`, FK violation 0, 기존 61 app table의 schema/행 수 동일을 확인했다.
- 적용 직전 D1 ID 및 실제 schema를 재확인했다. 새 테이블을 migration history의 25번째 행(`0024_ux_18_account_display_settings.sql`)으로 기록했다. 다른 table/column/index 및 기존 사용자 행은 변경·삭제·재적재하지 않았다. 적용 후 schema와 migration history를 read-only 재확인했다.
- 실제 인증 API + 원격 D1에서 홈 섹션 순서, Next Actions 프로젝트 순서, 아이콘·색상 저장/재조회, 새로고침/재접속 유지, 모바일/웹 공유를 확인했다. 동시 version 충돌은 최신 서버 상태 재조회·draft 보존, 저장 실패 복구와 기본값 복원, owner 격리는 격리 D1 실제 Worker 검사에서 통과했다. 원격 설정 행의 현재 version 3, section 3개, project order 6개를 확인했으며 기존 값을 덮어쓰거나 시험 후 방치하지 않았다.
- 신규 DB / 기존 DB upgrade / 중복 재실행 migration 검증과 첫 적용 전후 서버 호환성을 통과했다. 기존 사용자 data rollback은 DROP이 아니며 새 설정 행을 보존한다.
- 상세 백업·복원·적용 근거는 `docs/results/UX-18-db-approval.md`.

## 실제 Gmail·LAM 자료 대조
- Gmail 연결 도구로 2026-10-02 이후 실제 메일의 제목·보낸 도메인·본문·섹션·첨부를 확인했다. `[용주 아침 다이어리]` 형식 20건(10/3–10/23 범위에서 조회), 독립 학습 메일 4건을 조사했고, 조회 범위에서 새 이름 `Daily 브리핑`으로 된 메일은 발견되지 않았다. 일기 메일은 LAM 섹션이 있을 때만 후보가 되며 일반 일정·뉴스·브리핑 전체를 학습으로 저장하지 않는다. 실제 원문·주소·개인정보는 repo에 넣지 않았다.
- 원격 앱 DB read-only 대조: `gmail_project_messages`에 아침 다이어리 18건, Daily 브리핑 0건; `library_items` 학습 시트 8건, `gmail_imports` 8건이다. 확인된 Connector 메일 20건과 앱 저장 자료는 다른 수치다. 앱에 있는 메시지 18건은 LAM lesson import 성공을 증명하지 않는다. LAM Onboarding 화면에는 기존 8개만 남아 있고 2026-10-02 이후 신규 lesson 저장·재조회·화면 표시 수는 0건 확인이다.
- 실제 앱의 read-only sync는 첫 phase 진단에서 `gmail_sync_message_import`, failure count 6, connection state `connected`, connection failure `NULL`로 종료했다. 마지막 provider 시도 2026-10-23 06:21:00.734 UTC, backoff 만료 06:37:06.604 UTC. OAuth 만료/명시적 scope 거부가 아니다. 외부 Gmail Connector가 읽을 수 있다는 점은 앱 OAuth/Worker path 성공을 뜻하지 않는다.
- 해당 단 한 번의 provider 시도 전후 read-only D1 비교에서 새 `gmail_project_messages`, `learning_sheet`, `gmail_imports` 행이 0건이었다. 배포 UI에서 cooldown 뒤 `Check new mail`을 한 번 조작했지만 앱 세션이 만료돼 “Your session ended. Please sign in again.”가 표시됐다. 이후 D1의 `last_attempt_at`, failure code/count는 이전 값 그대로여서 후속 worker provider 요청은 발생하지 않은 것으로 확인했다. 이 조작은 재인증/OAuth 동의가 아니며 provider failure stage도 새로 밝혀주지 않았다.
- 배포된 후속 계측은 read, metadata/message 저장, LAM parse/lookup/save, 일정 저장 단계 코드만 기록하고 원문 예외·토큰·message 내용을 기록하지 않는다. `message_read` 예외를 포함한 focused test에서 실제 예외 문자열이 응답에 노출되지 않음을 검증했다. 다음 실제 sync는 사용자가 app에 로그인한 뒤 기존 cooldown 이후 한 번만 시도할 수 있다.
- 이전/새 일일 통합 제목과 독립 메일 parser는 실제 익명화 fixture로 검사했다. 제목 변형·다중 LAM section 분리·섹션 없는 일반 브리핑 제외·동일 원문/ID 중복방지·수신일과 명시 학습일 분리, Day/날짜 추정 금지, 사용자 답변·메모·완료 보존을 검증했다. 새 자료의 실제 앱 저장은 아직 미완료다.
- 현재 browser foreground/resume 및 기존 5분 polling 동기화가 있고, 이번 승인 구현은 기존 `0 15 * * *` Cron에서 Daily/Study만 매일 확인하도록 연결한다. 새 trigger는 없다. 배포 뒤 실제 첫 Cron 실행 로그 전에는 서버 Cron 실행 성공이라고 보고하지 않는다.
- 이번 범위에서 Gmail 발송·삭제·읽음 변경, Calendar 외부 쓰기를 하지 않았다.

## 실제 Notion 지원사업 상태
- 연결 대상은 기존 `공고·기회` database/data source `b392145a-b62f-4149-9177-065f881365a0`. 앱의 deployed GET이 목록/스키마를 읽어 cache 5건을 갱신했다. 이는 별도 Notion Connector identity로 읽은 증거와 구분된다.
- deployed app snapshot은 `partial`, `collectionErrorCode='notion_permission_required'`, cached items 5, read success/attempt 시각 2026-10-23 05:58:06 UTC로 확인됐다. 실제 앱은 목록 읽기에 성공하지만 `grant-sync.mjs`의 기존 upsert가 403 permission을 받아 저장하지 못한다. 이 세션에서 Notion POST/upsert를 새로 실행하지 않았다.
- 배포된 UI는 한글 목록에서 자동 추적과 수동/과거 자료를 단일 목록으로 보여 주며, 현재 6건·마감 2건. Notion 읽기 실패와 읽기는 성공했으나 편집 권한이 없는 상태를 구분한다. 기존 5건 cache와 수동 자료·메모·원본 링크를 보존한다. UI에서 직접 연결이 없는 제목은 합치거나 삭제하지 않았다.
- 사용자 직접 조작: 기존 Notion app integration을 **기존 `공고·기회` database에만 편집 가능하게 공유**해야 한다. 새 integration이나 전체 workspace 공유는 필요하지 않다. 복구 뒤 기존 승인된 범위에서 읽기/목록 갱신을 검증한다.

## 검증
| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| `pnpm validate:project` | Pass | 프로젝트 문서 13개 |
| `node --test --test-concurrency=1 tests/*.test.mjs` | Pass | 현재 local sub-phase source 514/514, 실패/skip 0 |
| `pnpm exec tsc --noEmit` | Pass | 오류 0 |
| `pnpm lint` | Pass | 오류 0, 기존 warning 34개 |
| `pnpm build` → `node --test tests/ux18-worker.test.mjs` | Pass | 순차 실행, final built Worker test 1/1 |
| `tests/ux18-account-layout.browser.mjs` | Pass | built Worker + 격리 D1, 실제 API 저장·재조회·공유·reload·CAS/failure/reset/소유권 |
| `tests/ux18-home-cards-grants.browser.mjs` | Pass | Mail labels, grants, memo/LAM UI + isolated backend; Gmail/Notion upstream은 합성 |
| `AUDIT_STRICT=1 tests/design-audit.browser.mjs` | Pass | 390/834/1440, light/dark, no findings |
| Gmail/LAM focused tests | Pass | 22 tests, failure reason/backoff, safe message-read error redaction, Daily/이전 제목/독립 mail parser, idempotence |
| GitHub Actions `39909115971`, `39910512020`, `39911991596` | Pass | 승인 D1 migration preflight/current history, build/test, existing Worker deploy/private gate; last run deployed detailed safe Gmail phases |
| Chromium 실제 배포 site | Partial | 설정/Gmail 연결 UI와 grants Korean permission message 확인. 마지막 재시도는 app session expiry로 provider까지 가지 않음. 이는 실기기가 아님 |
| `git diff --check` | Pass | 소스/문서 diff 검사 통과 |

## 완료조건 판정
- [x] 홈 편집·카드 순서·아이콘/색 저장, 실제 API/D1, cross-device account share, CAS/실패 복구, 기본값 복원.
- [x] 사용자 승인된 빈 D1 table 하나, 격리 restore 검증, 정식 migration 25번째 이력, 기존 row 보존.
- [x] UX-18 Claude frontend 최종 소스 통합, strict UI audit/browser/API 검사, 승인된 private Worker 배포.
- [x] 프로젝트 Gmail binding·label ID·메일 본문/첨부 경로·일정 후보·중복 보호 구현과 fixture 검증.
- [x] 한국어 지원사업 통합 목록, 근거 기반 병합, memo soft delete/undo 구현·격리 검사.
- [x] Daily 브리핑/이전 `[용주 아침 다이어리]`/독립 LAM 메일 분류·섹션 extraction fixture와 중복 검사.
- [ ] 앱 로그인 세션 복구 후 상세 safe phase 배포본에서 read-only Gmail 동기화 1회, 10/2 이후 자료 반영·DB 재조회 및 LAM/Calendar LAM Research 확인. 현재 앱 DB lesson은 기존 8건이며 신규 저장을 확인하지 못함.
- [ ] Notion 기존 integration의 기존 대상 database 편집 공유 후 실제 자동 upsert/목록 갱신 확인.
- [ ] 앱이 닫혀 있어도 도는 Gmail/LAM 서버 cron. 기존 cron은 해당 자료를 sync하지 않으며 새 실행은 이번에 승인되지 않음.
- [ ] 실기기 iOS/Android. 확인한 390px Chrome은 viewport emulation이다.

## 외부 영향과 승인
- Gmail 읽기/동기화: 기존 app 연결 scope는 read-only로 유지. 상세 진단 배포 뒤 한 번의 브라우저 조작은 app 로그인 세션 만료로 provider sync까지 도달하지 않았다. Gmail OAuth 재연결은 수행하지 않았다. 메일 발송·삭제·읽음 상태 변경 없음.
- Notion: 이 세션에서 write/upsert 수행 없음. 기존 integration의 database 한 곳 편집 권한 필요.
- Calendar: Google Calendar 쓰기 없음.
- D1: 단일 승인 table 적용만 했으며 기존 user data 변경/삭제 없음.
- 추가 승인: Gmail server Cron을 원한다면 기존 worker 1일 1회로 연결된 `Daily`/`Study` label의 Gmail readonly metadata/message 요청(최대 기존 페이지 한도 20건/label)을 수행하는 범위, 실행 시각·quota 영향·동시성 정책을 별도로 승인해야 한다. 현 설계상 incremental API calls 및 Worker execution 증가가 있으므로 승인 전 추가하지 않는다.
- 비밀값/실제 메일 원문/개인정보를 저장소에 기록하지 않았다.

## 후속 사용자 조작
1. Notion의 기존 `공고·기회` database에서 기존 앱 연결을 편집 가능으로 공유한다. 전체 workspace 공유나 새 integration 생성은 하지 않는다.
2. [YH Manager private trial](https://yongju-os-private-trial.yongju5138.workers.dev/)에서 Google 로그인 세션을 복구한 뒤 Settings → Connections → Gmail → **Check new mail**을 한 번 눌러 상세 단계 결과를 확인한다. 새 결과가 `gmail_auth_expired`, `gmail_scope_insufficient`, `gmail_token_unreadable` 중 하나일 때만 기존 read-only 연결을 같은 계정으로 재인증한다. 현재 상태만으로 Gmail OAuth 재인증이 필요하다고 단정하지 않는다.
3. 현재 승인된 Daily/Study 전용 일일 Worker Cron을 배포 후 운영에서 확인한다. 첫 실제 실행 전까지 운영 자동수집은 확인 대기 상태다.

## Gmail/LAM Daily·Study 일일 수집 후속 (2026-10-23)
- 사용자는 Google 세션을 복구했다. 보존된 로그인에서 실제 사이트의 `Check new mail`을 실행한 결과, OAuth/label/message 조회 뒤 **첨부 처리 단계**에서 `gmail_sync_lesson_attachment` 실패가 기록됐다. 시점 2026-10-23 07:01:45 UTC, 연속 실패 6, backoff 종료 07:17:51 UTC. 앱의 `gmail_connection`은 connected이고 해당 단계에서 신규 LAM lesson은 저장되지 않았다. 기존 LAM 8개와 완료/답변은 보존됐다. 이전 Worker는 내부 provider 세부 실패를 이 단일 코드로 접어 기록해 HTTP status를 소급 판정할 수 없다.
- 운영 DB 사후 read-only 확인 당시 `gmail_project_messages` 50행, `learning_sheet`의 `gmail-section:*` 0행, 독립 `gmail_imports` 8행이었다. LAM 화면은 기존 8개만 표시했다. LAM Research Calendar의 2026-10-19~25 주간에는 학습 이벤트가 없었다. 따라서 Connector가 메일을 읽은 것과 앱 원장에 저장된 것을 구분하며, 당시 신규 실제 저장은 0건 확인이다.
- 추가 구현은 기존 Worker Cron `0 15 * * *`(매일 00:00 KST)을 재사용하고 현재 연결된 `Daily`와 `Study` Gmail label ID만 읽는다. 기존 `gmail.readonly`, owner identity, lease/backoff, `gmail_project_cursors`, message identity/idempotence를 유지한다. label당 페이지는 최대 20건이며 opaque `nextPageToken`을 기존 cursor row 안에 보존해 초과분을 다음 일일 실행에서 이어 읽고, 미완료 기간의 watermark는 전진하지 않는다. 외부 Gmail fetch는 invocation당 최대 48회로 제한한다(Free 최대 외부 subrequest 50개 중 여유 2개). 기존 Cron trigger 외의 새 trigger/resource/schema는 없다. [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/) 기준 Free account는 Worker 100,000 requests/day, invocation당 외부 subrequest 50개 및 Cron trigger account당 5개다; Worker 자체 설정/기존 배포 대상은 현재 free-only workflow 확인을 통과해야 한다.
- 동기화 실패 시 safe 단계 코드, attempt, retry backoff를 기존 sync control에 쓰고 per-label attempt/success/imported/duplicate/pending/failure/warning을 기존 Gmail cursor에 저장한다. 실패 시 진행 page token은 유지해 재개하며, 저장된 메시지는 동일 ID로 중복 방지한다. 첨부 추출 실패는 사용자에게 warning으로 남기고 본문 내 LAM 섹션·원본 메일 처리는 이어간다. 메일 본문은 로그/오류로 노출하지 않는다.
- Settings에 `Check Daily/Study learning` 수동 확인을 추가했다. 기존 선택 label 전체 확인은 별도로 남아 있다. 앱 실행 중 버튼, 앱 복귀 및 기존 polling은 계속 사용하며 새 일일 Cron은 앱이 닫혀 있어도 실행될 수 있게 구성했지만, 배포 후 실제 첫 Cron 실행 증거는 아직 없다.
- 합성 Worker/D1 테스트 31/31, 전체 테스트 518/518, `pnpm validate:project`, TypeScript, lint(0 error, 기존 33 warning), build, build 후 순차 built Worker 검사 통과. UX-18 브라우저 통합 테스트도 격리 D1에서 통과. strict audit 재실행은 로컬 workerd broken-pipe로 완료 증거를 만들지 못했다.
- 실제 `Daily 브리핑` 표본은 10/2 이후 이전 조회 때 발견되지 않았다. Daily/이전 `[용주 아침 다이어리]`/독립 메일 형식 파서와 no-LAM briefing, 21개 초과 page resume, cross-label dedupe, 실패 경고·재수집 안전성은 익명 fixture로 검증했으나 실제 신규 lesson 반영 건수는 새 Worker의 첫 실 sync 이후 확정한다.
- 새 source는 승인된 기존 codex/mobile-deploy fast-forward 배포 경로에 올린 뒤, 보존된 로그인으로 Daily/Study 한 차례 실행하여 sync 상태, D1 재조회, LAM lesson 목록과 LAM Research Calendar를 다시 확인한다. 다른 라벨은 조회하지 않는다.
- Notion 권한 복구는 별도다. 앱의 기존 `공고·기회` data source 읽기는 성공했고, collection upsert는 HTTP 403 `notion_permission_required`다. 대상 source ID `b392145a-b62f-4149-9177-065f881365a0`에 **기존 integration의 edit permission**이 여전히 필요하며 새로운 integration이나 전체 workspace 공유를 요구하지 않는다.
