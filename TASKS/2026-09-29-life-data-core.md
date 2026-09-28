# Task 21 — YONGJU OS Life Data Core

## 상태

- 상태: Completed
- 담당: Codex
- 목표 완료일: 2026-09-29
- 관련 설계: `TASKS/2026-09-29-yongju-os-life-operating-system.md`

## 1. 목표

owner-only 사이트에서 삶의 영역·목표·프로젝트·일반 발자취를 실제 D1에 저장하고 새로고침 후에도 이어지는 작업 화면을 제공한다.

## 2. 배경과 현재 상태

- Task 20 감사에서 Notion snapshot 1행, read state 1행, Lam 일지 0행을 확인했다. Lam 본문은 열람하지 않았다.
- Lam 일지의 저장·입력 흐름은 이미 인증된 user ID로 D1을 사용한다.
- 홈의 프로젝트 요약과 일부 실행/상태 메뉴는 고정 UI다.
- Task 20 설계 제안의 첫 구현 범위에서 AI 실행, 메일·파일·캘린더 연결은 제외한다.

## 3. 입력 자료와 기준 문서

- `TASKS/2026-09-29-yongju-os-life-operating-system.md`
- `db/schema.ts`, `app/chatgpt-auth.ts`, `app/api/lam-journal/route.ts`
- `DEVELOPMENT_POLICY.md`, `QUALITY_GATES.md`, `RUNBOOK.md`

## 4. 사용자 흐름

1. 사용자가 Life Workspace에서 영역을 만들고 이름을 정리한다.
2. 영역에 목표를 만들고 프로젝트를 목표와 연결한다.
3. 날짜와 본문을 입력해 발자취를 저장한다.
4. 홈/영역/프로젝트/발자취 화면에서 저장된 항목을 다시 확인한다.

## 5. 기능 요구사항

- MUST: 영역 생성·개명·보관, 목표 생성, 목표 연결 프로젝트 생성, 일반 발자취 생성·목록을 제공한다.
- MUST: 각 레코드는 인증 헤더의 `user_id`로 소유 범위를 제한한다. body의 owner 값은 받지 않는다.
- MUST: 첫 실행에 샘플 목표·프로젝트·성장 점수를 만들지 않는다.
- MUST: Lam 일지는 기존 테이블/필드를 변경하지 않고 일반 발자취 화면에서 출처 표시를 포함해 읽기 전용으로 합친다.
- MUST: Notion snapshot/read-state 및 기존 테이블은 변경하지 않는다.
- SHOULD: 각 저장 후 현재 화면에서 목록을 갱신하고 실패 시 사용자가 입력한 내용을 보존한다.
- SHOULD: 핵심 내비게이션의 홈·목표·프로젝트·발자취 메뉴를 실제 화면으로 연결한다.

## 6. 데이터 모델과 상태 변화

- 신규 additive 테이블: `life_domains`, `life_goals`, `life_projects`, `life_journal_entries`.
- 모든 행에 `user_id`, ID, 생성/수정 시각을 둔다. 프로젝트의 goal/domain 연결은 nullable이며 동일 owner 존재 확인 후 저장한다.
- 상태는 allowlist(enum 상수)로 검증한다. 보관은 `archived_at` 설정으로만 처리한다.
- 신규 일반 발자취는 `user_entry` 출처로 저장한다. Lam은 원본 테이블에서 파생 표시하고 복제·수정하지 않는다.
- D1 migration은 Drizzle 생성 결과를 추가한다. rollback SQL은 drill 전용이며 운영에서 자동 실행하지 않는다.

## 7. API·도구·외부 연결

- 인증된 내부 API에서 CRUD 중 이번 범위의 create/list와 domain rename/archive를 제공한다.
- 모든 쿼리는 `user_id = authenticated user`를 강제한다.
- 외부 서비스, 모델 호출, 발송, Notion write는 없다.

## 8. 인증·권한·기밀·승인 경계

- Sites owner-only 설정을 그대로 유지한다.
- API는 `getChatGPTUser()`를 사용하며 미인증은 401, D1 사용 불가는 503으로 응답한다.
- 외부 쓰기·결제·공유·삭제 동작은 없다. 보관은 되돌릴 수 있다.
- Lam 및 Notion 기록은 원본 테이블에서 읽기만 하며 개인 기록에 자동 복사하지 않는다.

## 9. 오류·빈 상태·중복 실행·재시도

- 입력은 서버에서 길이·형식·관계 소유권을 검증한다.
- 중복 저장 방지를 위한 idempotency 키는 범위 밖이며 사용자가 재시도할 수 있도록 입력값을 보존한다.
- D1 실패 시 성공처럼 보이는 항목을 반환하지 않고 명확한 복구 안내를 보인다.
- 빈 상태에서는 직접 만들 수 있는 진입점을 표시한다.

## 10. 구현 순서

