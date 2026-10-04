# 00 · 기존 기능·데이터·API 감사

- 작성: 2026-10-05, Claude Code (REDESIGN-001 discovery, 설계 전용)
- 감사 대상 코드와 기준선
  - **이 문서의 기준 브랜치:** `origin/main` @ `9e6f16a` — PR #40(`f96ffcb`, 에이전트 협업 문서)과 PR #41(`9e6f16a`, 전면 재설계 프롬프트)이 병합된 상태. 2026-10-05 GitHub 인증 후 `git fetch`와 `gh pr view 40`으로 다시 확인했다(PR #40 병합 2026-10-04T18:40:15Z UTC, `origin/main` 변화 없음).
  - **보존한 변경:** 로컬 `claude/ready-003-frontend` @ `7ea7370` (Task 29: AI 자료함, 연결 화면, 공통 셸, migration 0005) — **push 안 됨.** 이전 `origin/main`(`5e15bed`) 위에 있어 현재 `origin/main`과 `DECISIONS.md`, `PROJECT_STATE.md`가 겹친다. 브랜치는 건드리지 않았고 같은 커밋을 `backup/task-29-7ea7370` 로컬 브랜치로 하나 더 보존했다.
  - 앱 동작은 Task 29 코드 기준으로 감사했다. `origin/main`의 앱 코드는 Task 27 수준이고, PR #40·#41은 문서만 바꿨다.
- 앱 코드, schema, 배포는 바꾸지 않았다. 사용자 D1 데이터는 열람하지 않았다.

---

## 1. 결론 먼저

