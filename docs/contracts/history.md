# 계약 · 통합 기록 (P1, 제안)

**목적:** 모든 기록을 날짜순 한 목록으로 보고, 100건 제한 없이 커서로 끝까지 열고, 검색·홈에서 **상세로 바로** 이동한다(감사 A3, A8).
**담당:** Codex → Claude. **D1 변경:** 인덱스만 추가. **외부 호출:** 없음.

## 1. 종류(kind)와 원장

| kind | 원장 | 날짜 기준 | 상세 경로 |
|---|---|---|---|
| `material` | `library_items` | `received_on` | `/history/material/:id` |
| `note` | `life_journal_entries` | `occurred_at` | `/history/note/:id` |
| `study` | `lam_journal_entries` | `study_date` | `/learn/:id` |
| `ai_request` | `ai_requests` (**읽기 전용 보존**, ai-records-preservation.md) | `created_at` | `/history/ai_request/:id` |
| `step_done` | `project_steps` (status=done) | `done_at` | `/projects/:projectId#step-:id` |

`material`은 하위 종류 `learning_sheet | briefing | research | other`를 `subkind`로 내려준다. 학습지·브리핑은 사이트 밖에서 만들어진 콘텐츠이고, 사이트는 저장된 기록(파일·내용·날짜·프로젝트)만 관리한다.

## 2. `GET /api/history`

쿼리: `kind`(복수 가능, 콤마), `subkind`, `projectId`, `from`, `to`(YYYY-MM-DD), `unread=1`, `archived=include|only|exclude`(기본 exclude), `q`(≤200), `limit`(기본 30, 최대 50), `cursor`.

```json
{
  "items": [
    { "kind": "material", "subkind": "learning_sheet", "id": "l_…", "title": "CVD Day 4 — 표면 반응",
      "date": "2026-10-05", "createdAt": "2026-10-05T00:12:00Z", "project": { "id": "p_…", "title": "Lam 적응", "track": "lam" },
      "source": "manual", "unread": true, "archived": false, "snippet": "…(240자)", "href": "/history/material/l_…" }
  ],
  "nextCursor": "eyJkIjoiMjAyNi0xMC0wNCIs…"
}
```

- 정렬: `date DESC, createdAt DESC, kind, id`. 커서는 이 4개 값을 base64url JSON으로 인코딩한다(클라이언트는 불투명 값으로 취급).
- 구현: 원장별로 커서보다 앞선 행을 `limit + 1`건씩 읽어 병합한다. 원장별 인덱스 `(user_id, date_col, created_at)`가 필요하다(`library_items`·`lam`·`life_journal`은 있음, `ai_requests`는 `created_at`만, `project_steps`는 `done_at` 인덱스 추가).
- `q`가 있으면 기존 `search-store.mjs`의 LIKE 패턴을 재사용한다(FTS는 범위 밖).
- 잘못된 커서 → `422 VALIDATION { fields: { cursor } }`, 화면은 처음부터 다시 불러온다.

## 3. 상세

`GET /api/history/:kind/:id` → kind별 전체 필드 + `links`(연결 프로젝트·단계·세션) + `related`(같은 프로젝트의 앞뒤 기록 각 3건).

- `material` 상세는 기존 `/library/[id]`와 같은 규칙: 원문 불변, 열면 클라이언트에서 읽음 처리.

## 4. URL 호환 (308 영구 리다이렉트)

| 기존 | 새 |
|---|---|
| `/library` | `/history?kind=material` |
| `/library/:id` | `/history/material/:id` |
| `/lam-journal` | `/learn` |
| `/life`, `/life#projects` | `/projects` |
| `/life#footsteps` | `/history?kind=note` (fragment는 서버에 오지 않으므로 `/life` → `/projects` 후 클라이언트에서 처리) |
| `/workroom` | `/history?kind=ai_request` (이전 AI 요청, 읽기 전용) |
| `/connections` | `/settings/connections` |

검색(`search-store.mjs`)의 `href`도 위 상세 경로로 바꾼다(`/life#goals` → `/projects/:id`).

## 5. 테스트

- 원장 3개 이상에 걸쳐 120건 → 커서 4페이지로 중복·누락 없이 전부 조회.
- 같은 `date`와 `createdAt`을 가진 서로 다른 kind의 순서가 안정적이다.
- `archived=exclude` 기본값, `only`일 때 보관만.
- 다른 사용자 항목 미포함, 상세 404.
