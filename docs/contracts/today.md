# 계약 · 오늘 집계 (P0, 제안)

**목적:** `오늘` 화면에 필요한 모든 블록을 한 번에, 블록별로 실패를 격리해 돌려준다. 현재 `app/page.tsx`가 store 4개를 직접 호출하는 구조를 대체하거나, 같은 함수(`buildToday`)를 서버 컴포넌트에서 직접 호출해도 된다(HTTP route는 클라이언트 새로고침용).
**담당:** Codex. **선행:** `projects-steps.md`, (선택) `learning.md`, `inbox.md`.
**D1 변경:** 없음. **외부 호출:** 없음.

## `GET /api/today?date=YYYY-MM-DD`

`date`를 생략하면 KST 오늘. 범위는 오늘 ±7일만 허용한다(`422`).

```json
{
  "date": "2026-10-05",
  "generatedAt": "2026-10-04T23:05:12Z",
  "attention": {
    "status": "ok",
    "items": [
      { "kind": "overdue", "count": 1, "label": "지연 1건", "href": "/?focus=due" },
      { "kind": "connection", "service": "gmail", "state": "not_connected", "label": "Gmail 연결 전", "href": "/settings/connections" },
      { "kind": "inbox", "count": 3, "label": "수집함 미분류 3", "href": "/inbox" }
    ]
  },
  "agenda": {
    "status": "ok",
    "connection": { "service": "calendar", "state": "not_connected", "lastSyncedAt": null },
    "items": [
      { "kind": "step_due", "id": "s_…", "title": "…", "allDay": true, "projectId": "p_…", "track": "straw", "source": "site" },
      { "kind": "review_due", "id": "e_…", "title": "ALD 자기제한 반응", "allDay": true, "source": "site" },
      { "kind": "goal_target", "id": "g_…", "title": "…", "allDay": true, "source": "site" }
    ]
  },
  "due": {
    "status": "ok",
    "overdue": [{ "stepId": "s_…", "title": "…", "projectId": "p_…", "track": "straw", "dueOn": "2026-10-03", "daysLate": 2 }],
    "today": [],
    "tomorrow": []
  },
  "nextSteps": {
    "status": "ok",
    "items": [
      { "projectId": "p_…", "projectTitle": "Lam 적응", "track": "lam", "nextStep": { "id": "s_…", "title": "…", "status": "todo", "dueOn": null }, "idleDays": 1 },
      { "projectId": "p_…", "projectTitle": "YONGJU OS", "track": "os", "nextStep": null, "idleDays": 9 }
    ]
  },
  "learning": { "status": "ok", "reviewDue": 2, "unansweredSheets": 1, "href": "/learn" },
  "reading": {
    "status": "ok",
    "briefingToday": { "id": "l_…", "title": "…", "receivedOn": "2026-10-05" },
    "unread": 2
  }
}
```

## 블록 단위 실패 격리

각 블록은 `status: "ok" | "error" | "unavailable"`을 가진다. 블록 하나의 쿼리가 실패해도 응답은 **200**이고, 그 블록만 `{"status":"error","code":"STORAGE_UNAVAILABLE"}`로 내려간다. `env.DB` 자체가 없을 때만 `503`이다. `learning`·`inbox` 계약이 아직 구현 전이면 해당 블록은 `unavailable`.

| 블록 | 소스 | 비어 있을 때 화면 |
|---|---|---|
| attention | 지연 수, `buildConnectionStatuses()` 중 `attention`, 수집함 미분류 수 | 띠 숨김 |
| agenda | 사이트 날짜(단계 마감, 복습일, 목표일) + Calendar(연결 후) | "오늘 일정 없음" 1줄 + NC 배지 |
| due | `project_steps` 중 미완료이고 `due_on <= date + 1` | "마감 없음" 1줄 |
| nextSteps | 진행 중이고 보관되지 않은 프로젝트, 정렬은 `projects-steps.md`와 동일 | 프로젝트 0개 → E0 시작 카드 |
| learning | `learning.md` 복습 큐 수, 답변 없는 학습지 수 | 둘 다 0이면 1줄 |
| reading | `library_items` 중 `kind = briefing`이고 `received_on = date`인 최신 1건, 안 읽음 수 | 브리핑 없으면 숨김 |

## 규칙

- **샘플 데이터를 응답에 섞지 않는다.** 샘플 미리보기는 클라이언트 전용 fixture로만 만들고, 화면에 `샘플` 배지를 단다.
- Calendar가 `not_connected`일 때 `agenda.items`는 사이트 항목만 담는다. 가짜 일정을 만들지 않는다.
- 연결 후에는 `source: "calendar"` 항목(시간·종료 시각·종일 구분, 원래 시간대)과 `source: "site"` 항목을 함께 담되, 화면은 두 출처를 모양과 라벨로 구분한다(calendar.md §4).
- `idleDays >= 7`이면 화면은 프로젝트에 "멈춤" 표시를 한다(서버는 숫자만 준다).
- 캐시: `Cache-Control: no-store`.

## 테스트

- 블록 하나의 store가 throw → 나머지 블록 정상, 해당 블록 `error`.
- 다른 사용자 데이터 미포함.
- KST 경계(UTC 15:00 전후)에서 `date`가 바르게 계산된다.
- Calendar `not_connected`일 때 agenda에 `source: "calendar"` 항목이 0개.
