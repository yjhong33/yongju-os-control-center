# 계약 · 학습 세션 (P1, 제안)

**목적:** 학습지(`library_items.kind = learning_sheet`)와 내 답변(`lam_journal_entries`)을 잇고, 복습 완료를 기록해 "복습 대기"가 실제로 줄게 한다(감사 A4, A5).
**담당:** Codex → Claude. **D1 변경:** 컬럼 추가 + 신규 테이블. **외부 호출:** 없음.

## 1. D1 변경 (migration 번호 임시 — 구현 시작 시 확정)

```sql
ALTER TABLE lam_journal_entries ADD COLUMN library_item_id TEXT;   -- 연결된 학습지(선택)
ALTER TABLE lam_journal_entries ADD COLUMN updated_at TEXT;        -- 수정 지원
ALTER TABLE lam_journal_entries ADD COLUMN archived_at TEXT;
ALTER TABLE lam_journal_entries ADD COLUMN client_id TEXT;
CREATE UNIQUE INDEX lam_journal_client_idx ON lam_journal_entries(user_id, client_id) WHERE client_id IS NOT NULL;
CREATE INDEX lam_journal_user_review_idx ON lam_journal_entries(user_id, review_date);

CREATE TABLE lam_reviews (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  entry_id TEXT NOT NULL,
  reviewed_on TEXT NOT NULL,          -- YYYY-MM-DD (KST)
  understanding INTEGER,              -- 1–5
  next_review_date TEXT,              -- 다음 복습일(없으면 종료)
  note TEXT,                          -- ≤1000
  created_at TEXT NOT NULL
);
CREATE INDEX lam_reviews_user_entry_idx ON lam_reviews(user_id, entry_id, reviewed_on);
CREATE UNIQUE INDEX lam_reviews_one_per_day_idx ON lam_reviews(user_id, entry_id, reviewed_on);
```

- **세션 = `lam_journal_entries` 한 행**이다. 새 세션 테이블을 만들지 않는다. 학습지만 있고 답변이 아직 없는 상태는 "이어 보기"로 계산한다(아래 §2).
- 복습 완료 시 `lam_reviews` 행을 추가하고, 같은 batch에서 entry의 `review_date`를 `next_review_date`로 바꾼다. 복습 이력은 지우지 않는다.
- 기존 entry는 `library_item_id = NULL`로 남는다(이전 데이터 변경 없음).

## 2. 엔드포인트

`GET /api/learn/overview`

```json
{
  "reviewDue": [{ "entryId": "e_…", "topic": "ALD 자기제한 반응", "reviewDate": "2026-10-05", "daysLate": 0, "understanding": 3 }],
  "unansweredSheets": [{ "libraryItemId": "l_…", "title": "CVD Day 4 — 표면 반응", "receivedOn": "2026-10-05", "topic": "CVD" }],
  "topics": [{ "topic": "CVD", "sessions": 6, "lastStudiedOn": "2026-10-04" }],
  "recent": { "items": [], "nextCursor": null }
}
```

- `reviewDue`: `review_date <= today AND archived_at IS NULL`. **복습 완료하면 `review_date`가 바뀌므로 여기서 빠진다.**
- `unansweredSheets`: `kind = learning_sheet`, 보관되지 않음, 이 학습지를 `library_item_id`로 가리키는 entry가 없음.
- `topics`: entry `topic`과 학습지 `topic`의 합집합. 진도율(%)은 계산하지 않는다.
- `recent`: `history.md`의 커서 규칙을 따른다.

`GET /api/learn/sessions/:entryId` → entry + 연결 학습지(제목, 원문 앞 4000자, `sourceRef`) + `reviews[]`.

`POST /api/lam-journal` (기존 확장) — 기존 필드 + `libraryItemId?`, `clientId?`. 학습지 소유 검증 실패는 `422 INVALID_RELATION`.

`PATCH /api/lam-journal/:id` — 답변, 퀴즈, 이해도, 오답, 어려운 점, `reviewDate`, `nextDepth`, `libraryItemId`, `archived` 수정. `expectedUpdatedAt` 필수(기존 행은 `updated_at`이 NULL이므로 `created_at`과 비교).

`POST /api/lam-journal/:id/reviews`

```json
{ "clientId": "uuid", "understanding": 4, "nextReviewDate": "2026-10-12", "note": "[짧은 메모]" }
```
→ `201 { review, entry: { reviewDate } }`. `nextReviewDate: null`이면 복습을 종료한다.

## 3. 상태 · 오류

| 상황 | 응답 | 화면 |
|---|---|---|
| 이미 같은 날 복습 완료 | `409 DUPLICATE { duplicateId }` | "오늘 이미 복습했습니다" |
| 학습지가 보관됨 | 연결은 허용, 세션에 "보관된 학습지" 표시 | — |
| 원문 없이 링크만 있는 학습지 | 세션에 원문 대신 "원본 열기" | — |

## 4. 테스트

- 복습 완료 후 `reviewDue`에서 빠짐(감사 A4 회귀 방지).
- 답변을 저장하면 학습지가 `unansweredSheets`에서 빠짐.
- 다른 사용자 학습지 연결 → 422.
- 기존 entry(연결 없음) 조회 정상.