| # | 발견 | 영향 | 근거 |
|---|---|---|---|
| A1 | **"프로젝트의 다음 단계"를 담을 데이터가 없다.** 프로젝트는 `title/description/status`뿐이고 단계·다음 행동·마감·막힘 필드도 없다. 목표·프로젝트는 생성만 할 수 있고 **수정·상태 변경·보관 API도 없다.** | 제품 목적의 핵심 축이 비어 있다. 홈 "이어 할 일"은 진행 중인 프로젝트의 **제목만** 나열한다. | `db/schema.ts` `life_projects`, `app/api/life/route.ts`(POST만), `app/page.tsx` "이어 할 일" |
| A2 | **일정 데이터가 없다.** Calendar 연동은 상태 표시 문구만 있고, "오늘/내일"은 목표 날짜·메모 날짜·Lam 날짜로만 계산한다. | 아침 브리핑에 실제 일정이 비어 있다. 지금 UI는 이 사실을 정직하게 안내한다(좋음). | `lib/home/daily-briefing.mjs`, `lib/connections/connection-status.mjs` |
| A3 | **이력이 100건에서 잘린다.** Lam 일지, 발자취, 자료함, AI 요청 모두 `LIMIT 100`이고 페이지네이션이 없다. | "기록 이력을 다시 찾기"가 시간이 지나면 깨진다. 101번째 이전 Lam 기록은 화면에서 열 수 없다(검색으로만 찾을 수 있음). | `lam-journal-store.mjs` `listByUser`, `life-data-store.mjs`, `library-store.mjs`, `ai-request-store.mjs` |
| A4 | **Lam 복습 수가 줄어들지 않는다.** `reviewDate <= today`인 기록을 모두 세는데 "복습 완료" 상태가 없다. | 홈과 학습 화면의 "복습 N건"이 계속 늘기만 해 결국 경고로서 의미를 잃는다. | `app/page.tsx` `lamReviewDue`, `app/lam-journal/page.tsx` `reviewCount` |
| A5 | **학습자료와 학습기록이 끊겨 있다.** 자료함의 `learning_sheet`(받은 학습지)와 `lam_journal_entries`(내 답변)를 잇는 키가 없다. | 학습지를 보고 답을 쓰는 흐름이 화면 두 개로 나뉘고, 이력에서 "이 답이 어느 자료에 대한 것인지"를 알 수 없다. | `db/schema.ts` |
| A6 | **AI 실행 방향이 충돌한다.** 코드는 Gemini를 호출하고(`/api/ai-requests/[id]/run`), `origin/main`에 병합된 D-016(PR #40)은 "사이트 내 생성형 모델 API 호출 제외"다. 게다가 **D-016 번호가 겹친다**(push 안 된 Task 29의 D-016 = AI 자료함). | Task 29를 올릴 때 결정 번호를 바꿔야 한다(예: Task 29의 D-016·D-017 → D-018·D-019). 재설계는 main의 D-016을 따른다. Gemini 실행 경로는 비활성화하고, AI 작업실은 새 기능 없이 기존 기록의 읽기 전용 보기로만 남긴다. | `lib/ai/gemini-runtime.mjs`, 두 브랜치의 `DECISIONS.md` |
| A7 | **같은 개념을 부르는 이름이 여러 개다.** 홈에서는 "빠른 메모", `/life`에서는 "발자취", 검색에서는 "발자취"로 부르지만 모두 `life_journal_entries` 하나다. 목표 계층도 "영역→목표→프로젝트" 3단이라 3개 트랙을 관리하기에는 무겁다. | 사용자가 어디에 무엇을 남겨야 할지 헷갈린다. | `app/page.tsx`, `app/life/life-workspace.tsx` |
| A8 | **상세 화면이 없다.** 목표·프로젝트·메모·Lam 기록은 상세 URL이 없다. 검색 결과는 `/life#goals` 같은 앵커로 가서 사용자가 목록을 다시 훑어야 한다. | 검색이나 홈에서 특정 항목으로 바로 갈 수 없다. | `lib/search/search-store.mjs` `href` |
| A9 | **접근성 미달 항목이 있다.** 보조 텍스트 `slate-500 #64748b`가 카드 배경 `#0b1729` 위에서 **3.78:1**이라 AA(4.5:1)에 미달한다. 칩 높이 36px(`min-h-9`)과 메모 편집 버튼 32px(`h-8`)은 터치 목표 44px보다 작다. 날짜 띠의 날짜는 누를 수 없다. | 모바일 사용성과 가독성이 떨어진다. | `app/library/page.tsx` Chip, `notes-panel.tsx`, `home-briefing.tsx` |
| A10 | **삭제 정책이 화면마다 다르다.** 자료함은 "삭제 없음, 보관만"(가역)인데, 메모(`DELETE /api/life/journal/[id]`)와 AI 요청(`DELETE /api/ai-requests/[id]`, Run·Review까지 연쇄 삭제)은 **영구 삭제**다. | 이력 보존 원칙과 맞지 않는다. 실수로 지우면 복구 경로가 없다. **→ 사용자 결정(2026-10-05): 보관을 기본으로, 영구 삭제는 보관함 안의 확인 예외로.** 계약 `contracts/archive.md` | 각 route |
| A11 | **배포·병합 상태가 어긋나 있다.** Task 29(자료함, 연결 화면, 공통 셸)는 로컬에만 있고 production D1에 migration 0005가 적용되지 않았다. Sites 배포는 v33(Task 25)으로 기록되어 있다. | 재설계 문서는 `origin/main`(PR #40·#41 포함) 위의 브랜치에 올린다. 앱 동작 감사는 **Task 29 코드 기준**이다. Task 29를 main에 올리는 일은 별도 PR로, 결정 번호 정리(A6)와 함께 한다. | `PROJECT_STATE.md`, `git rev-list` |
| A12 | **쓰이지 않는 코드가 있다.** `lib/mission-control-status.mjs`(하드코딩된 상태 원장 164줄)는 앱에서 import하지 않고 테스트만 참조한다. Notion fallback에는 2026-09-27 시점 Quest 3건이 하드코딩되어 있다. | 정리 대상이다(재설계 범위 밖, Codex 정리 TASK 후보). | `grep` 결과 |

---

## 2. 라우트 인벤토리 (Task 29 기준)

| 경로 | 목적(현재) | 데이터 | 상태 | 비고 |
|---|---|---|---|---|
| `/` 오늘 | 날짜 띠와 오늘/내일, 새 AI 자료, 이어 할 일, 확인 필요, 빠른 메모 | life, lam, library, ai_requests, 연결 신호 | **구현** | 일정은 미연결로 안내. "이어 할 일"에 다음 행동이 없다(A1). |
| `/library` AI 자료함 | 받은 학습지·브리핑·리서치를 직접 저장하고 필터링 | `library_items` | **구현(수동)** | Gmail 자동 수집은 미연결. 최근 100건(A3). |
| `/library/[id]` | 원문, 내 요약, 읽음/보관, 목표·프로젝트 연결 | `library_items` | **구현** | 열면 자동으로 읽음 처리. 원문은 불변. |
| `/workroom` AI 작업실 | 요청 저장 → Gemini 생성 → 검토/수정 → 재실행 | `ai_requests/runs/reviews` | **부분 구현** | `GEMINI_API_KEY`가 없어 실행 불가. D-016(Codex)과 충돌(A6). |
| `/life` 나의 삶 | 영역·목표·프로젝트 생성, 발자취 작성·보기 | `life_*` | **부분 구현** | 수정·상태 변경 없음(A1). 폼이 항상 펼쳐져 있다. |
| `/lam-journal` | Lam 답변·퀴즈·오답·복습일 기록과 히스토리 | `lam_journal_entries` | **구현** | 수정·복습 완료 없음(A4), 자료와 미연결(A5). |
| `/search` | 6개 원장 LIKE 검색, 최대 30건 | 전 테이블 | **구현** | 결과가 상세가 아닌 앵커로 이동(A8). |
| `/connections` | 서비스별 상태와 접근 범위, Notion 진단, 로드맵 | env 신호, Notion | **구현** | 6단계 상태 어휘(D-017)가 좋다. 유지 권장. |

**연동 상태 (Task 29 기준, 사실만)**

| 서비스 | 상태 | 근거 |
|---|---|---|
| D1 저장소 | 연결됨(binding 존재 시) | `env.DB` |
| Notion Quest 읽기 | 토큰 있으면 live, 없으면 배포 시점 저장본 | D-009~D-013 |
| Gemini | 설정 필요(키 없음). **D-016(Codex)에 따라 제거 대상** | `connection-status.mjs` |
| Gmail / Calendar / Drive | **미연결.** OAuth 구현 없음 | 같은 파일 `notConnected()` |

## 3. 데이터 모델 요약

| 테이블 | 핵심 필드 | 쓰기 경로 | 재설계 관점 |
|---|---|---|---|
| `life_domains` | name, archived_at | POST, PATCH(이름·보관) | 선택적 태그로 축소 제안 |
| `life_goals` | title, description, target_date, status(active/paused/completed) | POST만 | 수정·상태 변경 API 필요 |
| `life_projects` | goal_id, title, description, status | POST만 | **단계·다음 행동·막힘·마감을 담을 하위 테이블 필요** |
| `life_journal_entries` | occurred_at, title, body, goal/project, source_type | POST, PATCH, DELETE(영구) | "메모" 하나의 이름으로 통일하고 보관(가역)으로 변경 제안 |
| `lam_journal_entries` | study_date, day_number, topic, answer, quiz, mistake, understanding, minutes, review_date, next_depth | POST만 | 수정, `library_item_id` 연결, 복습 이력 필요 |
| `library_items` | kind, title, source_service(=manual), source_ref, dedupe_key, received_on, topic, summary, body(불변), goal/project, read/archived | POST, PATCH | 이력의 중심 원장으로 유지. 커서 페이지네이션 추가 |
| `ai_requests/runs/reviews` | 요청·실행·검토 상태 머신 | POST, run, review, DELETE | **자동 삭제하지 않고 읽기 전용으로 보존.** 새 요청·재실행 없음. 정리 방식은 별도 결정 |
| `notion_snapshot/read_state` | 마지막 성공 snapshot | 서버 내부 | 유지(연결 화면 진단용) |

## 4. 기존 API 계약 (현재 동작 그대로)

공통: 모든 route는 `oai-authenticated-user-id` 헤더로 사용자를 확인하고(없으면 `401`), 모든 쿼리는 `user_id = ?`로 소유자를 제한한다. `env.DB`가 없으면 `503`, JSON 파싱 실패는 `400`, 검증 실패는 `422 {error, fields}`다. 오류 로그에는 원문을 남기지 않고 오류 클래스만 남긴다(자료함 기준).

| Method · Path | 요청 | 성공 | 오류 |
|---|---|---|---|
| `POST /api/life` | `{type: domain\|goal\|project\|journal, ...}` | `201 {item}` | 422 INVALID_RELATION |
| `PATCH /api/life/domains/:id` | `{name}` 또는 `{archive:true}` | `200 {ok}` | 404, 422 |
| `PATCH /api/life/journal/:id` | `{title, body, occurredAt, goalId?, projectId?}` | `200 {ok}` | 404, 422 |
| `DELETE /api/life/journal/:id` | — | `200 {ok}` (**영구 삭제**) | 404 |
| `POST /api/lam-journal` | `{studyDate, topic, answer, dayNumber?, quizScore?(0-6), understanding?(1-5), studyMinutes?, keyMistake?, hardestPart?, reviewDate?, nextDepth?}` | `201 {entry}` | 422 |
| `GET /api/library` | `?status=active\|unread\|archived&kind&topic&q` | `200 {items[≤100]}` | 503 |
| `POST /api/library` | `{kind, title, receivedOn, sourceRef?, topic?, summary?, body?, goalId?, projectId?}` (body 또는 sourceRef 중 하나는 필수) | `201 {item:{id}}` | **409 {duplicateId}**, 422 |
| `PATCH /api/library/:id` | `{read?, archived?, title?, topic?, summary?, goalId?, projectId?}` (`body`를 보내면 422) | `200 {ok}` | 404, 422 |
| `POST /api/ai-requests` | `{requestText, desiredOutput?}` | `201 {item}` | 422 |
| `POST /api/ai-requests/:id/run` | — | `201 {run}` | 503(키 없음/공급자 오류), 409(한도·검토 대기) |
| `POST /api/ai-requests/:id/review` | `{decision: approve\|revise, note?}` | `201 {review}` | 404, 409 |
| `DELETE /api/ai-requests/:id` | — | `200` (**연쇄 영구 삭제**) | 404 |

서버 렌더링 페이지(`/`, `/library`, `/life` 등)는 위 API를 거치지 않고 store를 직접 호출한다. 재설계 후에도 이 구조는 유지할 수 있고, 새 집계 화면에 대해서만 Codex 계약을 제안한다.

## 5. 지금 잘 되어 있어 유지할 것

- 소유자 범위 쿼리, 검증 함수와 테스트 패턴(`tests/d1-test-helper.mjs`), 119개 테스트(Task 29 보고 기준).
- 자료함의 **원문 불변 + 요약 분리 + dedupe(Gmail 메시지 ID 포함) + 가역 보관** 원칙(D-016 로컬).
- 연결 상태 6단계 어휘(D-017): `연결됨 / 설정됨 / 저장본 표시 / 설정 필요 / 미연결 / 오류`.
- 상세 화면을 열 때 클라이언트에서 읽음 처리해 prefetch 오작동을 막는 방식.
- 미연결 사실을 숨기지 않는 안내 문구 원칙.

## 6. 결정 상태

| # | 항목 | 상태 |
|---|---|---|
| 1 | 기준 브랜치 | **결정됨.** PR #40 병합 확인 → `origin/main`에서 `claude/REDESIGN-001-discovery`. Task 29는 보존만 하고 이 PR에 섞지 않음 |
| 2 | 일반 메모 삭제 정책 | **결정됨(2026-10-05).** 보관 기본, 검색·보관함에서 복원, 영구 삭제는 보관함에서 별도 확인한 경우에만 → `contracts/archive.md` |
| 3 | Google Calendar | **결정됨(2026-10-05, 정정).** OAuth 동의 후 소유한 기본 캘린더의 일정을 조회·생성·수정·삭제(`calendar.events.owned`). 저장을 눌러야 쓰기, 삭제·알림·초대는 별도 확인, 반복 범위 선택, 연결 전에는 샘플·연결 전 표시. 공유 캘린더는 별도 제안 → `contracts/calendar.md` |
| 4 | AI 작업실·기존 AI 기록 | **결정됨(2026-10-05).** 생성형 AI 실행 경로는 별도 TASK에서 비활성화·정리. 기존 AI 요청·Run·Review 기록은 자동 삭제 없이 보존, 새 요청·재실행·AI 핸드오프 없음, 내보내기 기능 없음. 데이터 변경 시 전후 행 수와 복구 가능한 백업을 검증 → `contracts/ai-records-preservation.md` |
| 5 | Task 29 결정 번호 | 제안. Task 29를 올릴 때 D-016·D-017을 D-018·D-019로 바꿔 main D-016과 충돌을 없앰 |
