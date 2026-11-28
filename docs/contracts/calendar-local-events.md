# 앱 일정 (Google 없이 쓰는 캘린더)

> 상태: **구현됨, 배포 전.** 2026-11-28 사용자 요청("구글캘린더 없이도 기능은 바로 사용할 수 있게"). D1 migration
> `0039_calendar_local_events`가 필요하다. 원격 적용은 사용자 승인 후 별도 ops 작업으로만 하고, 배포 게이트의 migration 검토
> 기록(`scripts/mobile-deploy-migrations.json`)은 Codex 또는 사용자가 남긴다.

## 목적

Google 캘린더를 연결하지 않은 사람도 캘린더와 홈의 오늘 일정에서 바로 일정을 추가·수정·삭제한다. 일정은 이 앱의 D1에만
저장되고 Google로 보내지 않는다. Google을 연결하면 새 일정은 지금처럼 Google에 저장되고, 앱 일정은 그대로 함께 보인다(옮기기 없음).

## 저장

| 테이블 | 키 | 내용 |
|---|---|---|
| `calendar_local_events` | (`user_id`, `id`) | 제목, 종일 여부, `start_at`/`end_at`(Google 이벤트 형식: 종일은 `YYYY-MM-DD`·끝 날짜 제외, 시간은 `+09:00` ISO), 덮는 KST 날짜 `first_date`/`last_date`, `version` |
| `calendar_local_event_mutations` | (`user_id`, `op_id`) | 쓰기 요청 해시와 첫 응답. 같은 `opId` 재시도는 첫 응답을 그대로 돌려준다 |

롤백: `db/rollback/0039_calendar_local_events.sql`(두 테이블 삭제). 다른 테이블은 바꾸지 않는다.

## API (`lib/calendar/local-events-api.mjs`, `app/api/calendar/local/[[...path]]`, `worker/private-api.mjs`)

모든 요청은 로그인한 사용자의 행만 읽고 쓴다. 쓰기는 같은 출처만(`origin`/`sec-fetch-site` 검사).

| 요청 | 본문 | 응답 |
|---|---|---|
| `GET /api/calendar/local/events?from&to` | — (`to` 제외, 최대 92일) | `{ ok, events: GoogleEvent[] }` |
| `POST /api/calendar/local/events` | `{ opId, eventId, title, allDay, start, end, timeZone? }` | `{ ok, event }` |
| `PATCH /api/calendar/local/events/:id` | `{ opId, etag, changes: { title?, allDay?, start?, end? } }` (시간 셋은 함께) | `{ ok, event }` |
| `DELETE /api/calendar/local/events/:id` | `{ opId, etag }` | `{ ok, deleted }` |

- 응답 일정은 Google 이벤트와 같은 모양이고 `calendarId: "local"`, `etag = version`, `source: "local"`.
- `eventId`는 편집기가 만드는 base32hex(`[a-v0-9]{5,64}`). 제목 1–300자. 기간 최대 366일. 사용자당 최대 5,000개.
- 오류 코드: `invalid_contract`(400), `unauthenticated`(401), `origin_rejected`(403), `event_gone`(404), `event_conflict`·`mutation_conflict`·`event_limit`(409), `storage_unavailable`(503).
- 낡은 `etag`는 덮어쓰지 않는다(409). 경쟁하는 쓰기는 배치 안의 조건 가드로 막는다.

## 화면

- 캘린더: 앱 일정과 Google 일정을 한 달 화면에 함께 그린다. Google이 연결되지 않았으면 경고 배지 대신 조용한 "Google 캘린더 연결" 링크만(서버에 Google이 없으면 아무것도 없음). `+`는 항상 편집기를 연다.
- 홈 오늘 일정: 어제·오늘·내일의 앱 일정을 함께 보여 주고, `+`·수정·삭제가 Google 연결 없이 동작한다. 완료 체크는 기존 `calendar_event_checks`(`calendarId = "local"`)를 쓴다.
- 새 일정 저장 위치: Google이 일정을 추가할 수 있으면 Google, 아니면 앱. 기존 일정은 저장된 곳에서 수정·삭제한다.
