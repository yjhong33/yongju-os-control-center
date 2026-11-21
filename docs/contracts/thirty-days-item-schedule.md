# 계약 · 30 Days 할 일 — 요일별 대상 (구현 · 원격 D1 적용 · 배포 완료)

**요청 (2026-11-21, 사용자):** 요일마다 지키려는 기본 항목이 다르다. 예: "06:45 기상"은 평일만, 주말은 대상이 아님. 요일별
기본값을 사용자가 정할 수 있어야 한다.
**담당:** 사용자 지시(2026-11-21 "너가 직접 해줘")로 Claude Code가 D1·API·집계·UI를 함께 구현했다. **원격 D1 migration은 사용자 승인 후 별도 작업으로 적용**한다
(`docs/MOBILE_DEPLOY.md`: 배포 workflow는 migration이 원격과 다르면 중단한다).
**현재:** 항목은 매일 대상이다(`lib/personal-os/thirty-days.mjs`의 `target(row, day)` = 생성일 ≤ day < 보관일). 달성률·연속
기록·항목별 기록(`missed`)이 서버에서 계산되므로, 화면에서만 숨기면 주말의 "기상"이 미완료로 집계된다.

## 1. 의미

- 항목마다 **대상 요일**(월–일 중 1개 이상)을 둔다. 기본값은 매일(기존 항목 모두 매일 → 기존 기록·집계 불변).
- 대상이 아닌 날: 그날 목록에 나오지 않고, 체크할 수 없고, 달성률·연속 기록의 분모에서 빠지고, 항목별 기록은 `na`(대상 아님).
- **요일 변경은 바꾼 날부터 적용**한다. 지난 날의 대상 여부는 그때의 설정으로 남는다(과거 달성률이 바뀌지 않음).
  같은 날 여러 번 바꾸면 마지막 값이 그날부터 적용된다.
- 대상 요일이 하루도 없는 항목은 만들 수 없다(422). 보관(삭제)·복원은 기존과 같다; 복원된 항목은 보관 전 요일 설정을 이어간다.

## 2. D1 (additive, migration 번호는 구현 시작 시 확정)

```sql
CREATE TABLE personal_os_day_item_schedules (
  user_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  effective_from TEXT NOT NULL,          -- YYYY-MM-DD (KST), 이 날부터 적용
  weekdays INTEGER NOT NULL,             -- 비트마스크: 월=1, 화=2, 수=4, 목=8, 금=16, 토=32, 일=64 (1–127)
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, item_id, effective_from),
  FOREIGN KEY (user_id, item_id) REFERENCES personal_os_day_items(user_id, id),
  CHECK (weekdays BETWEEN 1 AND 127)
);
```

- 행이 없는 항목 = 매일(127). 기존 데이터는 변경하지 않는다(backfill 없음).
- 날짜 d의 요일 설정 = `effective_from ≤ d`인 행 중 가장 최근 것, 없으면 127.
- `target(row, d)` = 기존 조건 **AND** (그날 요일 비트가 켜져 있음).

## 3. API (`/api/life/30days/...`, 기존 인증·`clientMutationId` 멱등 규칙 그대로)

| 변경 | 내용 |
|---|---|
| `POST projects/:id/items` | 선택 필드 `weekdays`(1–127 정수, 생략 시 127). 생성일에 스케줄 행을 함께 쓴다(127이면 생략 가능) |
| `PATCH items/:id` | 선택 필드 `weekdays`. 오늘(KST)을 `effective_from`으로 upsert. 다른 필드와 함께 보내도 된다 |
| `GET projects/:id/day` | `items[].weekdays`(선택한 날짜 기준 값) 추가. 목록·`calendar[].rate`·`summary`·`history[].days`는 §1 규칙으로 계산 |
| `PUT items/:id/checks/:date` | 대상이 아닌 날이면 기존과 같이 `404 not_found`(대상 아님) |
| 오류 | `weekdays`가 정수 1–127이 아니면 `422 invalid_input` |

응답 예 (`GET .../day?date=2026-11-22`, 일요일):

```json
{ "items": [ { "id": "…", "label": "기상 직후 물", "sortOrder": 1, "done": false, "weekdays": 127 } ],
  "history": [ { "itemId": "…", "label": "06:45 기상", "days": ["done","done","missed","na"] } ] }
```

"06:45 기상"(weekdays=31, 월–금)은 일요일 `items`에 없고, 그날 `history`는 `na`, 그날 달성률 분모에서 빠진다.

## 4. 화면 (Claude, 백엔드 배포 후)

