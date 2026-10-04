# 계약 · Google Calendar 읽기 전용 연결 (P1, 제안 · 연결 전)

**사용자 결정 (2026-10-05):** Google Calendar는 **읽기 전용 연결**부터 설계한다. 일정 **생성·수정·삭제는 하지 않는다.** 실제 연동이 확인되기 전에는 화면에 **샘플** 또는 **연결 전** 상태로만 표시하고, **권한 범위, 마지막 동기화 시각, 연결 오류 상태**를 보여 준다.
**담당:** Codex. **선행:** 사용자의 OAuth 동의, Sites runtime에서 OAuth redirect와 토큰 저장을 처리할 경로 확인. 지금 `connection-status.mjs`의 `calendar`는 `not_connected`이고, 이 계약이 구현·검증되기 전에는 그대로 유지한다.

## 1. 권한 범위와 비밀

| 항목 | 값 |
|---|---|
| 요청 scope | `https://www.googleapis.com/auth/calendar.events.readonly` (+ 캘린더 선택 화면이 필요하면 `calendar.calendarlist.readonly`) |
| 요청하지 않는 scope | `calendar`, `calendar.events`(쓰기), 그 밖의 모든 쓰기 scope |
| 저장하는 필드 | 제목, 종일 여부, 시작·종료, 장소, 원본 링크, 상태 |
| 저장하지 않는 필드 | 설명(description), 참석자, 첨부, 회의 링크 |
| 토큰 보관 | refresh token은 서버 측 secret 저장소 또는 암호화된 D1 컬럼에만 둔다. 브라우저, 클라이언트 번들, 로그, 오류 메시지에 노출 금지 |
| 연결 해제 | 사용자 확인 후 토큰 폐기(revoke) + `calendar_events` 캐시 삭제 + 상태 `not_connected` |

- 쓰기 API 경로는 만들지 않는다. 서버 코드에 Calendar 쓰기 호출이 없음을 테스트로 확인한다(§6).
- 연결 화면은 "읽을 수 있는 것 / 읽지 않는 것 / 쓰지 않는 것"을 문장으로 보여 준다.

## 2. 상태 모델 (D-017 어휘에 맞춤)

| 상태 | 판정 | 화면 표시 | 다음 조치 |
|---|---|---|---|
| `not_connected` | 연동 미구현 또는 사용자 미연결 | `Calendar 연결 전` 점선 배지. 사이트 날짜(마감·복습·목표일)만 보여 줌 | "연결하기"(구현 후) / 구현 전엔 안내만 |
| `sample` (화면 전용) | 사용자가 미리보기 토글을 켬. **서버는 이 상태를 만들지 않는다** | `샘플` 배지 + 샘플 일정. 저장·집계에 포함 안 됨 | 토글 끄기 |
| `configured` | 토큰 있음, 첫 동기화 성공 전 | `설정됨 · 동기화 대기` | "지금 동기화" |
| `connected` | 마지막 동기화 성공 6시간 이내 | `연결됨 · 09:12 동기화` | — |
| `cached` (오래됨) | 마지막 성공 6–24시간 | 시계 아이콘 + `n시간 전 기준` | "다시 확인" |
| `error` | 24시간 초과, 또는 아래 오류 | 빨간 배지 + 원인 문장 | 원인별(§3) |

## 3. 오류 원인과 복구

| `failure` | 원인 | 사용자 문장 | 조치 |
|---|---|---|---|
| `token_revoked` | Google 계정에서 권한 철회, refresh 실패 | "Google에서 권한이 해제되었습니다." | 다시 연결 |
| `permission_error` | 선택한 캘린더 접근 불가(403) | "선택한 캘린더를 읽을 권한이 없습니다." | 캘린더 다시 선택 |
| `rate_limited` | 429 | "요청이 많아 잠시 멈췄습니다." | 몇 분 뒤 다시 확인(자동 재시도 없음) |
| `timeout` / `upstream_error` | 네트워크·5xx | "Google Calendar에 연결하지 못했습니다." | 다시 확인 |
| `sync_token_expired` | 410 Gone | 사용자에게 오류로 보이지 않음 | 서버가 전체 재동기화 |