1. 독립 브랜치에서 Ready TASK 실행, additive schema/migration 및 저장 adapter 작성
2. 인증·검증 API와 user isolation 회귀 테스트 작성
3. Life Workspace 화면과 핵심 메뉴 연결
4. validate, TASK 테스트, build, 로컬 migration/rollback drill
5. 문서와 실행 증거 갱신, 검증된 owner-only 배포

## 11. 테스트 시나리오

- 정상: 영역·목표·프로젝트·발자취 저장 및 새 조회
- 빈 상태: 사용자별 빈 데이터 안내
- 입력 오류: 길이, 날짜, 허용하지 않는 상태, 존재하지 않는 goal
- 권한: 다른 user ID 데이터가 보이지 않고 cross-owner 링크가 거부됨
- 오류: D1 insert/list 실패 시 성공 데이터로 오인하지 않음
- 회귀: Lam 및 Notion 기존 migration/읽기 테스트 유지, Lam 목록은 원본에서만 읽음
- 복구: 새 migration 적용 후 rollback SQL drill에서 신규 테이블만 제거되고 기존 3개 테이블은 유지

## 12. 완료조건

- [x] 영역·목표·프로젝트·일반 발자취가 인증 사용자별 D1에 저장된다.
- [x] 저장 뒤 다시 조회해도 데이터가 남도록 구현했고 저장소에서 테이블을 확인했다.
- [x] 목표 연결, Lam 출처 구분, 빈/오류 상태가 화면에 보인다.
- [x] 기존 Notion과 Lam 데이터 구조 및 owner-only 정책을 유지한다.
- [x] 관련 테스트, `pnpm validate:project`, `pnpm build` 통과.
- [x] Task 상태와 `PROJECT_STATE.md`에 검증·배포 증거를 기록한다.

### 인터페이스 자체 검토

1. **기능 위계:** 첫 화면에서 영역/목표, 프로젝트, 발자취를 바로 만들 수 있고 Mission Control의 `나의 삶`·`나의 프로젝트` 링크를 실제 화면으로 연결했다. AI 실행은 비활성 상태와 이유를 명시했다.
2. **반응형·입력:** 모바일은 단일 열, 큰 화면은 두 열로 배치된다. 레이블을 입력에 연결하고 본문 16px·조작 높이 44px 이상·키보드 포커스·섹션 링크를 확인했다.
3. **상태·복구:** 빈 목록, 저장 중, 저장 성공, 서버 오류 상태를 코드 경로로 검토했다. 성공 응답 전에는 입력을 지우지 않으며, 저장 실패 시 입력을 보존한다.

로컬 미리보기에서는 `/life`에 ChatGPT 인증 헤더를 제공하지 않아 로그인 중계가 없어 404로 끝났다. 따라서 실제 인증 화면의 브라우저 시각 QA는 수행할 수 없었고, UI는 코드·반응형 클래스 검토와 production build로 확인했다. 배포 후 계정 내 실제 상호작용 점검은 별도 운영 QA로 남긴다.

## 16. 결과

- GitHub PR #35 병합: `1d9546db145e631108ac00ff3a3786af25a8adfa`
- Sites v26 source: `4e03dc720029e0255016c880e6c6121d9d861c3d`
- archive SHA-256: `a2e57630a5d724de853a32b14ba83a70746aa842d1d6ae95d42a02afa9b78741`
- 배포: `appgdep_6abaa4dd8f4081919a12b033977e1350`, 상태 `succeeded`
- 운영 확인: owner-only 유지(owner 1, 외부 방문자 0); D1에 기존 3개와 신규 4개 테이블 확인
- 검증: project validation 통과, build 통과, 관련 테스트 75/75 통과
- 사용자 데이터는 생성·변경하지 않음. 새 테이블은 빈 상태로 시작한다.

## 13. 범위 밖 항목

- AI Agent 실행·프롬프트 설정·스킬 실행
- 메일, 파일, 캘린더 연결 및 외부 발송/공유
- 목표 편집/삭제, 프로젝트 상태 편집, 사용자 정의 필드
- 성과 점수·레벨·배지의 임의 생성
- 개인 기록 내용을 외부 모델로 전송

## 14. 결과 보고 형식

`CODEX_RESULT_TEMPLATE.md`를 사용한다.

## 15. 중단·에스컬레이션 조건

- 인증 user ID를 검증할 수 없거나 Sites owner-only가 확인되지 않으면 배포를 중단한다.
- migration 적용 경계가 불명확하거나 기존 행을 변경해야 하면 중단한다.
- 배포에서 새 D1 migration이 적용된 뒤 rollback 경계가 불확실하면 자동 재시도하지 않는다.

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: Pass — Task 20의 1단계 Life Data Core 제안과 일치
- 확인: 범위가 추가 테이블과 내부 개인 작업 화면으로 제한되고, 소유자 범위·원본 보존·출처·오류 계약·롤백 drill·완료 기준이 명확하다.
- 잔여 위험: D1 배포 migration은 운영 DB에 추가 테이블을 만들므로 삭제 대신 이전 앱 버전으로 코드 rollback하고, 신규 테이블은 보존한다.
