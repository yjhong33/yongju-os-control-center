# TASK — IMPL-04 기존 Gemini 실행 코드와 AI 요청 기록 정리 (제안)

## 상태

- 상태: **Proposed** (Ready 아님 — 사용자 결정 3건 필요, §6)
- 담당: 결정 후 Codex
- 관련: `main` D-016(사이트 내 생성형 AI API 호출 제외), 감사 A6

## 1. 목표

사이트에 남아 있는 생성형 AI 실행 경로(Gemini)를 **새 기능으로 확장하지 않고** 정리할 방안을 정한다. 기존 AI 요청·Run·Review 기록은 **자동으로 지우거나 새 기능으로 옮기지 않는다.** 이 문서는 조사 결과와 선택지이며, 승인 전에는 아무것도 바꾸지 않는다.

## 2. 조사 결과 (`origin/main` 9e6f16a 코드 기준)

### 실행 경로와 노출 위치

| 위치 | 역할 | 비고 |
|---|---|---|
| `lib/ai/gemini-runtime.mjs` | Gemini `generateContent` 호출, 하루 10회·출력 2,000토큰 제한 | 외부 호출 유일 지점 |
| `app/api/ai-requests/[id]/run/route.ts` | 위 런타임으로 실행 | `GEMINI_API_KEY` 없으면 503 |
| `app/api/ai-requests/route.ts` | 요청 생성 | 모델 호출 없음 |
| `app/api/ai-requests/[id]/review/route.ts` | 결과 검토(승인·수정 요청) | 모델 호출 없음 |
| `app/api/ai-requests/[id]/route.ts` | **요청·Run·Review 연쇄 영구 삭제** | `window.confirm` 하나 |
| `app/workroom/*` | AI 작업실 화면 | 주 내비 항목(`nav-items.ts`) |
| `app/page.tsx` "AI에게 맡길 작업" | 홈 안내 | IMPL-03에서 홈 노출만 제거 |
| `app/life/life-workspace.tsx` | 작업실 안내 문구 | — |
| `lib/search/search-store.mjs` | `ai_requests` 검색, 링크 `/workroom` | — |
| `lib/roadmap/roadmap.mjs` rm-2 | "Gemini로 전환" 진행 중 표기 | D-016과 불일치 |
| `cloudflare-env.d.ts` | `GEMINI_API_KEY?` 타입 | secret 존재 여부는 **미확인** |
| `tests/gemini-runtime.test.mjs`, `tests/ai-request.test.mjs` | mock 테스트 | 실제 호출 0회 |

`.openai/hosting.json`과 `vite.config.ts`의 `openai` 문자열은 Sites 호스팅 설정이고 생성형 AI 호출이 아니다.

### 데이터

| 테이블 | migration | 내용 | production 행 수 |
|---|---|---|---|
| `ai_requests` | 0003 | 요청 원문, 원하는 결과, 상태, 목표·프로젝트 연결 | **미확인** |
| `ai_runs` | 0004 | 실행 모드(`internal_plan` / `gemini:<model>`), 결과 원문, 상태 | **미확인** |
| `ai_reviews` | 0004 | 승인·수정 요청 메모 | **미확인** |

- 이 세션에서는 production D1에 접근할 수 없어 행 수와 실제 Gemini 실행 이력은 확인하지 못했다. `PROJECT_STATE.md`에는 "Gemini 실제 키 미연결로 mock 검증만"이라고 기록되어 있다(키 연결 이후의 상태는 미확인).
- 확인용 읽기 전용 쿼리(사용자가 Sites D1 콘솔에서 실행, 쓰기 없음):

```sql
SELECT 'requests' AS t, count(*) FROM ai_requests
UNION ALL SELECT 'runs', count(*) FROM ai_runs
UNION ALL SELECT 'gemini_runs', count(*) FROM ai_runs WHERE execution_mode LIKE 'gemini:%'
UNION ALL SELECT 'reviews', count(*) FROM ai_reviews;
```

### 삭제 영향

- 테이블을 지우면 요청 원문·AI 결과·검토 메모가 복구 불가능하게 사라진다. rollback 파일(`db/rollback/0003`, `0004`)은 `DROP TABLE`이며 "명시적 승인 후에만" 실행하도록 적혀 있다.
- `ai_requests.goal_id/project_id`는 목표·프로젝트를 참조만 한다. 반대 방향 참조는 없으므로 AI 기록을 지워도 다른 원장은 깨지지 않는다. 다만 검색과 작업실 화면이 이 테이블을 읽으므로, 코드를 먼저 정리해야 한다.
- 지금의 개별 삭제 버튼은 확인 창 하나 뒤 연쇄 영구 삭제라, 사용자가 실수로 기록을 잃을 수 있다.

## 3. 선택지

| 안 | 내용 | 데이터 | 되돌리기 |
|---|---|---|---|
| **A (권장, 1단계)** | 실행 비활성화: `run` route가 `410 MODEL_CALLS_DISABLED`를 반환하고 `gemini-runtime` import를 끊는다. 새 요청 생성도 410. 작업실은 **읽기 전용 기록 보기**로 바꾸고 주 내비에서 뺀다(기록 화면에서 접근). 개별 영구 삭제 버튼은 숨긴다. | 그대로 보존 | 코드 되돌리기 |
| B (2단계, 별도 승인) | 사용자가 원하면 기록을 JSON으로 내보내기(다운로드) | 보존 | — |
| C (3단계, 별도 승인) | 내보내기 확인 후, 사용자가 고른 기록만 보관함에서 확인을 거쳐 영구 삭제 | 선택 삭제 | 불가 |
| D (비권장) | 테이블 DROP | 전부 삭제 | 불가 |

어느 안에서도 기존 기록을 새 "AI 요청" 기능이나 다른 원장으로 옮기지 않는다.

## 4. 범위 밖

- 새 AI 요청·AI 핸드오프 기능(만들지 않음)
- `GEMINI_API_KEY` secret 삭제(사용자가 Sites 설정에서 직접 하거나 별도 승인)
- 데이터 자동 삭제

## 5. 테스트(안 A 채택 시)

- `run`·create route가 410을 돌려주고 외부 fetch 호출이 0회(mock 호출 수로 확인).
- 기존 요청·Run·Review가 읽기 전용 화면과 검색에 그대로 보임.
- `DELETE /api/ai-requests/:id` 호출부가 화면에 없음(route 처리는 결정 2에 따름).

## 6. 사용자 결정 필요

1. 안 A로 실행 경로를 비활성화할지.
2. 기존 개별 영구 삭제 route를 (a) 그대로 두되 화면에서만 숨길지 (b) IMPL-01처럼 보관 후 확인 삭제로 바꿀지 (c) 비활성화할지.
3. 내보내기(B)가 필요한지, 그리고 production 행 수 확인을 위해 위 읽기 전용 쿼리를 실행해 줄 수 있는지.

## 설계 검토

- 판정: **보류**(Proposed). 결정 1~3 전에는 Ready로 바꾸지 않는다.
- 잔여 위험: PR #42 설계 문서에는 "AI 핸드오프" 화면과 `docs/contracts/ai-handoff.md`가 들어 있어 이번 방침(AI 핸드오프를 새 기능으로 만들지 않음)과 충돌한다. #42 수정이 필요하다.
