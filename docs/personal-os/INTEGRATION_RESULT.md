# Curlio Personal OS — 구현 및 통합 검증 결과

## Outcome

- 상태: Completed — 코드·로컬 D1·브라우저 통합 검증. 운영 배포는 하지 않음.
- 브랜치: `codex/personal-os-integration`. 최신 main e6a7ef0에서 시작해 기존 API 9a731a0 및 Claude HTTP UI f5c023b의 커밋을 별도 worktree로 안전하게 통합. 기존 브랜치/worktree는 덮어쓰지 않았다.
- 목표: UI → 실제 same-origin Worker route → D1 → 브라우저 새로고침 → 서버 재시작 후 복원까지 검증.
- 확인한 스택: Next 16.3.4 호환/Vinext 1.0.0-beta.5, React 19.2.6, Workers/Vite, D1 DB, Drizzle 0.45.2. 운영 URL의 실제 배포 버전은 이번 로컬 검증과 별개다.

## 구현 완료 기능과 재사용

- 기존 Life goal/project, 인증 guard, model.mjs, 사용자별 D1/mutation 원장과 Claude 화면/HTTP adapter를 재사용했다.
- 사용자 지정 8개 초기 과제와 5개 습관을 인증 후 1회만 저장한다. Critical 사업계획서는 기한 2026-11-06, open을 유지하며 자동 완료하지 않는다. seed version이 삭제/편집 후 재생성을 막는다.
- Tasks CRUD·완료·보류·기한·우선순위·프로젝트 연결을 유지하고 daily/weekly 반복 템플릿과 날짜별 task/occurrence를 분리했다. interval/요일/active/startDate 편집, 일별 결과 독립, 중복 생성·삭제 후 재생성 방지. 프로젝트 기간 밖에는 반복 과제를 생성하지 않는다.
- 습관 추가/편집·과거 기록·고유 로그·4상태와 product vocabulary alias를 지원한다. 습관 이름/시간대를 바꿔도 과거 로그는 유지된다.
- 날짜별 회고 6개 답변·자유 일기 및 별도 Decision Journal을 source 그대로 저장한다. 사용자 입력 없는 답변/분석은 만들지 않는다.
- 사용자별 초안 키, 동일 입력 재시도 UUID 재사용, 저장 실패 복원·상태별 retry/reload/sign-in, out-of-order 조회 방지, modal focus/Back를 보완했다. DEMO/운영 오류 스위치/?today override는 제거했다.
- Insights: 7/30일 성공률·기록률·연속 달성·날짜 체크·기한 과제 완료율·실패 원인·회고 현황. 데이터 부족은 ready=false/rate=null, 분석 생성 없음.
- Life/Projects 진입 카드와 홈 Day N Today 링크를 실제 브라우저에서 확인했다.

## 추가·수정 파일

