# Personal OS v2 영속화 및 릴리스 준비

상태: Personal OS API/D1 연동과 반복 task instance, 사용자 습관 관리, 주간 회고를 구현하고 검증했다. Migration 0006은 Wrangler의 별도 임시 로컬 D1에 적용했고, export/import 복구 및 기존 행 보존을 확인했다. PR #57은 열려 있으며 merge·production deploy는 수행하지 않았다.

## 저장 동작

- `/life/experiment`는 기존 `requireChatGPTUser` 화면 인증과 `getChatGPTUser()` API 인증을 사용한다.
- `/api/personal-os` GET은 인증 사용자의 snapshot을 반환하고 기준 실험·습관 5개·빈 결정 레코드를 idempotent하게 초기화한다. 가짜 과제/기록은 넣지 않는다.
- POST는 습관 상태, 과제 생성/수정/삭제, 날짜별 회고, 결정 필드, 기존 Life 프로젝트 연결을 처리한다. 각 조회·수정·삭제는 session `user_id`와 experiment 범위로 제한한다.
- D1 mutation key `(user_id, client_mutation_id)`와 domain write를 한 batch로 실행한다. 응답 유실 후 동일 요청이 와도 저장한 결과를 반환한다.
- 반복 task는 규칙을 `personal_os_tasks`에 보존하고 조회한 날짜의 실행 인스턴스를 `personal_os_task_instances`에 `(user_id, task_id, day)` 유일 키로 생성한다. Asia/Seoul 오늘 날짜를 기본 선택일로 사용하며 날짜별 상태는 서로 독립이다. 규칙 변경은 기존 인스턴스 이력을 삭제하지 않는다.
- 사용자 습관은 이름·설명·시간대·반복 주기·프로젝트 연결을 생성/수정하고 비활성화할 수 있다. 비활성화는 표시만 중단하며 습관 정의와 과거 로그를 삭제하지 않는다.
- 주간 회고는 주간 목표·성취·실패 원인·다음 행동·자유 원문을 `personal_os_weekly_reflections`에 별도 upsert한다. 서버 요약/LLM은 호출하지 않는다.
- Needs Attention은 실제 D1의 미완료 최우선/기한 초과 task와 보류 프로젝트를 표시한다. 현재 소스에 Gmail OAuth/API 구현은 없으므로 메일을 표시하지 않고 미연결 상태를 안내한다.
- 회고 원문은 JSON 답변과 자유 일기 문자열로 원형 저장한다. 분석·LLM 기능은 호출하지 않는다.
- 프로젝트 목록/목표는 기존 `life_projects` / `life_goals`를 재사용한다. 선택한 프로젝트는 실험에 연결되며 생성 과제에 같은 project id가 지정된다.
- localStorage는 아직 저장하지 않은 회고 초안만 보관한다. 완료 회고와 다른 데이터는 D1을 기준으로 새로고침 후 복원한다.

## additive migration

`0005_chubby_norrin_radd.sql`은 기본 Personal OS 테이블을 추가한다. `0006_tiresome_marvel_zombies.sql`은 습관 정의에 설명·주기·활성·프로젝트 필드를 추가하고 task의 반복 시작일, 날짜별 task instance, 주간 회고 테이블을 더한다. 0006에는 기존 테이블/컬럼/행을 삭제·재생성하는 SQL이 없다. 습관 기록 고유성은 `(user_id, habit_id, day)`, task instance는 `(user_id, task_id, day)`, 일일 회고는 `(user_id, experiment_id, day)`, 주간 회고는 `(user_id, experiment_id, week_start)`, mutation은 `(user_id, client_mutation_id)`다. `unknown`은 habit log 행 삭제로 표현한다.

검증은 빈 Wrangler local D1에 0000–0006 순서로 적용하고, 0005 적용 뒤 넣은 기존 `life_projects` sentinel 행이 0006 뒤에도 유지되는 것을 확인했다. Wrangler local D1 export SQL을 새 임시 로컬 D1에 import해 스키마와 sentinel 행을 복구했다. 추가 SQLite integration 테스트는 반복 instance 날짜 분리, upsert 고유성, owner 격리, 습관 비활성화 후 이력 보존, 주간 회고 원문을 검사한다. 운영 D1에는 적용하지 않았다. D1 migration은 append-only이며 이미 적용된 파일을 재실행하지 않는다. 운영 적용 전 실제 운영 백업 파일을 생성·검증하고 복구 계획을 확인해야 한다. 테이블을 삭제하는 자동 down migration은 두지 않는다.

## PR 및 배포 경계

- 브랜치: `feature/personal-os-v2`; 기존 PR #57만 갱신한다.
- 테스트·빌드 이후 변경을 commit/push하고 PR 설명에 실제 D1 API 및 검증 증거를 기록한다.
- 현재 사용자 지시에 따라 PR merge와 production deployment는 하지 않는다.
- 운영 전 필수: 변경 사항 review, PR CI, 운영 DB 권한/백업 시점 확인, 운영 백업을 별도 D1에 복구 검증, 운영 적용 승인, 새 migration이 적용된 정확한 commit을 기존 비공개 Cloudflare Sites 배포 경로로 배포, 인증·CRUD·새로고침 smoke test.
- 롤백은 이전 Worker 버전으로 되돌리되 D1 migration은 additive이므로 데이터 테이블/행을 자동 삭제하지 않는다. migration을 되돌려야 할 상황은 쓰기 중단 후 별도 데이터 보존 계획으로 처리한다.

## 미완료 기능·위험

Gmail `Needs Attention`은 미완료다. PR 브랜치와 현재 코드베이스 어디에도 Gmail OAuth 연결/API/scope가 없으며, Gmail 메일은 확인하거나 동기화하지 않았다. 메일 수집·acknowledge/hide/favorite 상태는 별도의 OAuth/API 승인과 계약이 필요하다. Milestone 엔티티도 구현하지 않았다. TypeScript 전체 검사, lint, build, local D1 route smoke, unit/integration/browser QA가 통과해도 Preview 배포는 이 저장소의 PR 체크/워크플로에서 생성되지 않아 Preview URL은 검증하지 못했다.
