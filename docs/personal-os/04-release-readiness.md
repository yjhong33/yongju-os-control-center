# Personal OS v2 영속화 및 릴리스 준비

상태: 실제 API/D1 연동 코드는 구현·테스트했지만, migration은 테스트용 메모리 SQLite에만 적용했다. PR #57은 열려 있으며 merge·production deploy는 수행하지 않았다.

## 저장 동작

- `/life/experiment`는 기존 `requireChatGPTUser` 화면 인증과 `getChatGPTUser()` API 인증을 사용한다.
- `/api/personal-os` GET은 인증 사용자의 snapshot을 반환하고 기준 실험·습관 5개·빈 결정 레코드를 idempotent하게 초기화한다. 가짜 과제/기록은 넣지 않는다.
- POST는 습관 상태, 과제 생성/수정/삭제, 날짜별 회고, 결정 필드, 기존 Life 프로젝트 연결을 처리한다. 각 조회·수정·삭제는 session `user_id`와 experiment 범위로 제한한다.
- D1 mutation key `(user_id, client_mutation_id)`와 domain write를 한 batch로 실행한다. 응답 유실 후 동일 요청이 와도 저장한 결과를 반환한다.
- 회고 원문은 JSON 답변과 자유 일기 문자열로 원형 저장한다. 분석·LLM 기능은 호출하지 않는다.
- 프로젝트 목록/목표는 기존 `life_projects` / `life_goals`를 재사용한다. 선택한 프로젝트는 실험에 연결되며 생성 과제에 같은 project id가 지정된다.
- localStorage는 아직 저장하지 않은 회고 초안만 보관한다. 완료 회고와 다른 데이터는 D1을 기준으로 새로고침 후 복원한다.

## additive migration

`drizzle/0005_chubby_norrin_radd.sql`은 새 Personal OS 테이블만 생성한다. 기존 Life/D1 테이블과 데이터는 변경하지 않는다. 습관 기록 유일성은 `(user_id, habit_id, day)`, 회고 유일성은 `(user_id, experiment_id, day)`, mutation 유일성은 `(user_id, client_mutation_id)`다. `unknown` 상태는 habit log 행 삭제로 표현한다.

테스트는 migration을 인메모리 SQLite에 적용하고 소유자 분리, upsert, 멱등 재생, 원문 보존, KST 완료일, 프로젝트 소유권을 검증한다. 이 migration은 로컬 영속 D1이나 운영 D1에는 적용하지 않았다. 운영 적용 전에는 별도 D1 백업·복구 점검, migration 순서 확인, owner-only 테스트 계정 검증이 필요하다. 새 데이터 테이블을 삭제하는 down migration은 제공하지 않는다.

## PR 및 배포 경계

- 브랜치: `feature/personal-os-v2`; 기존 PR #57만 갱신한다.
- 테스트·빌드 이후 변경을 commit/push하고 PR 설명에 실제 D1 API 및 검증 증거를 기록한다.
- 현재 사용자 지시에 따라 PR merge와 production deployment는 하지 않는다.
- 운영 전 필수: 변경 사항 review, PR CI, migration을 별도 테스트 D1에 적용, D1 backup/restore 검증, 운영 적용 승인, 새 migration이 적용된 정확한 commit을 기존 비공개 Cloudflare Sites 배포 경로로 배포, 인증·CRUD·새로고침 smoke test.
- 롤백은 이전 Worker 버전으로 되돌리되 D1 migration은 additive이므로 데이터 테이블/행을 자동 삭제하지 않는다. migration을 되돌려야 할 상황은 쓰기 중단 후 별도 데이터 보존 계획으로 처리한다.

## 미완료 기능·위험

반복 규칙은 저장되지만 반복 과제 날짜별 실행 인스턴스를 만들지 않는다. 사용자 습관 추가/수정도 아직 지원하지 않는다. `Needs Attention` 원천/API와 milestone 모델이 기존 브랜치에 없어 연결하지 않았다. 주간 리뷰는 저장된 회고·과제·습관을 요약하는 읽기 전용 현황이며 별도 주간 일지 저장은 없다. 이 항목들은 미구현으로 PR과 완료 보고에 명시한다.