- 편집 모드의 각 항목에 요일 칩 7개(월–일, 토글). 빠른 선택: 매일 · 평일 · 주말. 저장 즉시 PATCH, 실패 시 되돌림.
- 추가할 때도 같은 칩(기본 매일). 홈 빠른 추가는 매일로 만든다.
- 체크 화면에서 오늘 대상이 아닌 항목은 숨기고, 편집 모드에서는 "주말 제외" 같은 요약을 작게 보여 준다.
- 인사이트의 항목별 기록 점은 `na`를 지금처럼 비워서 보여 준다(새 상태 없음).

## 5. 테스트 (Codex)

- 기존 항목(스케줄 행 없음) → 응답·집계가 변경 전과 바이트 단위로 같다.
- 월–금 항목: 토·일 목록 제외, 체크 404, 달성률 분모 제외, history `na`, 연속 기록이 주말에 끊기지 않음.
- 오늘 요일 변경 → 어제 이전의 rate/history 불변, 오늘부터 반영. 같은 날 두 번 변경 → 마지막 값.
- `weekdays` 0, 128, 실수, 문자열 → 422. 멱등 재전송 → 같은 결과, 행 1개.
- 보관 후 복원 → 요일 설정 유지. 다른 사용자 항목 → 404.

## 6. 같이 반영된 것 (프론트, 이미 구현)

중복 이름 방지 — "독서하기 / 책 읽기 / 독서 20분"을 한 항목으로: 추가할 때 예전 항목(복원 → 기록 이어짐)과 흔한 습관을
골라서 추가하고, 비슷한 이름을 쓰면 먼저 안내한다(`lib/personal-os/item-match.mjs`). 서버 변경 없음.

## 7. 구현 기록 (2026-11-21)

- migration `drizzle/0035_thirty_days_item_schedules.sql` (additive: 새 테이블 1개, 기존 테이블·행 변경 없음). §2의 `CHECK`는 넣지 않고
  API에서 1–127 정수만 받는다.
- `lib/personal-os/thirty-days.mjs`: `listed()`(목록에 있음) / `target()`(그날 요일에 집계됨) 분리. 응답에 `items[].weekdays`,
  `listItems[]`(`scheduled` 포함) 추가. 연속 기록은 아무것도 대상이 아닌 날을 건너뛴다(끊지 않음). 체크 해제는 목록에만 있으면 허용.
- 화면: 편집 목록에 요일 버튼(매일/평일/주말/월·수·금) → 월–일 토글 + 빠른 선택. 체크 화면은 오늘 대상만, "쉬는 요일" 한 줄.
  항목별 기록·인사이트는 쉬는 항목도 목록에 있는 항목으로 본다.
- 테스트: `tests/thirty-days-weekdays.test.mjs`(4), `tests/thirty-days-weekdays.browser.mjs`. 기존 golden 응답은 추가 필드를
  제외하면 바이트 단위로 같다(`tests/thirty-days-read.test.mjs`).

## 8. 원격 적용과 배포 (2026-11-21)

- 사용자 승인("승인", "허용하고 권한 부여할게") 후 `ops/d1-apply-0035`의 1회용 job(run 44914704776)이 원격 이력을 읽기 전용
  토큰으로 확인(35개 적용)하고 0035만 적용, 적용 후 원격 이력이 소스와 정확히 일치함을 확인했다.
- 이어서 `codex/mobile-deploy`(3bce587) 배포 run 44914901235 성공(테스트·빌드·migration 일치 확인·Worker 활성화·비공개 접근 확인).
- 1회용 job은 배포 브랜치에 포함하지 않았다(작업 브랜치에도 없음). `ops/d1-apply-0035` 브랜치는 그 브랜치 push에만 반응한다.

## 9. 적용 시작일 변경 (2026-11-22, 사용자 보고: "토·일이 Weekend인데 일요일만 Weekend로 되어 있음")

- 일요일에 Weekend로 바꾸면 토요일(어제, 아직 수정 가능한 기록)은 예전 규칙(매일)으로 남았다. 이제 요일 변경은 **어제부터** 적용한다
  (`effective_from = 오늘 − 1일`). 그 이전 날짜는 바뀌지 않는다. 어제 이후의 기존 행은 지우고 어제 행으로 대체한다.
- 같은 규칙을 다시 보내도 어제 규칙이 다르거나 오늘 행이 있으면 다시 쓴다(예전 방식으로 저장된 데이터 정리용).
- 관리 화면은 어제 기록의 요일 설정이 지금과 다르면 "어제 기록에도 적용" 버튼을 보여 준다.
- 테스트: `tests/thirty-days-weekdays.test.mjs`(5), `tests/thirty-days-manage.browser.mjs`.
