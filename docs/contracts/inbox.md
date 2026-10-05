# 계약 · 빠른 수집과 분류 (P1, 제안)

**목적:** 어느 화면에서든 3초 안에 생각·링크·자료를 넣고, 나중에 한 번의 동작으로 알맞은 원장(단계·학습지·자료·메모)으로 옮긴다.
**담당:** Codex → Claude. **선행:** `projects-steps.md`. **D1 변경:** 신규 테이블.

## 1. D1 (migration 번호 임시 — 구현 시작 시 확정)

```sql
CREATE TABLE inbox_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  client_id TEXT,
  body TEXT NOT NULL,              -- ≤5000, 원문 그대로
  url TEXT,                        -- ≤2000, http(s)만
  captured_at TEXT NOT NULL,
  status TEXT NOT NULL,            -- new | triaged | archived
  triaged_kind TEXT,               -- step | study_sheet | material | note
  triaged_id TEXT,
  triaged_at TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX inbox_user_status_idx ON inbox_items(user_id, status, captured_at);
CREATE UNIQUE INDEX inbox_client_idx ON inbox_items(user_id, client_id) WHERE client_id IS NOT NULL;
```

## 2. 엔드포인트

`POST /api/inbox` — `{ clientId, body, url? }` → `201 { item }`
- `url`이 이미 `library_items`에 있으면(같은 dedupe 규칙) 저장은 하되 `hint: { duplicateMaterialId }`를 함께 준다. 수집은 막지 않는다.

`GET /api/inbox?status=new&cursor=` → `{ items, nextCursor, counts: { new } }`

`POST /api/inbox/:id/triage` — 한 batch에서 대상 생성 + 수집 항목 `triaged` 전환

```json
{ "expectedStatus": "new", "to": "step", "projectId": "p_…", "title": "[단계 제목]", "dueOn": null, "makeNext": false }
{ "expectedStatus": "new", "to": "study_sheet", "title": "…", "topic": "CVD", "receivedOn": "2026-10-05" }
{ "expectedStatus": "new", "to": "material", "kind": "research", "title": "…", "projectId": "p_…" }
{ "expectedStatus": "new", "to": "note", "title": "…", "occurredAt": "2026-10-05", "projectId": "p_…" }
{ "expectedStatus": "new", "to": "archive" }
```
→ `200 { item: { status, triagedKind, triagedId }, target: { kind, id, href } }`

- 수집 본문은 대상의 원문으로 복사된다(`material.body`, `note.body`, `step.note`). 수집 항목 자체도 보존한다.
- `to: material | study_sheet`에서 dedupe 충돌이 나면 `409 DUPLICATE { duplicateId }`를 돌려주고 수집 항목은 `new`로 둔다.
- `expectedStatus` 불일치(다른 기기에서 이미 분류) → `409 STATE_CONFLICT { current }`.
- `to: "calendar"`는 없다. 분류만으로 Google Calendar에 쓰지 않는다. 일정성 항목은 `dueOn`이 있는 단계로 저장하거나, (Calendar 연결 후) 일정 편집 시트를 미리 채워 열고 사용자가 **저장**을 눌러야 생성된다(calendar.md §5-1). 이 경우 수집 항목은 생성 성공 응답을 받은 뒤에 `triaged`로 바꾼다.

`PATCH /api/inbox/:id` — `{ archived: false }`로 보관 해제(되돌리기).

## 3. 화면 상태

| 상황 | 화면 |
|---|---|
| 네트워크 실패 | 시트 입력 유지 + "다시 시도". (선택) 브라우저 임시 보관을 쓰면 **이 기기에만 저장됨**을 표시 |
| 분류 중 대상 생성 실패 | 수집 항목은 `new`로 남고 행에 오류 표시 |
| 미분류 0 | E0 문구 |

## 4. 테스트

- triage는 원자적이다: 대상 INSERT 실패 시 수집 항목이 바뀌지 않는다.
- 같은 항목을 동시에 두 번 분류 → 하나만 성공, 다른 하나는 409.
- clientId 멱등.
