# Personal OS v2 운영 구조 통합 기록

작성 기준: 2026-11-09. 이 문서는 PR #57의 v2 UI/기능 요구사항과 운영 Worker 소스 라인의 구조를 대조한 기록이다. 운영 DB와 운영 서비스를 읽기 전용으로 확인했으며, 운영 데이터나 마이그레이션은 변경하지 않았다.

## 기준 소스

- 운영 Worker 배포 소스: `31379b8fcfbd8a62ad0f83ec9324a23ec56618cd` (`codex/mobile-deploy`). GitHub 배포 Run [42446949473](https://github.com/yjhong33/yongju-os-control-center/actions/runs/42446949473) 성공 기록의 `Record deployed source` 요약에 이 SHA가 명시되고, Worker URL과 배포 성공 시각 2026-11-08 04:32 UTC가 확인된다.
- 해당 Worker는 `https://yongju-os-private-trial.yongju5138.workers.dev/`이며, 같은 실행에서 비로그인 HTML 요청은 `/auth/`로 리디렉션되고 `/api/projects`는 401을 반환해 비공개 경계가 확인됐다.
- PR #57은 `feature/personal-os-v2`의 `98eb5d583cef09b98dd45cef8a3826e754d5d8c4`다. `main`은 운영 Worker의 배포 기준이 아니다.

## 구조 비교와 선택

| 영역 | 운영 소스 | PR #57 | 통합 결정 |
|---|---|---|---|
| 인증·사용자 식별 | 공용 Cloudflare Worker 게이트웨이와 Google OIDC 세션. 모든 API가 `getChatGPTUser()`에서 세션 사용자를 얻음 | 기존 인증과 별개인 Next 라우트와 사용자별 저장 경로를 추가 | 운영 게이트웨이·OIDC를 단일 기준으로 유지. 새 인증 체계는 포팅하지 않음 |
| Personal OS API | `/api/life/personal-os/bootstrap`, `/api/life/projects/:id/{experiment,day,tasks,habits,recurrences,occurrences,reflections,insights}`, `/api/life/habits/...`, `/api/life/decisions/...`; `lib/personal-os/http.mjs` 및 `store.mjs` | `/api/personal-os` 별도 계약 | 운영 HTTP adapter와 route들을 재사용. 중복 API는 포팅하지 않음 |
| Personal OS 저장 모델 | Migration 0026까지 적용. `personal_os_*`의 사용자 범위 행은 `data_json`/프로젝트 키 방식이며 기존 `personal_os_decisions` 포함 | Migration 0005는 이름이 같은 테이블을 다른 컬럼 구조로 생성하고, 0007은 기존 OAuth 상태 테이블과 충돌 | 0005/0007 및 그 스냅샷은 폐기 대상으로 판단. 운영의 0000–0026 순서를 보존하고 호환 신규 migration만 추가 |
| 반복 과제 | 운영 JSON 저장소의 recurrence 규칙과 날짜별 `personal_os_occurrences`; 일자별 materialization은 멱등이고 삭제 tombstone을 보존 | 별도 task instance 및 정규화된 스키마 | 운영 occurrence API를 유지하고 PR #55의 반복 규칙 편집 UX만 포팅 |
| 습관 | `personal_os_habits.data_json`, 로그의 `(user_id, habit_id, log_date)` PK, 기존 습관 API | 같은 테이블 이름을 별도 실험 ID·컬럼 정의로 재생성 | 운영 행 및 로그 형식을 유지하고 PR #55의 동일 ID 습관 편집 UI를 포팅 |
| 회고·결정 | 일일 회고·결정 기록의 기존 project scoped API와 `data_json` | 다른 컬럼 및 별도 endpoint | 기존 endpoint/원문 저장 모델을 사용. OAuth·API 중복을 만들지 않음 |
| Gmail | 단일 `/api/gmail/*` API, `gmail_connection`의 사용자별 암호화 토큰, `gmail.readonly`, OAuth 상태가 `(user_id,id,...)` 구조. `GMAIL_TOKEN_KEY`는 토큰 봉인·해제에 실제 사용됨 | 별도 `gmail_oauth_states.state_hash`와 신규 Gmail OAuth route를 추가 | 운영 OAuth·토큰 저장 경로만 유지. PR #56의 Attention 기능은 기존 `createGmailApi`에 연결 |
| Needs Attention | 기존 Daily/Lam Gmail import | PR #57은 OAuth 연결/조회 구현을 포함하지만 운영 Gmail 스키마와 중복 | #56의 paginated metadata sync와 분류/사용자 상태를 운영 Gmail 연결에 추가. Gmail Read 상태는 변경하지 않음 |
| UI/내비게이션 | `/projects?view=experiment`가 프로젝트 화면 내부 5탭 Personal OS 모듈을 렌더링 | `/life/experiment`에 별도 독립 화면 및 라우트를 추가 | 기존 프로젝트 shell과 nav를 보존. v2 상호작용은 동일 shell의 `app/components/v2/personal-os`에 포팅 |
| 프로젝트·목표 | 기존 Goals/Projects, 실행 데이터와 프로젝트 상세 기능 | 별도 실험·목표 링크 모델 | 기존 프로젝트 및 목표를 재사용. 별도 experiment 테이블은 추가하지 않음 |

## 포팅/보존/폐기 결정

1. 보존: Migration 0000–0026, 기존 OIDC·API user scope, `data_json` 기반 Personal OS, 반복 규칙 materialization, Gmail OAuth와 암호화된 사용자 토큰.
2. 포팅: PR #55의 반복 규칙 UI, 날짜별 반복 과제 명시, 같은 ID를 유지하는 습관 편집, 결정 기록 딥링크; PR #56의 Needs Attention 수집·분류·acknowledge/snooze/hide/pin 동작.
3. 폐기: PR #57의 별도 `/api/personal-os`, 앱 내부 Gmail OAuth callback/connect, 다른 사용자 저장소 및 충돌하는 Migration 0005·0007 구조. 이식 시 기존 이름이 같은 테이블을 겹쳐 만드는 것을 피한다.
4. PR #57의 Weekly Reflection는 운영 라인에 저장 API/테이블이 없었다. 이 브랜치는 기존 `personal_os_*` 소유·프로젝트 범위에 맞춘 additive Migration 0029, `GET/PUT /api/life/projects/:id/insights?view=weekly-reflection` API, Insights 탭의 저장 카드로 포팅한다. 주간 원문과 입력 필드는 기존 결정·일일 회고와 분리된다.

## 격리 검증 및 배포 경계

- PR #56 테스트에는 Gmail metadata 수집, 카테고리 분류, 중복 방지, 사용자 scope, acknowledge 상태의 저장/재조회, additive migration 및 운영 export 복원 검증이 있다. 이 브랜치에서는 `tests/gmail-attention.test.mjs` 및 migration metadata 검증을 재실행한다.
- Migration 0027–0029는 0026 이후 추가되는 Gmail Attention 및 주간 회고 구조다. 운영 migration은 적용하지 않았다. 운영 배포 워크플로는 remote migration history가 로컬과 동일하지 않으면 배포를 중단하므로, 이 migration은 별도의 승인 및 migration runbook 없이 자동 배포될 수 없다.
- Cloudflare Preview는 생성하지 않았다. 현재 운영 deploy workflow는 `codex/mobile-deploy`만 배포하며 운영 D1을 바인딩한다. Preview 전용 Worker/D1, 인증 Secret 및 OAuth redirect 설정은 구성돼 있지 않다. 공개 Worker로 우회하거나 운영 D1을 Preview에 연결하지 않았다. 안전한 Preview에는 Cloudflare `Workers Scripts: Edit`, `D1: Edit` 범위의 전용 배포 자격 증명, 격리 DB, 제한된 Preview 로그인 설정이 필요하다.
- 실제 Gmail 계정 승인·메일 열람은 수행하지 않았다. 기존 사용자 연결 상태는 비밀값을 읽지 않고 운영 API의 비인증 응답만 확인했다.

## 미완료 기능

- Weekly Reflection 저장은 migration/API/UI와 격리 D1 CRUD 테스트가 구현됐다. 운영 D1에는 적용되지 않았다.
- Preview URL 및 인증된 Preview E2E는 권한/환경 미구성으로 검증하지 못했다.
- PR #56의 실제 Gmail 인증과 실제 McKinsey 이메일 확인은 사용자 Google consent 및 별도 테스트 계정 없이는 검증할 수 없다.
- 운영 D1 migration, PR merge, Production deployment는 수행하지 않았다.