`token_revoked`이면 기존 캐시 일정은 **표시하지 않는다**(권한이 철회된 데이터를 계속 보여 주지 않음). 그 밖의 오류에서는 24시간 이내 캐시를 `n시간 전 기준`으로 보여 준다.

## 4. D1 (migration 제안)

```sql
CREATE TABLE calendar_connection (
  user_id TEXT PRIMARY KEY,
  scopes TEXT NOT NULL,             -- 실제로 승인된 scope 목록(JSON)
  calendar_ids TEXT NOT NULL,       -- 사용자가 고른 캘린더(JSON)
  sync_token TEXT,
  connected_at TEXT NOT NULL,
  last_attempt_at TEXT, last_success_at TEXT,
  failure TEXT,                     -- §3 코드
  revoked_at TEXT
);
CREATE TABLE calendar_events (
  user_id TEXT NOT NULL,
  calendar_id TEXT NOT NULL,
  event_id TEXT NOT NULL,           -- 원본 식별자
  title TEXT NOT NULL,
  all_day INTEGER NOT NULL,
  start_date TEXT, end_date TEXT,   -- 종일: YYYY-MM-DD (end 배타)
  start_at TEXT, end_at TEXT,       -- 시간 지정: ISO UTC
  location TEXT,
  html_link TEXT,
  status TEXT NOT NULL,             -- confirmed | tentative | cancelled
  source_updated_at TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  PRIMARY KEY (user_id, calendar_id, event_id)
);
CREATE INDEX calendar_events_user_start_idx ON calendar_events(user_id, start_date, start_at);
```

- 기본키 upsert로 반복 동기화에도 중복이 생기지 않는다. `cancelled`는 화면에서 숨긴다.
- 보존 범위: 오늘 −30일 ~ +60일.
- 토큰 컬럼은 이 표에 두지 않는다(secret 저장소 또는 별도 암호화 컬럼, 구현 TASK에서 결정).

## 5. 엔드포인트

`GET /api/calendar/status`

```json
{
  "state": "connected",
  "scopes": ["https://www.googleapis.com/auth/calendar.events.readonly"],
  "calendars": [{ "id": "primary", "name": "기본 캘린더" }],
  "lastSuccessAt": "2026-10-05T00:12:00Z",
  "lastAttemptAt": "2026-10-05T00:12:00Z",
  "failure": null,
  "writeAccess": false
}
```
- 연결 전: `{ "state": "not_connected", "scopes": [], "lastSuccessAt": null, "failure": null, "writeAccess": false }`.
- `writeAccess`는 항상 `false`다. 화면은 이 값을 "쓰기 권한 없음"으로 표시한다.

`GET /api/calendar/events?from=YYYY-MM-DD&to=YYYY-MM-DD` (최대 62일)
→ `{ connection: <status 요약>, events: [...] }`. 연결 전에는 `events: []`. **샘플 일정을 돌려주지 않는다.**

`POST /api/calendar/sync` — 수동 동기화. 같은 사용자의 30초 내 중복 요청은 진행 중인 결과를 공유한다. 예약 동기화(cron)는 Sites 지원이 확인되기 전까지 만들지 않고, 화면에는 "수동 동기화"라고만 쓴다.

`GET /api/calendar/connect` → Google 동의 화면으로 redirect(state·PKCE 포함). `GET /api/calendar/callback` → 승인된 scope가 읽기 전용인지 확인한 뒤 저장한다. 쓰기 scope가 섞여 오면 저장하지 않고 `error`로 처리한다.

`POST /api/calendar/disconnect` — `{ "confirm": true }` → revoke, 캐시 삭제, `not_connected`.

## 6. 테스트

- 같은 이벤트를 두 번 동기화해도 행이 1개다.
- 종일 이벤트의 배타적 end 처리(10/5 하루 = `2026-10-05`~`2026-10-06`).
- `token_revoked` → `error`, 캐시 미표시, 다음 조치 문구.
- 6시간·24시간 경계에서 `connected → cached → error`.
- 응답·로그에 토큰이 없다. `writeAccess`는 항상 false.
- 서버 코드에 `POST/PUT/PATCH/DELETE https://www.googleapis.com/calendar/` 호출이 없다(정적 검사).
- 연결 전 상태에서 `today.agenda`에 `source: "calendar"` 항목이 0개다.