| 영역 | 파일과 목적 |
|---|---|
| API/store | lib/personal-os/store.mjs, http.mjs, extensions.mjs, initial-data.mjs; user-scoped CRUD·UUID·seed·반복·습관 편집 |
| 모델 | lib/personal-os/model.mjs; 기존 날짜/지표 재사용 + recurrence matching/상태 alias/현황 집계 |
| 화면 | app/life/experiment/*, app/page.tsx, lib/personal-os/http-adapter.mjs; Claude 실제 HTTP 연결을 통합하고 관리·지속 저장 UX 보완 |
| 스키마 | db/schema.ts, drizzle/0006_next_master_chief.sql, meta snapshot/journal |
| 신규 route | habits/[habitId], projects/[id]/{habit-records,recurrences,occurrences}, recurrences/[id] |
| 테스트 | personal-os-integration.test.mjs, personal-os-http-adapter.test.mjs, personal-os-live.browser.mjs, personal-os-restart.browser.mjs 및 기존 테스트 유지/업데이트 |
| 타입/린트 | 기존 Life/Lam unknown JSON 오류 guard, validateLifeInput의 discriminated result 주석, HTTP now 기본값, React 선언 순서 보정 |
| 문서 | 새 TASK, docs/contracts/personal-os.md, 이 결과, PROJECT_STATE |

## D1와 마이그레이션

- 기존 migration 0000–0005와 source 데이터를 보존한다.
- 0006: personal_os_recurrences, occurrences, seed_versions, reflection_analysis 4개 추가; 기존 Personal OS 테이블에 nullable audit/id 열 추가. 기존 행 backfill/삭제/재작성 없음.
- 새 데이터에는 UUID/실제 created_at/updated_at을 기록하고 upsert는 최초 ID/created_at을 보존한다. 기존 기록의 없는 시각은 NULL을 유지한다.
- UNIQUE/PK: habit user+habit+date, reflection user+project+date, occurrence user+rule+date, mutation user+UUID, seed user+version.
- 분석 테이블은 source와 분리된 빈 확장 지점이며 API writer/LLM 호출 없음. 로컬 DB에서 분석 행 0개를 확인했다.
- 로컬 D1에 0000–0006을 --local로 적용했고, 실제 로컬 데이터/schema backup을 ignored outputs/curlio에 생성했다. 운영 DB 접근/변경/백업은 하지 않았다.

## API 엔드포인트

기존 bootstrap, day, metadata, tasks CRUD, habits 생성/로그, reflections, decisions, insights를 유지한다. 추가 경로:

- GET/POST `/api/life/projects/:id/recurrences`
- PATCH `/api/life/recurrences/:ruleId`
- POST `/api/life/projects/:id/occurrences`
- PATCH `/api/life/habits/:habitId`
- GET `/api/life/projects/:id/habit-records?from=&to=` (completed/failed/not_applicable; absent=unconfirmed)

모든 쓰기는 UUID, 모든 조회/변경은 세션 사용자 범위이며 타 소유 자원은 404다. 실제 요청/응답·오류·지표 기준은 최종 계약에 기록했다.

## 자동 검증

| 검증 | 결과 |
|---|---|
| `pnpm test:personal-os` | 55/55 |
| `pnpm test:all` | 159/159 — 기존 Projects/Life/Lam/Search/Notion/AI 테스트 포함 |
| `pnpm typecheck` | Pass, 기존 타입 오류도 수정 |
| `pnpm lint` | Pass |
| `pnpm validate:project` | Pass |
| `pnpm build` | Pass, UI+API Worker 빌드 |
| 로컬 D1 migration | 0000–0006 적용, source 보존·legacy NULL·old Life 호환성 테스트 통과 |
| 실제 API 브라우저 | 20개 시나리오 통과 |
| 서버 재시작 | 프로세스 종료 → 새 서버/새 브라우저에서 완료 task와 회고 원문 동일 확인 |

브라우저 시나리오는 실제 local sign-in과 실제 route/D1을 사용했다. 400/401/404/500/offline은 해당 실패 UX 검증에만 브라우저 요청 interception을 사용했고, persistence 검증은 Mock 응답을 쓰지 않았다. DB batch 장애와 rollback은 실제 임시 SQLite에서 fault injection으로 별도 검증했다. 성공 후 응답만 끊긴 POST를 재현해 같은 UUID로 재시도해도 task 1개임을 확인했다.

브라우저 검증: 미로그인 401, 초기 seed/Critical open, 습관 4상태/undo/새로고침, task 생성/완료 유지, modal focus/Back, 과거 날짜 독립, 초안 복구, 회고 raw 저장, 결정 일지 저장, 습관 추가/편집, 반복 규칙→날짜 task 생성, 상태별 오류/재시도, lost acknowledgement 중복 방지, Insights, 360/390/430/1280 overflow 없음, reduced motion, Life 진입, 홈 링크, 브라우저 runtime 오류 0.

### 재실행 방법

1. `pnpm install --frozen-lockfile`, `pnpm exec playwright install chromium` (이미 설치한 Chromium은 CHROMIUM_PATH 사용 가능).
2. 저장소 로컬 D1 설정에서 DB 바인딩과 이 프로젝트의 drizzle 디렉토리를 지정해 `wrangler d1 migrations apply DB --local --persist-to <checkout>/.wrangler/state` 실행한다. remote 옵션을 사용하지 않는다.
3. `pnpm dev --port 5191`.
4. `pnpm test:personal-os:e2e` (다른 포트는 PERSONAL_OS_URL 설정). 결과·스크린샷은 ignored outputs/curlio에 저장한다. 이 쓰기 테스트는 localhost에서만 실행된다.
5. 같은 .wrangler/state를 유지한 채 서버 프로세스를 종료·재시작하고 `pnpm test:personal-os:restart`로 새 브라우저 복원을 확인한다.

## 남은 제한과 운영 배포 전 작업

- 운영 배포/운영 데이터 검증은 하지 않았다. 운영 URL은 도구에서 접근하지 못했고, 기존 문서에도 GitHub main/배포 source 불일치가 기록되어 있어 정합성·권한 검증이 필요하다.
- 반복 규칙은 daily/weekly이며 날짜 방문 또는 명시적 occurrence POST에서 지연 생성한다. monthly/yearly·background cron·알림·Notion 쓰기는 범위 밖이다.
- 분석 테이블만 준비했으며 AI 분석/요약 생성은 의도적으로 구현하지 않았다.
- 과제 동시 수정은 409로 거절해 reload가 필요하다. 회고/결정의 서로 다른 요청 전체 source 저장은 마지막 성공 저장이 우선한다. mutation 원장 자동 만료/삭제는 없다.
- 운영 전: GitHub PR 검토, 정확한 배포 source/config 확인, 승인된 원격 데이터·schema export/backup, migration 0005/0006 검토·스테이징 복구 리허설, 별도 승인 후 적용/배포, 실제 사용자 세션 smoke test.
- rollback은 코드 revert와 additive schema 유지로 source를 보존한다. 파괴적 down migration/기존 기록 삭제/force push/PR 병합 없음.

## 완료조건 판정

- [x] Projects/Life와 홈에서 진입, 인증 사용자 초기 데이터 로컬 D1 저장
- [x] Tasks CRUD·반복 분리·날짜별 습관·회고/결정 저장과 재시작 복원
- [x] 지표·사용자 격리·실패 복구·기존 기능 회귀 검증
- [x] 타입·린트·자동 테스트·문서 검사·빌드 통과

## 가정

- 사용자 최신 지시의 full-stack 범위가 이전 API-only TASK의 화면/반복 제외를 대체한다. 운영 환경 검증은 로컬 완료 판정에 포함하지 않는다.

## 외부 영향과 승인

- 외부 영향: 검토용 Git branch push 및 PR 생성. 운영 데이터 변경·배포·삭제·병합 없음.
- 비밀값은 저장하거나 출력하지 않았다.
- 필요한 승인: 운영 DB backup/migration과 운영 배포는 별도 승인 후 진행한다.

## 후속 작업

- PR 코드·스키마 검토 후 위 운영 전 절차를 별도 작업으로 진행한다.

## Curlio v2 live API integration and final QA (2026-11-08)

The production runtime is the Cloudflare Worker `codex/mobile-deploy` source branch, not the older Sites demo documented in the earlier sections. The adapter boundary remains the `demo-adapter.mjs` load and mutation return shapes. The deployed UI route is `/projects?view=experiment`; `/life/experiment` is a bookmark redirect into that route. API requests are authenticated by the existing Google OIDC session and all data access is scoped to that session subject. See `docs/results/PERSONAL-OS-FINAL-QA.md` for status, exact evidence and release gate.

The local Cloudflare Worker + isolated persistent SQLite/D1 browser run passed 20 checks; `pnpm test:all` passed 597 tests. The additive `0026_personal_os.sql` restore drill preserved all original columns and rows in 62 legacy tables and passed SQLite integrity/FK checks. The production URL's anonymous HTML redirect and API 401 were checked. Production migration, authenticated production writes and deployment remain intentionally unperformed pending explicit approval.
