# 계약 · Google Calendar 연동 — 조회·생성·수정·삭제 (P1, 제안 · 연결 전)

**사용자 결정 (2026-10-05, 정정):** Google Calendar는 **OAuth 동의를 받은 뒤 실제 일정을 조회·생성·수정·삭제**할 수 있게 설계한다(앞서 적었던 "읽기 전용"을 대체). ChatGPT·Gemini·Claude 같은 **생성형 AI 모델 API 호출은 계속 제외**한다.
**담당:** Codex(OAuth·API·D1·테스트) → Claude Code(일정 화면·확인 UX). 구현 TASK는 PR #44의 IMPL-05다.
**현재 상태:** `main`에 Calendar 코드는 없다. 이 계약이 구현·검증되기 전에는 모든 화면에서 `연결 전`(또는 사용자가 켠 `샘플` 미리보기)으로만 표시한다.

## 1. 권한 범위 (최소 권한)

| 항목 | 값 |
|---|---|
| **요청 scope (1단계)** | `https://www.googleapis.com/auth/calendar.events.owned` — "사용자가 소유한 Google 캘린더의 일정을 보고, 만들고, 바꾸고, 지우기" ([Google 문서](https://developers.google.com/workspace/calendar/api/auth)) |
| 대상 캘린더 (1단계) | 사용자의 **기본(primary) 캘린더만**. 그래서 캘린더 목록 scope(`calendar.calendarlist.readonly`)는 요청하지 않는다 |
| 요청하지 않는 scope | `calendar`(캘린더 자체·공유 설정까지), `calendar.events`(공유받은 캘린더 포함 모든 캘린더의 일정), Gmail·Drive 등 다른 서비스 |
| 저장하는 일정 필드 | 제목, 설명(사이트에서 수정할 때 필요), 장소, 시작·종료, 종일 여부, 시간대, 반복 규칙, 반복 원본 id, 참석자(이메일·이름·응답 상태), 주최자 여부, 원본 링크, `etag`, 상태 |
| 저장하지 않는 것 | 첨부, 회의 링크 토큰, 다른 사람 캘린더의 정보 |
| 확인 필요(미확인) | ① Google Cloud 프로젝트가 "Testing" 게시 상태면 refresh token이 **7일 뒤 만료**된다(그때마다 다시 연결 필요). 계속 쓰려면 앱을 게시하고 민감 scope 검증을 받아야 할 수 있다. ② `sendUpdates`를 생략했을 때의 기본 동작 — 이 계약은 **항상 명시적으로 보낸다** |

### 소유하지 않은 캘린더(공유 캘린더 등)를 지원하려면 — 별도 제안, 지금은 하지 않음

- 필요한 권한: `calendar.events`(+ 목록용 `calendar.calendarlist.readonly`). 공유받은 캘린더의 일정을 수정·삭제할 수 있게 된다.
- 영향: 다른 사람이 함께 보는 캘린더의 일정이 바뀌거나 사라질 수 있고, 그 캘린더의 구독자 모두에게 변경이 보인다.
- 사용자가 별도로 승인하기 전에는 scope를 넓히지 않는다. 넓힐 때는 이 표와 동의 화면 설명을 먼저 고친다.

## 2. 연결·토큰·철회 흐름

1. **연결 전 설명 화면(사이트 안):** 무엇을 할 수 있는지(소유한 기본 캘린더의 일정 조회·생성·수정·삭제), 무엇을 하지 않는지(공유 캘린더·다른 서비스·AI 호출 없음), 저장할 때만 Google에 쓰고 삭제는 확인을 거친다는 점, 연결 해제 방법을 보여 준다. [Google로 계속]을 눌러야 이동한다.
2. `GET /api/calendar/connect` → Google 동의 화면으로 redirect. `state`(CSRF)와 PKCE, `access_type=offline`, `prompt=consent`, `include_granted_scopes=false`.
3. `GET /api/calendar/callback` → code 교환 → **실제로 승인된 scope를 확인**한다. `calendar.events.owned`가 없으면 저장하지 않고 `error(scope_missing)`. 요청하지 않은 더 넓은 scope가 섞여 와도 저장하지 않는다.
4. **토큰 저장:** refresh token은 서버 secret 키로 암호화해 D1 `calendar_connection.refresh_token_enc`에 둔다(키는 Sites secret). access token은 저장하지 않고 요청마다 갱신한다. 토큰은 응답·로그·오류 메시지·브라우저에 절대 내보내지 않는다.
5. **연결 해제(사용자):** 확인 대화상자 → Google revoke 엔드포인트 호출 → 암호화 토큰 삭제 → `calendar_events` 캐시 삭제 → 상태 `not_connected`. revoke 호출이 실패해도 로컬 토큰은 지우고, "Google 계정 설정에서도 앱 접근을 제거해 주세요" 안내를 남긴다.
6. **철회·만료 감지:** refresh가 `invalid_grant`면 상태 `error(token_revoked)`. 이후 쓰기 요청은 모두 `401 CALENDAR_AUTH_EXPIRED`로 막고, 캐시 일정은 숨긴다. 다시 연결하면 처음부터 동기화한다.

## 3. 상태 모델 (D-017 어휘)

| 상태 | 판정 | 화면 |
|---|---|---|
| `not_connected` | 구현 전 또는 사용자가 연결하지 않음 | `Calendar 연결 전` 점선 배지. 사이트 날짜만 표시. 일정 만들기 버튼 없음 |
| `sample` (화면 전용) | 사용자가 미리보기 토글을 켬. 서버는 만들지 않음 | `샘플` 배지. 저장·수정·삭제 버튼 비활성, 집계 제외 |
| `configured` | 토큰 저장, 첫 동기화 전 | `설정됨 · 동기화 대기` |
| `connected` | 마지막 동기화 6시간 이내 | `연결됨 · 09:12 동기화` |
| `cached` (오래됨) | 마지막 동기화 6–24시간 | `n시간 전 기준`. **쓰기는 허용**하되 저장 직전에 해당 일정을 Google에서 다시 읽어 `etag`를 확인한다 |
| `error` | 24시간 초과, 토큰 철회, scope 부족, 반복 실패 | 원인 문장 + 다시 연결/다시 확인. 쓰기 차단 |

## 4. 일정 표시 규칙

- **시간대:** 기본 `Asia/Seoul`. 일정의 `timeZone`이 다르면 KST로 변환해 보여 주고 원래 시간대를 작은 글자로 함께 표시한다.
- **종일 vs 시간 지정:** 종일 일정은 `start.date`/`end.date`(종료일 **배타**: 10/5 하루 = `2026-10-05`~`2026-10-06`)를 쓰고, 화면에서는 "10월 5일 종일"로 보여 준다. 시간 지정 일정은 `dateTime` + 종료 시각을 반드시 보여 준다. 여러 날 종일 일정은 "10/5–10/7"처럼 마지막 날을 포함해 표기한다.
- **출처 구분:** Google Calendar 일정(실선, `Google Calendar` 라벨, 시간 표시)과 사이트 내부 날짜(프로젝트 마감·할 일·복습·목표일: 점선 왼쪽 띠, `사이트 마감`·`복습` 라벨, 종일)를 **같은 목록에서도 모양과 라벨로 구분**한다. 사이트 항목을 Calendar 일정으로 자동 복제하지 않는다.
- **주최자 여부:** 사용자가 주최자가 아닌 일정(초대받은 일정)은 1단계에서 **수정·삭제하지 않는다**(보기만, "주최자가 아님" 표시). 응답(참석/불참) 변경도 1단계 범위 밖.

## 5. 쓰기 확인 UX

### 5-1. 생성·수정 — 저장을 눌러야 실행

- 편집 시트에서 값을 바꿔도 Google에 아무것도 보내지 않는다. **[저장]을 누를 때만** 쓴다.
- 저장 전 요약: "Google Calendar 기본 캘린더에 저장합니다 · 10월 7일 (수) 14:00–15:00 KST".
- 저장 중 시트는 닫지 않고 버튼에 진행 표시. 실패하면 입력값을 그대로 둔다(아래 §7).

### 5-2. 참석자가 있는 일정

- 참석자가 1명 이상(본인 제외)이면, 저장·삭제 전에 **영향 패널**을 보여 준다: 참석자 이름·이메일 목록, "이 일정을 바꾸면 참석자 캘린더의 일정도 함께 바뀝니다", "알림 메일을 보낼지 선택하세요".
- 알림 선택: `보내지 않음`(기본) / `모든 참석자에게 보내기` / `외부 참석자에게만`. 기본값은 **보내지 않음**이다.
- 알림을 보내는 선택(또는 새 참석자 초대)은 **두 번째 확인 대화상자**를 거친다: "참석자 n명에게 Google이 알림 메일을 보냅니다. 보낸 메일은 취소할 수 없습니다."
- 서버는 `sendUpdates`가 `none`이 아니면 `confirmNotify: true`가 없을 때 `422 NOTIFY_CONFIRMATION_REQUIRED`로 거부한다.
- 참석자 추가(초대)는 알림 발송과 같은 확인을 거친다. 참석자 없이 만든 일정에는 영향 패널이 없다.

### 5-3. 반복 일정

수정·삭제할 때 범위를 고르는 대화상자를 먼저 띄운다.

| 선택 | Google API 동작(제안) |
|---|---|
| **이 일정만** | 해당 instance(`recurringEventId` + `originalStartTime`)만 PATCH/DELETE |
| **이 일정과 이후 일정** | 원본의 `RRULE`에 `UNTIL`(선택한 instance 직전)을 넣어 끊고, 선택한 날부터 바뀐 내용으로 새 반복 일정을 만든다. 두 요청은 하나의 작업(op)으로 묶어 기록하고, 둘째 요청이 실패하면 첫째를 되돌린다(되돌리기도 실패하면 `error`로 남기고 사용자에게 현재 상태를 보여 준다) |
| **모든 반복 일정** | 반복 원본(master)을 PATCH/DELETE |

- 반복 규칙 편집은 1단계에서 "매일·매주(요일)·매월·없음 + 종료일/횟수"만 지원한다. 그 밖의 RRULE은 보존하고 "Google Calendar에서 편집"으로 안내한다.

### 5-4. 삭제

- 확인 대화상자: 대상 일정의 제목·날짜·시간, 반복이면 선택한 범위, 참석자가 있으면 인원과 알림 선택, 그리고 **"Google Calendar에서 삭제되며 이 사이트에서 되돌릴 수 없습니다."** 기본 포커스는 **취소**.
- 서버는 `confirm: "DELETE_EVENT"`가 없으면 `422 CONFIRMATION_REQUIRED`.

## 6. D1 (migration 번호 임시 — 구현 시작 시 기준 브랜치에서 확정)

```sql
CREATE TABLE calendar_connection (
  user_id TEXT PRIMARY KEY,
  google_sub TEXT NOT NULL,             -- 연결된 Google 계정 식별자(이메일 대신)
  scopes TEXT NOT NULL,                 -- 실제 승인된 scope(JSON)
  calendar_id TEXT NOT NULL,            -- 1단계: 'primary'
  refresh_token_enc TEXT NOT NULL,      -- 서버 secret 키로 암호화
  sync_token TEXT,
  connected_at TEXT NOT NULL,
  last_attempt_at TEXT, last_success_at TEXT,
  failure TEXT,                         -- token_revoked|scope_missing|permission_error|rate_limited|timeout|upstream_error
  revoked_at TEXT
);

CREATE TABLE calendar_events (
  user_id TEXT NOT NULL,
  calendar_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  etag TEXT NOT NULL,
  recurring_event_id TEXT,              -- instance면 원본 id
  original_start TEXT,                  -- instance의 원래 시작
  recurrence TEXT,                      -- 원본의 RRULE 목록(JSON)
  title TEXT NOT NULL,
  description TEXT,
  location TEXT,
  all_day INTEGER NOT NULL,
  start_date TEXT, end_date TEXT,       -- 종일(end 배타)
  start_at TEXT, end_at TEXT,           -- 시간 지정(UTC ISO)
  time_zone TEXT,                       -- 일정의 원래 시간대
  organizer_self INTEGER NOT NULL,
  attendees TEXT,                       -- JSON [{email, displayName, responseStatus, self}]
  html_link TEXT,
  status TEXT NOT NULL,                 -- confirmed|tentative|cancelled
  source_updated_at TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  PRIMARY KEY (user_id, calendar_id, event_id)
);
CREATE INDEX calendar_events_user_start_idx ON calendar_events(user_id, start_date, start_at);

CREATE TABLE calendar_write_ops (
  id TEXT PRIMARY KEY,                  -- 클라이언트가 만든 opId(UUID) — 멱등 키
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,                   -- create|update|delete
  scope TEXT,                           -- single|following|all (반복 일정)
  event_id TEXT,                        -- 생성 시 미리 정한 Google event id
  send_updates TEXT NOT NULL,           -- none|all|externalOnly
  status TEXT NOT NULL,                 -- pending|succeeded|failed|partially_failed
  error_code TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX calendar_write_ops_user_created_idx ON calendar_write_ops(user_id, created_at);
```

- `calendar_write_ops`에는 일정 제목·설명·참석자를 넣지 않는다(외부 쓰기 감사용 메타데이터만).
- 캐시 보존 범위: 오늘 −30일 ~ +90일. 연결 해제 시 캐시 삭제.

## 7. 엔드포인트

공통: 인증 401 → Calendar 연결 확인 → 처리. 오류 본문 `{ error, code }`. **자동 재시도 없음**(429·5xx는 사용자에게 다시 시도 버튼).

| Method · Path | 요청 | 성공 |
|---|---|---|
| `GET /api/calendar/status` | — | `{ state, scopes, calendarId, lastSuccessAt, lastAttemptAt, failure, canWrite }` |
| `GET /api/calendar/connect` · `GET /api/calendar/callback` | — | redirect |
| `POST /api/calendar/disconnect` | `{ confirm: true }` | `{ ok, revoked: boolean }` |
| `POST /api/calendar/sync` | — | `{ state, lastSuccessAt, changed }` (같은 사용자 30초 내 중복 요청은 결과 공유) |
| `GET /api/calendar/events?from&to` (최대 92일) | — | `{ connection, events: [...] }`. 연결 전 `events: []`, 샘플 반환 안 함 |
| `GET /api/calendar/events/:id/impact?scope=` | — | `{ organizerSelf, recurring, attendees: [{ email, displayName, responseStatus }], otherAttendeeCount }` |
| `POST /api/calendar/events` | `{ opId, eventId, title, description?, location?, allDay, start, end, timeZone: "Asia/Seoul", recurrence?, attendees?, sendUpdates, confirmNotify? }` | `201 { event }` |
| `PATCH /api/calendar/events/:id` | `{ opId, etag, scope?, changes: {...}, sendUpdates, confirmNotify? }` | `200 { event }` |
| `DELETE /api/calendar/events/:id` | `{ opId, etag, scope?, confirm: "DELETE_EVENT", sendUpdates, confirmNotify? }` | `200 { ok, deleted: { id, scope } }` |

- `eventId`는 클라이언트가 만든다(Google이 허용하는 base32hex 소문자·숫자 5자 이상). 같은 `eventId`로 다시 insert하면 Google이 409를 주므로 **중복 생성이 생기지 않는다.** 서버는 그때 기존 일정을 읽어 같은 내용이면 성공으로 돌려준다.
- `opId`가 이미 `succeeded`면 Google에 다시 쓰지 않고 이전 결과를 돌려준다(더블 탭·재전송 방지).
- 수정·삭제는 `etag`를 `If-Match`로 보내 Google이 바뀐 일정을 덮어쓰지 않게 한다(Google의 412 동작은 구현 전 확인 — 미확인). 불일치면 `409 EVENT_CONFLICT { current }`.

## 8. 오류 처리 (입력값은 항상 보존)

| 상황 | 응답 code | 화면 |
|---|---|---|
| 연결 전·샘플 상태에서 쓰기 | `409 CALENDAR_NOT_CONNECTED` | 저장 버튼 자체가 없음(방어용) |
| 토큰 만료·철회 | `401 CALENDAR_AUTH_EXPIRED` | "Google 연결이 만료되었습니다. 다시 연결한 뒤 저장해 주세요." 입력값 유지, [다시 연결] 후 돌아와 다시 저장 |
| scope 부족·주최자 아님 | `403 SCOPE_INSUFFICIENT` / `403 NOT_ORGANIZER` | 이유 + Google Calendar에서 열기 링크 |
| 동시 수정 충돌 | `409 EVENT_CONFLICT { current }` | "다른 곳에서 이 일정이 바뀌었습니다." 내 입력과 현재 Google 값을 나란히 보여 주고 [현재 값으로 다시 편집] / [내 값으로 덮어쓰기(새 etag로 재저장)] 중 고르게 함 |
| 일정이 이미 삭제됨 | `404 EVENT_GONE` | "Google에서 이미 삭제된 일정입니다." 캐시에서 제거 |
| 중복 생성 시도 | `200 replayed` | 기존 일정 표시(중복 없음) |
| 요청 제한·일시 오류 | `429 RATE_LIMITED` / `503 UPSTREAM_UNAVAILABLE` | 입력값 유지, [다시 시도]. 자동 재시도 없음 |
| 반복 "이후 일정" 분할 중 일부 실패 | `207 PARTIALLY_FAILED` | 무엇이 반영됐고 무엇이 안 됐는지 + Google Calendar에서 확인 링크 |
| 동기화 지연 | — | 저장 성공 응답의 일정으로 캐시를 즉시 갱신. 목록에 "마지막 동기화 n분 전" 표시 |

입력값 보존: 편집 시트는 실패 시 닫지 않는다. 다시 연결하러 페이지를 떠나야 하면 작성 중인 값을 **이 기기 sessionStorage에만** 임시 보관하고 "이 기기에만 임시 저장됨"을 표시한다. 돌아와서 저장하거나 취소하면 지운다.

## 9. 테스트

- scope: 콜백에서 `calendar.events.owned` 없음·더 넓은 scope 섞임 → 저장 안 함.
- 토큰: 응답·로그·오류에 토큰 없음. 연결 해제 시 토큰·캐시 삭제, revoke 실패에도 로컬 삭제.
- 생성 멱등: 같은 `eventId`/`opId` 재전송 → Google 일정 1개.
- 충돌: 다른 etag → 409, Google에 쓰지 않음.
- 알림: `sendUpdates != none` + `confirmNotify` 없음 → 422, Google 호출 0회.
- 삭제: `confirm` 없음 → 422, Google 호출 0회.
- 반복: single/following/all 각각의 Google 요청 순서와 실패 시 되돌리기.
- 시간대: 종일(배타 종료), KST 경계, 다른 시간대 일정 표시.
- 주최자 아님 → 수정·삭제 403.
- 생성형 AI API 호출이 없음(이 기능은 Google Calendar API만 호출).

## 2026-10-08 확정 backend 구현 — 위 제안보다 우선

서버·격리 D1/mock 구현 완료, 실제 OAuth·Google 호출·Claude UI 연결은 아직 미검증이다. scope는 기존 calendar.events.owned 하나, 대상 primary, 자동 쓰기 없음. 이번 사용자 범위에서 삭제·알림·참석자·반복 원본 분할은 제외한다. 반복/참석자가 있는 일정은 읽고 Google 원문에서 편집하도록 안내한다. 해당 변경 요청은 명시적 오류로 차단하며 기능이 저장됐다고 표시하지 않는다.

| endpoint | 확정 입력/결과 |
|---|---|
| GET /api/calendar/status | `{ok,state,calendarId:primary,lastSuccessAt,failure,canWrite,configured,source}` |
| GET /api/calendar/connect | 동일 사이트에서 사용자 연결 버튼 → 302 Google 동의; PKCE와 10분 state |
| GET /api/calendar/callback | 같은 로그인 사용자·HttpOnly/Lax cookie·1회 state 확인 → scope 검증·토큰 암호화 후 `/settings?calendar=connected` |
| POST /api/calendar/disconnect | `{confirm:true}` → `{ok,revoked,state:not_connected,recordsPreserved:true}` |
| POST /api/calendar/sync | `{from:YYYY-MM-DD,to:YYYY-MM-DD}` 배타 끝, 최대92일 → `{ok,state,changed,lastSuccessAt,source}`; bounded primary 읽기 |
| GET /api/calendar/events?from&to | `{ok,connection,events}` 저장 캐시만 조회; 연결 전/철회 시 빈 목록 |
| POST /api/calendar/events | `{opId,eventId,title,description?,location?,allDay,start,end,timeZone:Asia/Seoul,sendUpdates:none}` → `{ok,state,event,source,verificationBasis}` |
| PATCH /api/calendar/events/:id | `{opId,etag,changes:{title?,description?,location?,allDay?,start?,end?,timeZone?},scope?:single,sendUpdates:none}` → 저장·재조회 결과 |
| GET /api/calendar/operations/:id | 작업 state/result/code; owner 범위 |
| POST /api/calendar/operations/:id/verify | `{}` → 재조회만, `{ok,state:succeeded|unknown,event,verificationBasis,dispatched:0}` |

시간 필드를 수정하면 allDay/start/end/timeZone 모두 제공한다. 종일 end는 배타; 시간 지정은 offset 있는 RFC3339. eventId는 base32hex 소문자·0~9,5~1024자이며 UI가 최초 작성 시 생성·유지한다. opId는 사용자 저장 동작마다 생성하고 전송 재시도 동안 유지한다. 같은 opId 다른 digest/연결 generation은 idempotency_conflict409. 같은 대상 intent/unknown은 새 쓰기를 보류한다. 성공 replay는 dispatch0. 생성은 기본 알림도 끄고 sendUpdates=none, 수정은 기존 주최자 self와 다른 참석자 없음·비반복을 서버 재조회해 검사한다. 제목/설명/장소 이외 원문 필드는 PATCH에 넣지 않는다.

새 표의 실제 저장 테이블은 0012 schema의 calendar_connection/oauth_states/events/write_ops다. generation은 OAuth 재연결·해제 때 증가하며 늦은 완료 저장을 차단한다. 연결 식별은 site owner와 grant generation으로 결합한다. Google sub 조회를 위해 별도 identity scope를 추가하지 않았다. refresh token/PKCE verifier는 서버32byte base64url 키의 AES-GCM, owner AAD로 암호화; access token은 요청 메모리에만 둔다. callback scope 누락/확대는 저장하지 않는다. 모의/실제 출처는 DB source=local_fixture/google_remote에 저장하고 다른 mode에서 재사용하지 않는다.

작업 intent 저장 후 dispatch→재조회→결과 저장. timeout/5xx/dispatch 후 저장 실패는 unknown이며 재시작 후 자동 patch/insert를 반복하지 않는다. verify만 사용한다. 재조회 값이 같아도 remote exactly-once나 사이트·Google 원자성을 뜻하지 않는다. 로컬 write op의 desired_json은 사용자 입력 복구와 비교를 위한 값이며 토큰/참석자는 저장하지 않는다. 연결 해제는 기존 캐시/기록/암호화 토큰을 소프트 비활성화하여 보존하며 외부 grant revoke를 시도한다. revoke 실패는 응답 revoked=false, Google 계정 보안 설정에서 제거하도록 안내한다.

오류 `{ok:false,error,code}`: unauthenticated401, calendar_auth_expired401, scope_insufficient/calendar_permission_error/not_organizer403, event_conflict409(+current), calendar_unknown409, idempotency_conflict409, calendar_not_connected409, rate_limited429, calendar_not_configured/storage_unavailable503, calendar_attendees_unsupported/calendar_recurring_unsupported/calendar_unsupported400. canWrite=false이면 UI 저장을 막고 입력을 보존한다. unknown은 GET operations→POST verify, 다시 저장하지 않는다.

[Google scope](https://developers.google.com/workspace/calendar/api/auth), [OAuth web server](https://developers.google.com/identity/protocols/oauth2/web-server), [If-Match/412](https://developers.google.com/workspace/calendar/api/guides/version-resources), [생성](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert), [부분 수정](https://developers.google.com/workspace/calendar/api/v3/reference/events/patch)를 확인했다. Testing 게시의 일반 Calendar grant refresh token은7일 만료될 수 있다. 저장 응답의 source와 verificationBasis를 표시하며 사이트 날짜는 Google event로 자동 복제하지 않는다.

## UX-08 수동 생성 활성화 (2026-10-21; 기존 제안보다 우선)

기존 trial Worker의 Calendar만 manual create를 활성화한다. Notion 쓰기 모드·다른 외부 권한은 그대로다. `POST /api/calendar/events`에 기존 필드 + `intent:"manual_create"`를 보내야 일반 제목을 허용한다. `createCalendarHttpSource().create`가 이 값을 붙이므로 홈·캘린더 모두 동일 helper와 작성 흐름을 재사용한다. 다른 경로·자동 생성·수정·삭제·초대·알림을 확대하지 않는다. 기존 synthetic title의 생성/수정 가드는 유지한다.

서버 status에는 `manualCreateEnabled`, `canCreate`, `canEdit:false`, `needsReauthorization`를 추가한다. UI는 일반 생성에 canCreate를 사용한다. `canWrite`는 기존 수정 UI 호환용이며 이번 수동 생성 전용 모드에서는 false다. 생성은 canCreate만 사용하고 기존 일반 일정의 수정 UI를 열지 않는다. 서버의 승인된 합성 일정 제한 경로는 별도로 유지한다. 계정 일치 검증을 위해 새 Calendar 연결은 `calendar.events.owned`와 `https://www.googleapis.com/auth/userinfo.email`만 요청한다(순서는 무관, 추가 scope 거부). 새 scope 동의는 사용자가 직접 한다. 기존 grant의 읽기는 계속 허용하며, email 권한이 없으면 일반 생성은 `403 scope_insufficient`; 재연결 후 활성화한다. 서버가 교환/갱신한 access token으로 Google userinfo의 verified_email을 확인하고 사이트 사용자 email과 일치해야 저장한다(`403 calendar_account_mismatch`). 클라이언트가 계정·calendarId를 선택할 수 없고 Google 대상은 항상 연결된 계정의 `primary`, owned scope로 제한한다.

수동 생성도 기존 opId/eventId 원장·generation·unknown 보류·재조회 검증·캐시를 재사용한다. timeout/불명은 자동 재생성하지 않는다. verify로 같은 ID의 내용 및 owner/op 마커를 대조한다. 전송은 `sendUpdates=none`, 참석자 없음, reminders.useDefault=false. 종일 날짜 end는 배타, 시간은 offset 있는 RFC3339 + Asia/Seoul, 잘못된 날짜/시각/offset 거부. 실제 사용자 일정은 테스트로 생성하지 않는다.

Google 공식 확인: [event insert](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert), [account identity](https://developers.google.com/identity/openid-connect/openid-connect). userinfo.email은 동일 계정 검증에만 사용하고 다른 profile 데이터는 저장하지 않는다.

생성·verify 재조회가 성공하면 확인된 event를 owner cache에 저장하고 연결의 마지막 성공 읽기 시각을 갱신한다. 이는 전체 기간의 완전한 동기화 보장이 아니라 해당 event의 Google 재조회 증거다. unknown 재전송 응답도 `code:calendar_unknown`을 반환하므로 UI는 생성 재시도 대신 기존 operation verify로 전환한다.

설정 UI는 `needsReauthorization:true`이면 연결됨 상태에서도 `/api/calendar/connect`의 명시적인 ‘Google Calendar 다시 연결’ 링크를 제공한다. 기존 연결 해제나 사이트 로그아웃을 선행하지 않는다. 설명에는 동일 계정 확인용 이메일 권한과 본인 primary 수동 생성만 밝히고 새 scope는 사용자가 직접 동의한다. 홈·캘린더 생성 불가 안내의 `/settings#gcal-h`가 이 재연결 동작으로 이어져야 한다.

계정 확인/토큰 갱신이 event intent 저장 전에 timeout이면 `503 calendar_identity_unavailable`로 반환한다(외부 일정 전송 0, operation 없음). 이 경우 같은 draft로 다시 시도할 수 있다. 실제 event 전송 뒤의 timeout만 `calendar_unknown`과 기존 operation verify로 처리한다.

## 2026-10-25 Home manual deletion (UX-22)

Home reuses EventEditor for explicit manual updates. `GET /api/calendar/status` adds `canDelete`, requiring the same existing manual-edit grant/configuration and verified account/calendar as manual updates.

`DELETE /api/calendar/events/:id` requires `{ intent: "manual_delete", calendarId, opId, etag, confirm: "DELETE_EVENT", scope: "single", sendUpdates: "none" }`. The server rejects missing confirmation, different origin/account, read-only calendars, stale etag, non-organizers, guests and recurrence before dispatch. Deletion is conditional via `If-Match`; no notification request is sent. No new OAuth scope or migration. The existing operation ledger records kind `delete`, identity/status metadata only; confirmed deletion removes the matching cached event. Operation replay cannot send a second delete. Unknown outcomes offer requery-only verification; a missing/cancelled remote event confirms deletion, while a still-present event remains unknown.

The named runtime confirmation warns that this site cannot undo deletion. Development tests use synthetic provider events only. Reference: [Google Events.delete](https://developers.google.com/workspace/calendar/api/v3/reference/events/delete), [conditional modification](https://developers.google.com/workspace/calendar/api/guides/version-resources).
