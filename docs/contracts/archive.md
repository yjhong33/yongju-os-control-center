# 계약 · 일반 메모 보관·복원과 영구 삭제 예외 (P0, 제안)

**사용자 결정 (2026-10-05):** 일반 메모는 영구 삭제 대신 **"보관"을 기본 동작**으로 한다. 보관한 메모는 기본 화면에서 숨기되 **검색과 보관함에서 다시 찾고 복원**할 수 있어야 한다. 영구 삭제는 **보관함에서 별도 확인을 거친 경우에만** 허용하는 예외다.
**담당:** Codex(API·D1·테스트) → Claude(화면). 구현 TASK는 PR #44의 IMPL-01이다. **관련 감사:** A10.

**이 계약이 다루지 않는 것**
- 기존 AI 요청·Run·Review 기록: 보관·삭제 기능을 새로 붙이지 않는다. 정리 방식을 정할 때까지 읽기 전용으로 보존한다 → [ai-records-preservation.md](./ai-records-preservation.md)
- 학습 자료·브리핑·파일 기록, Lam 학습일지: 삭제 경로를 새로 만들지 않는다. 자료함(Task 29, 미병합)은 원래 설계대로 보관만 지원한다.

**현재 동작(`main`):** `DELETE /api/life/journal/:id`가 확인 창 하나 뒤 메모를 영구 삭제한다.

## 1. 동작 원칙

| 동작 | 어디서 | 되돌리기 | 데이터 |
|---|---|---|---|
| **보관** (기본) | 메모 목록의 "보관" 버튼 | 5초 되돌리기 토스트 + 보관함에서 복원 | `archived_at = now`. 본문·관계 그대로 |
| **복원** | 보관함·검색 결과·상세 | — | `archived_at = NULL` |
| **영구 삭제** (예외) | **보관함 안에서만**, 보관된 메모에만 | 불가 | 행 삭제 |

- 기본 목록(오늘, 메모·발자취, 날짜 브리핑 집계)은 `archived_at IS NULL`만 보여 준다.
- **검색은 보관 메모도 찾는다.** 결과에 `보관됨` 배지를 붙이고 보관되지 않은 항목 뒤에 둔다.

## 2. D1 변경 (migration 제안, append-only)

```sql
-- 번호는 임시(NNNN). 구현을 시작할 때 기준 브랜치의 마지막 migration을 확인해 정한다.
ALTER TABLE life_journal_entries ADD COLUMN archived_at TEXT;
CREATE INDEX life_journal_user_archived_idx ON life_journal_entries(user_id, archived_at, occurred_at);
```

- 기존 행은 모두 `archived_at = NULL`로 시작한다. 데이터 이전·변환은 없다.

## 3. 엔드포인트

`PATCH /api/life/journal/:id`
- 본문이 `{ "archived": true }` 또는 `{ "archived": false }`뿐이면 보관 또는 복원 → `200 { item: { id, archivedAt } }`. 이미 같은 상태면 멱등 처리.
- 보관된 메모의 내용 수정은 `409 STATE_CONFLICT`(먼저 복원).

`GET /api/life/journal/archived?cursor=` → `200 { items, nextCursor }` (보관 시각 역순)

`DELETE /api/life/journal/:id` — **동작 변경**
- 요청 본문 `{ "confirm": "PERMANENT_DELETE", "expectedArchivedAt": "<보관 시각>" }`이 필요하다.
- 보관되지 않은 메모 → `409 { code: "ARCHIVE_FIRST" }`
- `confirm` 누락·불일치 → `422 { code: "CONFIRMATION_REQUIRED" }`
- `expectedArchivedAt` 불일치(다른 곳에서 복원됨) → `409 STATE_CONFLICT`
- 성공 → `200 { ok: true, deleted: { kind: "note", id } }`

## 4. 확인 UX (영구 삭제 예외)

1. 보관함에서 메모의 ⋯ 메뉴 > "영구 삭제…"(목록에 바로 노출하지 않음)
2. 확인 대화상자: 메모 제목, "되돌릴 수 없습니다". 기본 포커스는 **취소**, 확인 버튼은 위험 색.
3. 성공 시 보관함으로 돌아가 "영구 삭제했습니다" 토스트(되돌리기 없음).

## 5. 데이터 변경 검증 조건

- migration 적용 전후에 `SELECT count(*) FROM life_journal_entries`가 같다.
- production 적용 전에 복구 가능한 D1 백업을 만들고 로컬 복원으로 확인한다(Sites D1 백업 수단은 **미확인** — 확인 전에는 적용하지 않는다).

## 6. 테스트

- 보관 → 기본 목록·오늘 집계에서 빠지고 검색·보관함에는 나온다. 복원 → 본문·관계 그대로.
- 보관 안 된 메모 DELETE → 409, 행 그대로. confirm 없는 DELETE → 422, 행 그대로.
- 다른 사용자 메모 → 404.
- Lam 학습일지·학습 자료에 DELETE 경로가 없음.
