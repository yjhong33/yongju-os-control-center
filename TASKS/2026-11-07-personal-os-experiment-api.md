# TASK — Personal OS 30일 실험: 저장 API와 D1 스키마

## 상태

- 상태: Completed (사용자 요청 보완·로컬 검증, PR #50 검토 대기)
- 담당: Codex (backend). 화면 연결은 후속 Claude TASK
- 목표 완료일: 2026-11-14
- 관련 이슈/실행 ID: Issue #48, 선행 PR `claude/nifty-ramanujan-nzd9wb`

## 1. 목표

`/life/experiment` 화면의 과제·습관 기록·회고·결정 일지가 로그인 사용자별로 D1에 저장되고 새로고침 후에도 그대로 다시 불러와진다.

## 2. 배경과 현재 상태

- 구현됨(프론트, DEMO): `/life/experiment` 5개 탭. 데이터는 `lib/personal-os/demo-adapter.mjs`의 메모리 어댑터에만 있다.
- 구현됨(규칙): `lib/personal-os/model.mjs` — KST 날짜, Day N, 기한 초과 계산, Insights 지표. 서버에서도 그대로 재사용한다.
- 없음: tasks / habits / habit logs / reflections / decisions 테이블과 API. 실험 기간 필드.
- 기존 자산: `life_goals`, `life_projects`, `life_journal_entries`, `/api/life` 라우트, `requireChatGPTUser`, `tests/d1-test-helper.mjs`.

## 3. 입력 자료와 기준 문서

- 필수: `docs/personal-os/PERSONAL_OS_FLOWS_v1.1.md` — "API contract proposal for Codex", "Metrics definitions", "Acceptance tests" 절
- 어댑터 인터페이스(응답 모양의 기준): `lib/personal-os/demo-adapter.mjs`
- 도메인 규칙: `lib/personal-os/model.mjs`, 테스트 `tests/personal-os.test.mjs`
- 기존 패턴: `app/api/life/route.ts`, `lib/life/life-data-store.mjs`, `db/schema.ts`, `drizzle/`

## 4. 사용자 흐름

1. 사용자가 `/life/experiment`를 연다 → 서버가 해당 사용자의 실험 프로젝트와 기본 습관 5개를 없으면 한 번만 만든다.
2. 습관을 원탭/선택기로 바꾸거나 과제를 완료·추가·편집·삭제하거나 회고를 저장한다 → 서버가 소유권·값을 검증하고 저장된 레코드를 돌려준다.
3. 새로고침하면 같은 값이 보인다. 실패하면 화면이 값을 되돌리거나 초안을 유지한다(화면 쪽 구현 완료).

## 5. 기능 요구사항

- MUST: 모든 쿼리를 세션 `user_id`로 한정한다. 다른 사용자의 id를 넣으면 404.
- MUST: 습관 기록은 (user_id, habit_id, log_date) 유일. PUT은 upsert, `state: "unknown"`은 행 삭제(=기록 없음).
- MUST: 상태 값 검증 — 습관 `success|failure|not_applicable|unknown`, 과제 `open|completed|on_hold`. 그 외 400.
- MUST: 날짜는 `YYYY-MM-DD`, 서버가 Asia/Seoul로 오늘을 계산. 허용 범위 = 실험 시작 3일 전 ~ 서버 기준 오늘. 미래 날짜 400.
- MUST: 기한 초과는 저장하지 않는다(파생 값). 서버가 과제를 자동 완료/실패 처리하지 않는다.
- MUST: 회고·결정 일지 원문은 받은 그대로 저장한다. 요약·해석을 생성하지 않는다(LLM 호출 금지, D-016).
- MUST: 쓰기 요청의 `clientMutationId`로 중복 요청을 막는다(같은 사용자+같은 id → 같은 결과).
- SHOULD: `GET .../insights?range=7|30`은 `model.mjs`의 `computeInsights`를 그대로 사용한다.
- SHOULD: 실패 원인 `causes`는 `FAILURE_CAUSES` 목록 안의 값만 허용.

## 6. 데이터 모델과 상태 변화

- 기존 `life_projects`에 nullable `period_start`, `period_end` 추가(additive). 실험 프로젝트는 목표 "10년 계획"에 연결.
- 신규(이름은 Codex 판단): tasks, habits, habit_logs(causes JSON), reflections(answers JSON 6개 + free_text, (user, project, entry_date) 유일), decision_entries, mutation 기록(idempotency).
- 상태 전이: 과제 open ⇄ completed(completed_on 기록/삭제), open ⇄ on_hold. 습관은 4상태 자유 전이.
- 기존 테이블의 기존 열·데이터는 수정하지 않는다.

## 7. API·도구·외부 연결

- 경로·메서드·바디는 기준 문서 표를 따른다. 응답 모양은 demo adapter 반환값과 같게 한다(`{ tasks, habitLogs: { "<habitId>:<date>": { state, causes } }, reflections, decision, decisionSavedAt }`).
- 외부 서비스 없음.
- adapter 경계: 화면은 adapter 인터페이스만 안다. 이 TASK는 서버만 만들고 화면 파일은 바꾸지 않는다.

## 8. 인증·권한·기밀·승인 경계

- 자동 실행 가능: 로컬 D1 마이그레이션 생성·적용, 테스트, 빌드.
- 사용자 승인 필요: 운영 D1 마이그레이션 적용, 배포, 기존 테이블 변경이 additive가 아닐 때.
- 저장·출력 금지: 이메일 등 개인정보를 로그에 남기지 않는다.

## 9. 오류·빈 상태·중복 실행·재시도

- 400 검증 오류는 `{ error: { code, message } }`, 401 미로그인, 404 소유하지 않은 리소스, 500은 내부 정보 없이.
- 빈 상태: 기록 없는 날 = 모든 습관 unknown, 빈 회고.
- 재시도: 같은 `clientMutationId` 재요청은 저장을 반복하지 않고 첫 결과를 돌려준다.

## 10. 구현 순서

1. 스키마 + 마이그레이션(additive) + store 함수 단위 테스트(d1-test-helper).
2. 실험·습관 seed(멱등) + `GET .../day`.
3. 습관 기록 PUT, 과제 CRUD, 회고 PUT, 결정 일지 GET/PUT.
4. insights GET(`computeInsights` 재사용).
5. `docs/contracts/personal-os.md`에 최종 계약(실제 경로·예시) 기록.

## 11. 테스트 시나리오

- 정상: 저장 후 다시 읽으면 같은 값. 날짜별 독립.
- 빈 상태: 첫 진입 seed 1회, 두 번째 진입에서 중복 없음.
- 권한/연결 실패: 다른 사용자 리소스 404, 미로그인 401.
- 중복: 같은 `clientMutationId` 두 번 → 레코드 1개.
- 회귀: `pnpm test:life`, `test:lam`, `test:search`, `test:personal-os`, `pnpm build`.
- 경계: KST 자정 전후 오늘 판정, 미래 날짜 거부, unknown ≠ failure.

## 12. 완료조건

- [x] 로컬에서 기록 → 새로고침 → 같은 값(API 수준 테스트로 증명)
- [x] 위 테스트·빌드 통과 로그
- [x] `docs/contracts/personal-os.md`, `PROJECT_STATE.md` 갱신

## 13. 범위 밖 항목

- 화면 변경, Demo 표시 제거, 홈 바로가기 카드(후속 Claude TASK)
- 반복 과제 자동 생성, AI 해석, 운영 배포

## 14. 결과 보고 형식

`CODEX_RESULT_TEMPLATE.md`를 사용한다.

## 15. 중단·에스컬레이션 조건

- 기존 테이블에 파괴적 변경이 필요할 때
- 인증 방식 변경이 필요할 때
- demo adapter와 다른 응답 모양이 꼭 필요할 때(이유와 함께 보고)

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: Pass (2026-11-07, Codex 자체 설계 검토; 아래 조건 해소)
- 발견 결함과 수정:

- 설계 검토 보완: PR #49의 미해결 UI 결함으로 main 병합은 하지 않았다. 사용자 지시 대안대로 선행 브랜치 86fc673을 API 브랜치 기반에 포함한다. 기존 작업 이력은 merge로 보존하고 PR #50의 base를 선행 브랜치로 바꿔 API 변경만 제시한다. 화면 파일은 해당 base와 동일하며 수정하지 않는다.
- 원자성: mutation 응답 원장과 데이터 변경을 D1 batch 한 트랜잭션으로 저장하고, 동일 사용자 UUID 경쟁은 유일 제약으로 첫 결과를 재생한다.
- 계약 보완: bootstrap POST는 UUID로 seed와 최초 응답을 원자적으로 저장한다. GET은 생성하지 않는다. load 응답은 demo와 동일하게 유지하며 Day N·습관 목록은 별도 metadata GET으로 제공한다.

- 검증 증거: `docs/personal-os/CODEX_RESULT_2026-11-07_API.md`. 운영 migration·배포·화면 연결·병합은 하지 않음.

- 재검토(사용자 보완 요청): 과제 UPDATE/DELETE 경쟁 시 복원·유실 방지, 초기화 POST에도 UUID 멱등 적용, 요청 단위 KST 시각 고정. 성공 응답과 shared model은 유지하고 추가 회귀 테스트로 검증한다.

- 보완 검증 완료: 신규 회귀 7개 포함 `test:personal-os` 35/35, Life 6/6, Lam 5/5, Search 7/7, 문서 검증·빌드·변경 코드 ESLint 통과. additive migration과 화면 파일은 변경하지 않았다.

- 선행 PR 재검토·기반 정합성: `docs/personal-os/PR49_REVIEW.md` 참조. main·선행 PR·API PR 병합 및 운영 변경 없음.
