# Task 22 — AI Workroom Request Inbox

## 상태

- 상태: Completed
- 담당: Codex
- 목표 완료일: 2026-09-29
- 선행 TASK: Task 21 Life Data Core 완료

## 1. 목표

사용자가 AI에게 맡길 일을 목표·프로젝트·원하는 전문 역할·완료 결과와 함께 비공개 요청 원장에 저장하고, 실제 모델 실행과 구분되는 상태를 확인할 수 있다.

## 2. 배경과 현재 상태

- Task 21에서 owner-scoped Life Data Core와 목표·프로젝트·발자취 입력을 배포했다.
- Site runtime에는 모델 제공자 키와 실행기/Agent run 원장이 없다.
- Command Center는 현재 실행되지 않는 입력·버튼이며 “AI 작업실” 메뉴도 연결되지 않았다.

## 3. 입력 자료와 기준 문서

- Task 20 AI Workroom flow, agent roles, least-privilege contract
- Task 21 `life_goals`, `life_projects`, auth/API patterns
- `DEVELOPMENT_POLICY.md`, `QUALITY_GATES.md`, `RUNBOOK.md`

## 4. 사용자 흐름

1. 사용자가 AI 작업실에서 요청 내용과 원하는 결과를 작성한다.
2. 희망 전문 역할과 관련 목표/프로젝트를 선택한다.
3. 요청을 저장한다.
4. 받은 요청 목록에서 입력과 현재 상태를 확인한다.

## 5. 기능 요구사항

- MUST: 요청 생성·목록을 제공하고 목록은 인증된 user ID로 격리한다.
- MUST: 목표/프로젝트 연결이 선택되면 동일 사용자 소유를 서버에서 검증한다.
- MUST: 허용된 역할 allowlist만 저장한다.
- MUST: 접수 후 상태를 `AI 연결 대기`로 유지한다. 모델 호출·Agent 배정·run 완료·산출물을 가장하지 않는다.
- MUST: 본문은 외부 모델/메일/Notion/파일로 전송되지 않는다.
- MUST: 새 migration은 append-only이며 기존 일지·Notion·Life Data 테이블을 보존한다.
- SHOULD: 홈과 메뉴에서 AI 작업실에 진입할 수 있고 요청의 날짜/상태/연결 목표를 확인한다.

## 6. 데이터 모델과 상태 변화

- 신규 테이블 `ai_requests`: id, user_id, request_text, desired_output, requested_role, goal_id, project_id, status, created_at, updated_at.
- 첫 상태 `waiting_for_runtime` 하나만 허용한다. 상태 전이와 run은 후속 TASK에서 추가한다.
- 요청 본문은 길이 제한 12,000자; 제목/완료 결과는 최대 2,000자.

## 7. API·도구·외부 연결

- `POST /api/ai-requests`는 로그인 user ID 기준으로 생성한다.
- `/workroom`은 서버에서 사용자 요청 목록을 조회한다.
- 외부 connector, 모델 gateway, scheduler 사용 없음.

## 8. 인증·권한·기밀·승인 경계

- owner-only 사이트와 `getChatGPTUser()`를 유지한다.
- 데이터는 Site 내부 D1에만 저장한다. 요청 입력이 어떤 외부 연결로도 자동 전송되지 않음을 화면에서 알린다.
- 발송·비용·공유·삭제가 없어 추가 승인 불필요.

## 9. 오류·빈 상태·중복 실행·재시도

- 서버 입력 검증, 401/422/503 안전 오류를 반환한다.
- API 실패 시 폼 입력을 보존한다.
- 빈 목록에 새 요청 작성 진입점을 제공한다.
- retry는 사용자가 수행하며 중복 요청 방지 키/자동 재시도는 없다.

## 10. 구현 순서

1. Migration 0003 및 store/validation 작성
2. 인증 생성 API와 owner isolation tests
3. Workroom 화면/홈 링크 연결, 기존 비활성 실행 입력 제거
4. project validation, 관련 전체 회귀, build 및 migration/rollback drill
5. PR 검토 후 owner-only 배포, 결과·증거 갱신

