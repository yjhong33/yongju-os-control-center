# Codex Result Report — UX-18

## Outcome
- 상태: Partial — frontend/backend 통합·승인 범위 private Worker 배포 완료. 실제 LAM 메일 동기화는 기존 Gmail `gmail_unavailable` 상태로 확인되지 않았고, 원격 홈 설정 테이블 적용은 별도 승인 대기.
- 한 줄 결과: Claude UX-18 최종 frontend를 Codex API에 통합해 private trial Worker에 배포했다. 새 홈 설정 테이블이 원격에 없어 UI는 저장 불가를 정확히 표시하며, 원격 테이블 적용은 이번 지시에 따라 보류한다.

## 통합 출처
- Codex backend 계약/구현: `d151b21`, `e2e2d4f`, `d0b4763` (`ux-18-home-projects`, `ux-18-gmail-learning`, `ux-18-grants`).
- Claude 최종 로컬 브랜치 `claude/UX-18-home-cards-grants`, 최종 commit `8ae29f5b08ef3880e2ced81f8aa486e0b7371142`. 해당 SHA가 원격 브랜치와 일치함을 확인했고 문서·UI 소스를 해당 worktree에서 직접 읽었다.
- 최종 통합 commit: `3b4067ba72060871a7009d44050cc55d6d84093e` (`codex/ux-18-home-mail-learning`). 검증 및 결과 갱신 commit `df6ef0e5671f89f0f20e50892e8e1f6ac98d5c67`을 `codex/mobile-deploy`에 fast-forward push했다.
- 배포 source SHA: `df6ef0e5671f89f0f20e50892e8e1f6ac98d5c67`. [GitHub Actions run 39901421362](https://github.com/yjhong33/yongju-os-control-center/actions/runs/39901421362) 성공. Worker version `8973cfe0-7b85-4801-8966-b403ef9d9726` 100% traffic.

## 변경 파일
| 파일 | 변경 목적 |
|---|---|
| `app/home-view.tsx`, `app/components/v2/*` | 홈 편집·프로젝트 정보·메일 라벨·지원사업·메모·LAM 화면과 responsive 디자인 통합 |
| `lib/life/display-settings-api.mjs`, `app/api/display-settings/route.ts`, `worker/private-api.mjs` | 사용자별 섹션/프로젝트 순서·외형 설정, CAS, 명시적 schema 부재 처리 |
| `lib/gmail/*`, `lib/lam/*`, `lib/projects/project-mail-actions-api.mjs` | label ID 동기화 재사용, 일기 섹션·첨부 provenance, 보수적 일정 추출 |
| `lib/projects/grant-unified.mjs`, `lib/projects/program-api.mjs` | 지원사업 출처 통합과 정확한 중복 연결·한국어 계약 |
| `db/pending/0024_account_display_settings.sql` | 승인 전용 additive table SQL. 정식 migration chain에는 추가하지 않음 |
| `tests/ux18*` | 격리 D1·실제 Worker/API·중복/충돌·파서 회귀 검증 |

## 검증 결과
| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| `pnpm validate:project` | Pass | 프로젝트 문서 13개 |
| `pnpm exec tsc --noEmit` | Pass | 오류 없음 |
| `pnpm lint` | Pass | 0 errors, 기존 warning 33개 |
| `node --test tests/*.test.mjs` | Pass | 509/509, 실패·skip 0 |
| `pnpm build` → `node --test tests/ux18-worker.test.mjs` | Pass | build 종료 후 순서대로 실행, built Worker 1/1. SQL 첫 줄 주석을 제거해 검증을 건너뛰지 않고 유효한 comment+CREATE SQL을 그대로 D1에 전달하도록 수정 |
| `tests/ux18-account-layout.browser.mjs` | Pass | Chrome + 실제 built Worker + 격리 D1. 실제 API 아이콘/색 저장·조회, 동시 변경 CAS, 생성 중 외형 저장 실패 시 프로젝트 한 번만 생성, 홈 섹션/프로젝트 순서 저장·모바일/웹 공유·reload·충돌 시 draft 보존을 확인 |
| `tests/ux18-home-cards-grants.browser.mjs` | Pass | 앱의 실제 display-settings route와 격리 DB, 실제 저장 API·지원사업/라벨/메모/LAM UI. Gmail/Calendar upstream은 합성 endpoint라 실제 계정 연동 증거는 아님 |
| `AUDIT_STRICT=1 tests/design-audit.browser.mjs` | Pass | 390/834/1440px, Light/Midnight, 페이지·접근성 strict 감사, `no findings` |
| `git diff --check` / `pnpm validate:project` | Pass | 최종 결과·TASK·상태 기록 후 통과, 프로젝트 문서 13개 |
| 최종 `pnpm build` 후 `node --test tests/ux18-worker.test.mjs` | Pass | 같은 최종 빌드에서 순차 실행, built Worker 1/1 |
| GitHub Actions `39901421362` | Pass | source/build/tests, read-only migration gate, 기존 D1 binding 그대로 deploy, private HTML/API gate 통과 |
| 배포 URL 인증·비인증 확인 | Pass | [private trial Worker](https://yongju-os-private-trial.yongju5138.workers.dev/) 비인증 Home은 `/auth/login`으로 303, `/api/projects`는 401. 인증 Chrome에서 새 UI 로드 |
| 배포 후 원격 D1 read-only 재확인 | Pass | Worker `8973cfe0`; `account_display_settings` 없음, migration 24, 조회에서 row write 없음 |

Claude handoff의 자체 browser 검사는 home-settings mock 경로와 실제 backend trial 경로를 분리해 보고했다. 최종 통합 소스에서는 그 결과를 그대로 재사용하지 않고 위 실제 Worker+격리 D1 브라우저 검사를 별도로 수행했다. installed Chrome emulation은 실기기 검사가 아니다.

## 실제 자료·서비스 대조
- Gmail 실제 검색/본문/첨부 조사: `docs/results/UX-18-source-audit.md`. 2026-10-02 이후 대상 범위에서 `[용주 아침 다이어리]` 19건의 발신자·실본문·LAM section 및 PPTX를 조사했고, 10/3–10/20과 10/22에서 Day 9–27의 학습일 근거를 확인했다. 본문 요약/교안·첨부 교안을 구분했고 10/21·10/23은 발견되지 않았다. 10/2의 독립 학습·보강과 기존 8개 자료/사용자 기록을 보존한다.
- 위 조사 수는 수집 후보 수이며 현재 사이트에 저장 성공한 수가 아니다. 코드상 동일 메일·section key로 재수집은 idempotent이고, 수신일/학습일·원본 message/attachment 관계를 보존한다.
- 배포 후 인증 UI에서 LAM Onboarding › 학습은 여전히 8 lessons / 0 records, 최근 일자 2026-10-02다. Settings에는 기존 `Daily`와 `Study` 라벨이 같은 Lam Onboarding 프로젝트에 연결되어 있고 older-mail 진행은 `done`이다. Gmail은 `Last success 10/23 11:57 · retry waiting (gmail_unavailable)`였다. 첫 확인은 5분 제한(`Checked recently; waiting for the 5-minute interval`)으로 종료됐다. 제한 후 다시 시도한 기존 read-only sync는 “Gmail didn’t respond. Try again shortly.”로 실패했고 UI에는 `gmail_unavailable`이 남았다. 신규 lesson 수집/저장은 확인하지 못했다. 권한 재연결/확대, 메일 읽음/삭제는 하지 않았다.
- Gmail 지속 갱신은 연결·label binding이 있는 기존 화면 방문/복귀/보이는 동안 최대 5분 sync 경로다. Gmail/LAM 전용 Cron은 실제 설정되어 있지 않으므로 브라우저를 닫아도 자동 업데이트된다고 주장하지 않는다.
- 일정은 명시적인 근거가 있는 날짜 마감만 프로젝트 내부 날짜 step으로 자동 반영한다. 시각·상대 날짜·연도 불명·수정/취소는 검토 후보이고 Google Calendar 쓰기는 없다.
- 특허 사업화 실제 화면 기준은 수동 등록 3 + 유사 참고자료 3 + Notion 추적 5의 혼재였다. 배포 후 한국어 통합 UI는 현재 6개와 마감 2개를 보여 주며 자동 추적은 연결 권한 필요 상태로 4개 날짜 미정과 출처 경고를 보존했다. 기존 Notion 마지막 성공은 10/23 00:58 KST다. 코드는 정확한 URL/공고 식별 근거로만 한 목록에 연결하고 원본·메모·실패 상태를 보존한다. 이번 세션에서 Notion live refresh 또는 원격 Notion 쓰기는 실행하지 않았다. 기존 manual POST는 scraper 결과를 Notion에 upsert할 수 있어 승인 경계를 넘지 않도록 실행하지 않았다.
- 메모 삭제는 기존 archive/restore 기반 soft delete/Undo다. Gmail·첨부·프로젝트 원본은 삭제하지 않는다.

## 완료조건 판정
- [x] 홈 순서·프로젝트 외형 API 계약, 소유자 격리, CAS, reset/실패 테스트.
- [x] Gmail label ID/binding/sync, 일정 후보·중복, morning-diary section/attachment 파서와 익명화 fixture.
- [x] 지원사업 정확 연결/한국어 display contract, 복구 가능한 memo 삭제 UI.
- [x] Claude frontend 최종 브랜치 직접 검증·통합 및 모바일/데스크톱 Chrome 검사.
- [x] 신규 D1과 기존 23-migration schema 업그레이드/재실행 SQL을 격리 DB에서 검증.
- [x] 기존 private Worker 배포/Actions와 인증 브라우저 새 UI smoke 확인.
- [ ] 실제 아침 다이어리 학습 항목이 사이트에 저장된 수와 재수집 후 중복 0 확인.
- [ ] `account_display_settings` 원격 적용. 명시 승인이 없어 실행하지 않음.

## 원격 DB와 배포
- 실제 원격 D1 read-only 확인: 대상 `yongju-os-private-trial`, ID `e04c7fec-66e9-439c-8c06-4ffd786b3bf1`. migration 24개, 최신 `0023_ux_09_mail_metadata.sql`; `account_display_settings`는 없고 공식 migration 목록에는 pending migration이 없었다.
- 원격 SQL/migration 실행은 하지 않았다. 신규 테이블 하나에 대한 정확한 SQL·영향·백업/복구·배포 순서는 `docs/results/UX-18-db-approval.md`에 승인용으로 정리했다. 먼저 최신 D1 export 및 격리 복원 검증이 필요하며 과거 0023 전 backup은 현재 DB 백업 대체물이 아니다.
- 기존 Worker의 승인된 `codex/mobile-deploy` push는 이 요청과 이전 승인에 포함됐고 배포가 성공했다. 배포 SHA/Actions/URL은 위에 기록했다. 테이블 승인과 배포 권한을 혼동하지 않는다.

## 가정·잔여 위험
- 새 프로젝트는 저장된 계정 순서 끝에 붙는다. 기존 pin 필드는 보존하되 홈 카드 정렬에는 쓰지 않는다.
- D1 table 미적용 상태의 production UI는 `schema_required` 저장 불가를 정확히 표시해야 하며 localStorage에 성공처럼 저장하지 않는다.
- 아침 다이어리에서 발견된 자료가 자동으로 “학습 완료”가 되지 않는다. 사용자 답변·메모·완료 기록은 갱신하거나 생성하지 않는다.
- 실기기 Android/iPhone/WebKit과 Gmail 실제 데이터 동기화는 아직 확인 전이다. Google 연결 재인증이 필요할 수 있으나 UI 오류만으로 만료를 확정하지 않았다.

## 외부 영향과 승인
- 메일 발송·Gmail 라벨 변경/메일 읽음/삭제·Google Calendar 쓰기·Notion 쓰기·사용자 데이터 삭제·새 권한/비용·공개 확대·AI API 호출: 없음. 기존 Gmail read-only “Check new mail”을 두 차례 시도했으며 한 번은 5분 제한, 한 번은 upstream 응답 오류로 끝나 새 자료 import는 발생하지 않았다.
- 비밀값·실제 메일 원문·개인정보: 저장소에 기록하지 않음.
- 필요한 승인: private D1에 `account_display_settings` 빈 테이블 하나 추가. 명시 승인이 이뤄지기 전 원격 적용 금지.

## 후속 작업
- 기존 5분 Gmail 재시도 가능 시점에 label sync를 다시 확인한다. `gmail_unavailable`이 지속되거나 기존 연결 토큰의 재인증/OAuth 동의가 요구되면, 그 직접 로그인 단계만 묶어 사용자에게 요청한다. 실제 반영 수는 확인 전까지 0건 확정이 아니라 “미확인”으로 둔다.
