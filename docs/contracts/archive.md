# 계약 · 메모와 AI 요청의 보관·복원·영구 삭제 (P0, 제안)

**사용자 결정 (2026-10-05):** 메모와 AI 요청은 영구 삭제 대신 **"보관"을 기본 동작**으로 한다. 보관된 항목은 기본 화면에서 숨기되 **검색과 보관함에서 다시 찾고 복원**할 수 있어야 한다. 영구 삭제는 **별도 확인을 거치는 예외 동작**으로만 남긴다.
**담당:** Codex(API·D1·테스트) → Claude(기록·보관함 화면). **관련 감사:** A10.
**현재 동작:** `DELETE /api/life/journal/:id`(메모 영구 삭제), `DELETE /api/ai-requests/:id`(요청과 Run·Review 연쇄 영구 삭제). 둘 다 확인 창 하나만 거친다.

## 1. 동작 원칙

| 동작 | 누가 어디서 | 되돌리기 | 데이터 |
|---|---|---|---|
| **보관** (기본) | 목록·상세의 "보관" 버튼 | 즉시 되돌리기 토스트 5초 + 보관함에서 복원 | `archived_at = now`, 본문·관계·이력 그대로 |
| **복원** | 보관함·검색 결과·상세 | — | `archived_at = NULL` |
| **영구 삭제** (예외) | **보관함 안에서만**, 보관된 항목에만 | 불가 | 행 삭제(AI 요청은 Run·Review 포함) |

- 기본 목록(오늘, 기록, 프로젝트 타임라인, 학습)은 `archived_at IS NULL`만 보여 준다.
- **검색은 보관 항목도 찾는다.** 결과에 `보관됨` 배지를 붙이고 정렬은 보관되지 않은 항목 뒤에 둔다. 상세를 열면 상단에 "보관된 항목입니다 · [복원]" 띠를 보여 준다.
- 보관함 = `/history?archived=only` (기록 화면의 "보관함" 탭). 종류·프로젝트·기간 필터를 똑같이 쓴다.
- 자료함(`library_items`)의 기존 보관 규칙(D-016 로컬, 삭제 API 없음)은 유지한다. 자료에는 영구 삭제를 추가하지 않는다.

## 2. D1 변경 (migration 제안, append-only)

```sql
ALTER TABLE life_journal_entries ADD COLUMN archived_at TEXT;
ALTER TABLE life_journal_entries ADD COLUMN updated_at TEXT;
ALTER TABLE ai_requests ADD COLUMN archived_at TEXT;
CREATE INDEX life_journal_user_archived_idx ON life_journal_entries(user_id, archived_at, occurred_at);
CREATE INDEX ai_requests_user_archived_idx ON ai_requests(user_id, archived_at, created_at);
```

- 기존 행은 모두 `archived_at = NULL`(보관 안 됨)로 시작한다. 데이터 이전은 없다.
- 영구 삭제 기록용 감사 로그는 본문 없이 남긴다(선택, 아래 §4).

## 3. 엔드포인트

### 메모

`PATCH /api/life/journal/:id` — 기존 수정 필드에 `archived?: boolean`을 추가한다.
- `{ "archived": true }` → `200 { item: { id, archivedAt } }`
- `{ "archived": false }` → 복원, `200 { item: { id, archivedAt: null } }`
- 보관된 메모의 본문 수정은 `409 STATE_CONFLICT`(먼저 복원).

`DELETE /api/life/journal/:id` — **동작 변경**
- 요청 본문 `{ "confirm": "PERMANENT_DELETE", "expectedArchivedAt": "<보관 시각>" }`이 필요하다.
- 보관되지 않은 항목 → `409 { code: "ARCHIVE_FIRST", error: "먼저 보관한 뒤 보관함에서 영구 삭제할 수 있습니다." }`
- `confirm` 누락·불일치 → `422 { code: "CONFIRMATION_REQUIRED" }`
- `expectedArchivedAt` 불일치(다른 곳에서 복원됨) → `409 STATE_CONFLICT`
- 성공 → `200 { ok: true, deleted: { kind: "note", id } }`

### AI 요청

`PATCH /api/ai-requests/:id` (신규) — `{ "archived": true | false }` → `200 { item: { id, archivedAt } }`
- `running` 상태 요청의 보관은 `409 STATE_CONFLICT`(실행 중단 처리 후 가능). Gemini 경로가 비활성화되면(ai-handoff.md) 이 경우는 사라진다.
- Run·Review는 그대로 둔다. 보관된 요청의 실행 결과는 상세에서 읽기 전용으로 보인다.

`DELETE /api/ai-requests/:id` — 메모와 같은 규칙(`ARCHIVE_FIRST`, `CONFIRMATION_REQUIRED`, `STATE_CONFLICT`). 성공하면 기존처럼 Review → Run → Request 순서로 한 batch에서 삭제한다.

### 목록·검색 반영

- `GET /api/history`는 `archived=exclude|include|only`(기본 exclude, history.md)를 메모·AI 요청에도 적용한다.
- `search-store.mjs`는 메모·AI 요청 결과에 `archived: boolean`을 추가하고, 보관 항목을 뒤로 정렬한다(제외하지 않음).
- `오늘`의 집계(today.md)는 보관 항목을 세지 않는다.
- 홈 "빠른 메모"와 `/life` 발자취의 기존 삭제 버튼은 **보관 버튼**으로 바꾼다(Claude 화면 TASK).

## 4. 확인 UX (영구 삭제 예외)

1. 보관함에서 항목을 연다 → "영구 삭제"는 ⋯ 메뉴 안에만 있다(목록에 바로 노출하지 않음).
2. 확인 대화상자: 제목, 무엇이 함께 지워지는지(AI 요청이면 "실행 결과 n개와 검토 n개 포함"), "되돌릴 수 없습니다".
3. 확인 버튼은 위험 색이고 기본 포커스는 **취소**에 둔다. 확인 버튼을 누르면 `confirm: "PERMANENT_DELETE"`를 보낸다.
4. 성공하면 보관함 목록으로 돌아가 "영구 삭제했습니다" 토스트를 띄운다(되돌리기 없음).

선택: `deletion_log(user_id, kind, item_id, deleted_at)`에 **본문 없이** 삭제 사실만 남겨 "언제 무엇을 지웠는지"를 설정에서 볼 수 있게 한다. 사용자가 원하면 이후 TASK로.

## 5. 테스트

- 보관 → 기본 목록·오늘 집계에서 빠지고, 검색·보관함에는 나온다.
- 복원 → 원래 위치로 돌아오며 본문·관계가 바뀌지 않았다.
- 보관 안 된 항목 DELETE → 409 `ARCHIVE_FIRST`, 행 그대로.
- confirm 없는 DELETE → 422, 행 그대로.
- AI 요청 영구 삭제 시 Run·Review까지 삭제, 다른 사용자 요청은 404.
- 다른 사용자 항목 보관·복원 → 404.