## 11. 테스트 시나리오

- 정상 요청 생성·최신순 조회
- 빈 목록
- 역할 allowlist, 본문 길이, 빈 필수값 검증
- 다른 user ID가 요청과 연관 목표/프로젝트를 읽거나 연결하지 못함
- 저장 오류가 성공으로 표기되지 않음
- rollback drill 후 Task21 및 기존 Notion/Lam 테이블과 레코드 유지
- 실제 모델 호출이 없는 상태 표시 유지

## 12. 완료조건

- [x] 요청함 저장·조회가 사용자별 D1에서 작동한다.
- [x] 홈과 사이드바에서 요청 입력으로 이동한다.
- [x] 외부 전송 없이 내부 접수 상태를 정직하게 표시한다.
- [x] Migration rollback drill에서 기존 데이터가 유지된다.
- [x] project validation, 지정 테스트, 전체 회귀, build 통과.
- [x] 배포·접근 범위·상태 증거를 기록한다.

## 16. 검증 및 결과

- `pnpm validate:project`: Pass
- `pnpm test:ai`: 4/4 Pass
- `pnpm test:life`: 5/5 Pass
- `pnpm test:lam`: 5/5 Pass
- `pnpm test:mission-control`: 22/22 Pass
- `pnpm test:notion`: 14/14 Pass
- `pnpm test:persistence`: 12/12 Pass
- `pnpm test:recovery`: 8/8 Pass
- `pnpm test:recovery-check`: 9/9 Pass
- `pnpm build`: Pass
- rollback drill: `ai_requests`만 제거되고 Life Data·Lam·Notion 테이블 및 레코드 유지
- 인터페이스 자체 검토 3회: 정보 위계, 입력/오류·빈 상태, 모바일·데스크톱 반응형 및 외부 실행 경계 확인
- 브라우저 인증 중계가 없는 로컬 preview에서는 실제 owner 화면 진입이 제한되어, 코드 경로·build·owner-only production 상태로 보완 확인

### 배포 상태

- Sites v27 배포: `appgdep_6abb1d16f8448191a5e20f3a96b8eb59`, 상태 `succeeded`
- source: `51c1909583e3838f023076159ba49f6fa6f884e8`
- archive SHA-256: `cb4a6ad86a25bc287391bddd18caf1d7846496509ee4d00e34b4184b14b4cf49`
- owner-only 유지: owner 1명, 외부 방문자 0명
- 사용자 데이터 생성·변경 없음
- AI 모델 호출, Agent run, 외부 서비스 전송은 구현하지 않음
- 다음 단계는 실제 실행 엔진이 아니라 별도 정책·비용·승인 검토 후 `Run` 원장과 결과/Review 원장을 추가하는 것

## 13. 범위 밖 항목

- 모델 API 호출, 전문 Agent 실행, 총괄 리뷰와 수정 루프
- 파일 첨부, 이메일 읽기/쓰기, Notion write
- agent config/skills 설정과 feedback learning
- request cancel/edit/delete 및 자동화

## 14. 결과 보고 형식

`CODEX_RESULT_TEMPLATE.md`를 사용한다.

## 15. 중단·에스컬레이션 조건

- 사이트 owner-only가 바뀌었거나 인증 user scope 확인이 안 되면 중단한다.
- 기존 테이블이나 기록을 수정·삭제해야만 구현 가능한 것으로 확인되면 중단한다.
- 모델 키/실제 AI 실행 권한이 없음을 사용자 입력으로 보완하거나 외부에 전송하면 안 된다.

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: Pass — Task 20의 AI Workroom Shell 단계로 제한, 실제 실행은 별도 단계
- 확인: 요청·완료조건·희망 역할·연결 항목이 내부 원장으로 저장되고, `waiting_for_runtime`만 표시한다. 원본 기록·owner-only·외부 미전송 규칙을 확인했다.
