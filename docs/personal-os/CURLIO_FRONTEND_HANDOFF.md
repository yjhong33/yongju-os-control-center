# Personal OS · 첫 30일 실험 — Curlio 프론트엔드 구현 명세와 인계

## 0. 최종 프론트엔드 전달 (2026-11-08, `claude/personal-os-final-frontend`)

기준: Codex `codex/personal-os-final-qa` (PR #53, 44b7d8f — 이 문서의 #51 화면을 실제 D1 API에 연결한 브랜치). 아래 §1 이후의 “Demo” 서술은 그 이전 단계 기록이며, 이 절과 다르면 이 절이 맞다.

**데이터**: 앱에는 Demo 소스가 없다. 화면은 항상 `/api/life/*` (인증된 Worker → D1)을 쓴다. `lib/personal-os/demo-adapter.mjs`는 단위 테스트에만 남아 있다. 로컬 호스트에서만 `localStorage["personal-os:fault"]`로 실패를 재현할 수 있다.

**이번에 바꾼 화면**
| 영역 | 변경 |
|---|---|
| 반복 규칙 | Codex의 임시 `<details>` 폼(settings.tsx)을 제거. 새 과제 시트에 Repeat(Never/Daily/Weekly) + 요일 칩(7×44px, 360px 한 줄) + Starts. 반복이면 Status/Project를 숨기고 `POST /projects/:id/recurrences`로 규칙만 저장 → 선택 날짜가 맞으면 그 날 과제를 다시 불러와 보여 줌 |
| 반복 규칙 목록 | 할 일 탭 하단 “Repeat rules”: 규칙 문장(“Every day”, “Weekly · Fri”), 시작일, Pause/Resume(44px, 행 단위 Saving…/오류, 실패 시 상태 유지) |
| 반복으로 생긴 과제 | 행에 “Repeats” 표시. 편집 시트에 규칙 안내(이 날짜만 바뀜), 삭제 버튼은 “Delete this date” |
| 습관 편집 | 습관 행 More → “Edit habit” → 시트(이름·시간대). `PATCH /habits/:id`, ID 유지로 날짜 기록 보존. 중복 이름·변경 없음은 저장 비활성 |
| Decision Journal | 회고 탭의 세그먼트를 URL `kind=decision`으로 딥링크(새로고침·뒤로가기 유지, 다른 탭에서는 제거) |
| 7일 그리드 | 습관이 6개 이상이면 셀 44px을 유지하고 패널 안에서만 가로 스크롤(페이지 가로 스크롤 없음) |
| 정리 | `isDemo` 잔재·Demo 문구·`createAdapter(today)` 인자 제거, 반복/습관 어댑터 메서드 타입(`RecurrenceRule`, `RecurrenceInput`) 정의 |

**검증 (로컬 빌드 Worker + 격리 D1, 운영 미접촉)**
- `tests/personal-os-production.browser.mjs` 20/20 — 반복 규칙 생성→날짜 과제→Pause/Resume 저장, Resume 500 실패 시 Paused 유지, 습관 시트 편집(같은 ID), `kind=decision` 새로고침 포함
- `tests/personal-os-ui.browser.mjs` 74/74 — 실제 API로 전환(Demo 가정 제거), 반복 시트 규칙, 360–1440 × Light/Dark 가로 스크롤 0·44px, reduced motion, 계약 모양 mock으로 400/401/404/409/500/network
- `pnpm test:all` 597/597, `typecheck`, `lint`(0 errors), `validate:project`, `build` 통과
- UX Pro Max 디자인 감사: Personal OS 화면 고유 문제 0 (공용 하단 탭 11px 라벨만 기존 문제로 남음)

**Codex 인계 (API 변경 요청 없음)**
1. 이 브랜치를 PR #53에 합칠지 검토. 서버 라우트·스키마·인증·마이그레이션은 건드리지 않았다.
2. 반복 규칙의 제목·요일 수정, 규칙 삭제는 API(`PATCH` 필드)로는 가능하지만 화면은 Pause/Resume만 제공한다. 필요하면 다음 단계에서 규칙 편집 시트를 추가한다.
3. 과제의 다른 Curlio 프로젝트 연결은 여전히 `source` 라벨이다. `projectRef` 제안은 `docs/contracts/personal-os-recurrence-proposal.md` §2.
4. 운영 D1 마이그레이션 0026과 배포는 Codex/사용자 승인 단계에서만 수행.


브랜치 `claude/personal-os-curlio-ui` (기준 `codex/mobile-deploy`, 배포 없음). 디자인 근거: `PERSONAL_OS_FLOWS.md` v1.0 → v1.1, Claude 디자인 캔버스(Stage 1–5).

## 1. 상태 요약

| 항목 | 상태 |
|---|---|
| 화면 5개(오늘·할 일·습관·회고·인사이트) | 구현됨, Curlio v2 셸·토큰 사용 |
| 진입점 | Projects 목록 카드, Home “Day N/30” 카드 |
| 데이터 | **Demo 어댑터(브라우저 탭 메모리)**. 화면에 “Demo · not saved” 표시. 새로고침하면 사라짐(회고·결정 초안만 기기 보관) |
| 실 API 어댑터 | 구현·테스트됨(`lib/personal-os/http-adapter.mjs`). 이 브랜치에는 API 라우트·테이블이 없어 기본값은 꺼짐 |
| 실 API 전환 | `app/components/v2/personal-os/data-source.ts`의 `PERSONAL_OS_SOURCE`를 `"live"`로 바꾸는 한 줄. Codex API가 이 배포 브랜치에 들어온 같은 변경에서 바꾼다 |

## 2. 라우팅

- `/projects?view=experiment` — 새 경로를 만들지 않고 기존 `/projects` 셸 안에 둔다. 운영 Worker(`worker/cloudflare.ts`)는 셸 허용 목록(`/`, `/projects` …)만 서빙하므로 `/projects/experiment` 같은 새 경로는 배포 시 404가 된다(서버 파일 변경 필요 → 피함).
- URL 상태: `pt=today|tasks|habits|reflection|insights`(탭, 기록 대체), `date=YYYY-MM-DD`(오늘이면 생략, 날짜 이동은 기록 추가 → 뒤로 가기로 이전 날짜).
- `ProjectsScreen`이 `params.view === "experiment"`이면 `PersonalOsScreen`을 지연 로드한다(`next/dynamic`, 로딩은 `ShellSkeleton`). 뒤로 가기 링크는 같은 셸이라 `navigate({})`로 제자리 이동한다.

## 3. 컴포넌트 트리

```
ProjectsScreen (app/projects/projects-screen.tsx)
├─ ProjectsList ─ NavLink.v2-pos-entry  → ?view=experiment         (추가)
└─ PersonalOsScreen (personal-os/personal-os-screen.tsx)             (신규)
   └─ AppShell active="projects" newTask={false}
      ├─ header: ← Projects · h1 · StatusBadge("Demo · not saved")
      ├─ .v2-pos-sticky: 날짜 스테퍼(‹ Day N/30 › + date input) · tablist(.v2-tabbar, 한국어 탭)
      ├─ 지난 날짜 띠 / 실험 전·후 안내
      ├─ .v2-project-panels (useTabSwipe) → panelFor(tab)
      │  ├─ 오늘: Now 카드 · HabitList(HabitRow×n) · 회고 카드 · 오늘 할 일(quick add + TaskRow×n)
      │  ├─ 할 일: 필터 칩 · quick add · TaskRow×n
      │  ├─ 습관: WeekGrid · HabitList · “Add a habit”
      │  ├─ 회고: 세그먼트(일일|결정) → ReflectionPanel | DecisionPanel
      │  └─ 인사이트: InsightsPanel(기간 세그먼트, 성공률, 원인, 회피 원문, 다음 행동→할 일)
      ├─ Sheet(<dialog>) → TaskSheetBody | HabitSheetBody
      ├─ Toast (feedback.tsx, Undo)
      └─ aria-live 영역
HomeView (app/home-view.tsx) ─ IntentLink.v2-pos-entry → /projects?view=experiment&pt=today (추가)
```

| 파일 | 역할 |
|---|---|
| `personal-os-screen.tsx` | 상태·어댑터·URL·낙관적 저장·복원·재시도·초안 |
| `parts.tsx` | `HabitRow`, `TaskRow`, `RowNote`, `RowError`, `WeekGrid`, `Sheet` |
| `panels.tsx` | `ReflectionPanel`, `DecisionPanel`, `InsightsPanel`, `TaskSheetBody`, `HabitSheetBody` |
| `types.ts` | 타입·라벨(영어 UI) |
| `data-source.ts` | Demo/Live 선택, 로컬 전용 장애 재현 |
| `personal-os.css` | `--v2-*` 토큰만 사용 |
| `lib/personal-os/*.mjs` | `model`(규칙, Codex와 공유), `demo-adapter`, `http-adapter`, `experiment-content`(사용자 원문 데이터) |

재사용한 기존 부품: `AppShell`, `.v2-tabbar/.v2-tab-btn`(프로젝트 탭), `useTabSwipe`, `Toast`, `StatusBadge`, `.v2-btn*`, `.v2-seg/.v2-seg-btn`, `.v2-todo-check`, `.v2-panel/.v2-list/.v2-row`, `.v2-control`, `.v2-alert`, `ShellSkeleton`, `IntentLink`, `NavLink`. 공용 파일 변경은 둘뿐: `AppShell`에 `newTask` 옵션(기본 true, 기존 화면 동작 동일), `project-tab-labels.ts`에 한국어 탭 라벨.

## 4. 디자인 토큰

새 색을 만들지 않는다. 습관 상태 채움만 지역 토큰 2개로 대비를 보장한다.

| 의미 | 토큰 |
|---|---|
| Done | `--v2-primary` 채움 + `--v2-on-primary` |
| Missed | `--v2-danger` 채움 + `--pos-fail-ink`(Light #FFF / Midnight #2B0B12) |
| N/A | `--pos-na-bg`(Light #D2D2CC / Midnight #474C61) + `--pos-na-ink` |
| Not logged | 점선 `--v2-text-3`, 채움 없음 |
| 기한 초과 | `StatusBadge tone="danger"` |
| 저장 중/됨/실패 | `--v2-text-3` / `--v2-primary-ink` / `--v2-danger` |
| 회고 카드 | `--v2-learn`, `--v2-learn-bg` |

반경 `--v2-r-*`, 모션 150/220ms(`prefers-reduced-motion`이면 전부 끔), 그림자 `--v2-shadow-card`. 글로우·그라데이션·바운스 없음.

## 5. TypeScript 인터페이스

`app/components/v2/personal-os/types.ts`가 기준이다. 핵심: `Snapshot`(= `GET /projects/:id/day` 응답), `Habit`, `HabitLog`, `Task`, `TaskPatch`, `Reflection`, `Decision`, `PersonalOsAdapter`(두 어댑터 공통), `RowStatus`(`saving | saved | error{retry?|reload?|signInHref?}`), `ErrorInfo`.

## 6. UI 상태 관리

- 서버 상태: `snapshot`(ref + state; 롤백은 항상 최신 ref 기준), `habits`.
- 행 상태: `rows[key]`, key = `habit:<id>:<date>` / `task:<id>`. 변경 즉시 반영 → `Saving…` → 응답 시 `Saved`(1.4초) / 실패 시 이전 값 복원 + 원인별 버튼.
- 재시도는 **같은 `clientMutationId`**(서버 중복 제거), 새 사용자 동작(Undo 포함)은 새 ID. 회고·결정은 같은 텍스트 재전송이면 같은 ID.
- 삭제: 화면에서 바로 빼고 5초 Undo. 서버 DELETE는 Undo 창이 지난 뒤 전송, 404면 이미 삭제된 것으로 처리.
- 초안: 회고 `personal-os:draft:reflection:<date>`, 결정 `personal-os:draft:decision`(localStorage). 서버가 같은 텍스트를 확인한 뒤에만 지움. 저장 안 된 글이 있으면 `beforeunload` 경고.
- 시트: `null | task(new|edit) | habit`. 열 때 history entry를 하나 추가해 **브라우저/안드로이드 Back이 시트를 먼저 닫는다**(날짜·페이지는 그대로). 화면에서 닫거나 저장하면 그 entry를 되돌려 Back이 한 번 더 필요하지 않다. 새 과제 시트를 닫으면 입력한 제목을 빠른 추가 칸으로 돌려놓는다. 포커스 가두기·배경 비활성은 네이티브 모달 `<dialog>`(PR49_REVIEW 지적 2건 해소).
- 할 일 정렬: 최우선·기한 초과 우선(기본) / 기한순 / 최근 추가순.
- 프로젝트 연결: 시트의 Project 선택(30일 실험 + Curlio 활성 프로젝트 이름)을 `source`에 **이름으로** 저장한다. ID 링크는 API 제안 상태.
- 반복 규칙: API가 `recurrence`를 거부하므로 시트에 비활성 상태로 “Not available yet”을 표시한다(저장 시도 없음). 제안: `docs/contracts/personal-os-recurrence-proposal.md`.

## 7. API 연동 계약 (docs/contracts/personal-os.md)

| 어댑터 메서드 | 요청 |
|---|---|
| (최초) | `POST /api/life/personal-os/bootstrap` {clientMutationId} → projectId, decisionId, habits |
| `load(date)` | `GET /api/life/projects/:id/day?date=` |
| `getHabits()` | bootstrap 응답의 habits(+추가분) |
| `createHabit` | `POST /api/life/projects/:id/habits` {name, slot, order} |
| `setHabitLog` | `PUT /api/life/habits/:habitId/logs/:date` {state, causes(실패일 때만)} |
| `createTask` / `updateTask` / `deleteTask` | `POST /projects/:id/tasks`, `PATCH /tasks/:taskId`, `DELETE /tasks/:taskId` |
| `saveReflection` | `PUT /projects/:id/reflections/:date` {answers[6], freeText} |
| `saveDecision` | `PUT /decisions/:decisionId` |

오류 → 화면: 0(네트워크)·409·500 → **Try again**, 401 → **Sign in again**(`/auth/login?returnTo=`), 400·404 → **Reload**. 불러오기 실패는 화면 전체 안내(401이면 로그인 링크), 이미 화면이 있으면 유지하고 토스트만.

## 8. 반응형 기준

- <640px: 한 열, 시트는 하단 시트(최대 92dvh, safe-area 포함). 탭은 가로 스크롤 가능한 한 줄.
- ≥640px: 시트는 가운데 대화상자(최대 480px).
- ≥1024px: Curlio 사이드바. 오늘·습관 탭은 2열(습관 | 할 일, 표 | 습관 목록).
- 7일 표: 행=날짜, 열=습관. 습관 5개는 360px에서 44px 칸으로 들어감. 6개 이상이면 표 안에서만 가로 스크롤.

## 9. 접근성 요구사항(구현·검증됨)

- 모든 조작 대상 44×44px 이상(360/390/430px 측정).
- 습관 원형 버튼: aria-label에 현재 상태. 4상태 선택기는 `role=radiogroup`/`radio aria-checked`, 원인 칩·필터는 `aria-pressed`, 과제 체크는 `aria-pressed`, 최우선은 `role=switch`.
- 탭: `role=tablist/tab/tabpanel`, ←/→/Home/End, 좌우 스와이프.
- 시트: 네이티브 모달 `<dialog>`(뒤 화면 비활성, Esc·바깥 탭으로 닫기, 포커스 복귀).
- 상태는 색 + 모양(채움/회색/점선) + 글자로 표시. 저장 결과는 aria-live로 읽음.
- 한국어 데이터에 `lang="ko"`, 앱 UI는 Curlio 규칙대로 영어(테스트 `ui-english` 통과). 한국어 탭 라벨은 허용된 `project-tab-labels.ts`에 둠.

## 10. 실제 동작하는 인터랙션(E2E로 확인)

Projects 카드·Home 카드 진입과 뒤로 가기 · 습관 원탭 완료/Undo · 4상태 변경 + 원인 칩 · 과제 원탭 완료/Undo · 날짜 이동·지난 기록 수정·브라우저 뒤로 · 7일 표 칸 → 해당 날짜 + 선택기 · 습관 추가(시트) · 빠른 추가 · 상세 추가 시트 열기/Esc · 편집 시트(보류·최우선) · 삭제 + Undo · 회고 초안 → 다른 탭에서 복구 → 저장 · 결정 일지 저장 · 인사이트 7/30일(할 일 완료율·최장 연속·기록률 포함) · 회고 저장된 날짜 칩으로 이동 · Back으로 시트 닫기 · 할 일 정렬 · 프로젝트 라벨 · 반복 규칙 미연결 표시 · 탭 키보드 · 저장 실패 복원 + 재시도.

## 11. 테스트 결과

| 검사 | 결과 |
|---|---|
| `pnpm test:personal-os` (규칙 17 + 어댑터 6) | 23/23 |
| 저장소 전체 `node --test tests/*.test.mjs` | 559/559 |
| `tests/personal-os-ui.browser.mjs` (빌드된 Worker, 합성 Google 로그인) | 71/71 — Demo 흐름, 360/390/430/834/1440 × Light/Dark 가로 넘침·44px, reduced motion, **실 HTTP 어댑터 + 계약 모양 mock**(기록→새로고침, 400/401/404/409/500/네트워크, 같은 ID 재시도, 회고 실패 후 재저장, 불러오기 401) |
| `tests/design-audit.browser.mjs` (UI UX Pro Max 체크리스트, 새 화면 5개 추가) | 새 화면에만 해당하는 지적 0건. 남은 12건은 기존 공용/다른 화면(하단 탭 11px 글자, Home·Archive 작은 버튼, unverified 배지 대비, 검색 입력 포커스) |
| `ux01-home-projects`, `new-task-fab` | 통과 |
| `next-actions-cards` | 실패 — **기준 브랜치에서도 같은 실패**(360px 카드 높이 68×4, 130×1). 이번 변경과 무관 |
| `pnpm validate:project`, `tsc --noEmit`, eslint(변경 파일), `pnpm build` | 통과 |

미검증: 실제 Codex API·D1에 연결한 동작(이 브랜치에 API 없음), 실기기 iOS/Android(브라우저 에뮬레이션만), VoiceOver/TalkBack 실제 낭독, 실제 Google 로그인, 운영 환경.

## 12. Codex 요구사항 (API·DB)

1. **PR #50을 `codex/mobile-deploy` 기준으로 다시 올리기.** 지금 PR #50은 main(0005) 기준이라 배포 브랜치(마이그레이션 0025까지)와 `drizzle/0005_*`, `_journal.json`, `db/schema.ts`(`life_projects`의 `archived_at`, `pinned`, `next_action` 등)에서 충돌한다. Personal OS 마이그레이션은 **0026 이후 번호**로 새로 생성해야 한다.
2. **bootstrap이 만드는 `life_projects` 행이 Curlio Projects 목록에 일반 프로젝트로 보일지 결정.** 화면은 별도 진입 카드가 있으므로, 목록에서 중복으로 보이지 않게 구분(예: 모듈 링크 또는 플래그)이 필요하다. 어느 쪽이든 프론트 계약을 알려 주면 맞춘다.
3. 라우트는 Worker의 `privateApi`(`worker/private-api.mjs`)에 연결되어야 한다. 배포 브랜치는 페이지·API를 이 경로로만 서빙한다.
4. 인증: 배포 브랜치는 Google OIDC(`sessionUser`)다. PR #50의 `getChatGPTUser` 가드를 같은 세션 경계로 바꿔야 한다.
5. 반복 과제(recurrence)와 프로젝트 ID 링크: `docs/contracts/personal-os-recurrence-proposal.md` 제안 검토. 지금 화면은 반복을 “Not available yet”(비활성)으로, 프로젝트는 이름 라벨로만 처리한다.
6. 머지 순서: Codex API(배포 브랜치 기준) → 이 브랜치에서 `PERSONAL_OS_SOURCE = "live"` → 실 API로 `personal-os-ui` 테스트(현재 mock 구간을 실제 응답으로) 재실행.

## 13. 남은 작업과 우선순위

1. (P0, Codex) 위 1–4 — 실제 저장의 선행 조건.
2. (P0, Claude) API가 들어온 뒤 live 전환, 실 D1로 E2E 재실행, 실기기 확인.
3. (P1, 결정 필요) 실험 프로젝트를 Projects 목록에 어떻게 보일지(12-2).
4. (P1) 기존 공용 지적: 하단 탭 11px 글자, Home “New task” 36px·자료 확인 32px 버튼, unverified 배지 대비 4.25:1 — Curlio 전체 디자인 작업으로.
5. (P2) `next-actions-cards` 기존 실패 정리, 습관 순서 바꾸기·보관(API 없음).
6. (참고) main 기준 `claude/personal-os-live-api` 브랜치는 운영 화면(Curlio v2)이 아닌 예전 UI에 붙인 작업이라 이 브랜치로 대체한다. 그 브랜치의 `http-adapter`와 테스트는 이 브랜치로 옮겨졌다.
