# TASK — IMPL-05 Google Calendar 연동: 조회·생성·수정·삭제

## 상태

- 상태: Partial — 시험 Worker 제한 구현·배포 완료. 실제 Calendar write scope 재동의 및 합성 일정 live 흐름은 본인 세션 대기
- 담당: Codex(OAuth·토큰·API·D1·테스트) → Claude Code(일정 화면·편집 시트·확인 대화상자)
- 브랜치(제안): `codex/impl-05-calendar-oauth-api` → `claude/impl-05-calendar-ui`
- 목표 완료일: 미정
- 관련: PR #42 `docs/contracts/calendar.md`(제안, 2026-10-05 정정본), wireframes §2·§2-1·§10, flow §7·§7-1, 목업 `Calendar`·`CalendarEdit`(렌더링 미검증)

## 2026-10-19 시험 환경 설계 검토

사용자의 최신 일괄 승인은 기존 시험 Worker의 기본 캘린더 읽기, 지정 제목이 붙은 본인 소유 합성 일정 생성·수정·재조회만 포함한다. 삭제, 기존 일정 변경, 참석자·초대·알림은 계속 제외한다. site login OIDC와 Calendar OAuth는 독립이며 Calendar 서버 저장 grant가 정확히 `calendar.events.owned`일 때만 write 가능으로 표시/실행한다. 이전 readonly grant를 write 권한처럼 취급하지 않는다.

설계 검토 Pass: 기존 idempotency/ETag/unknown 원장을 유지한다. 시험 모드의 create 제목은 `YONGJU 연결 검증 · 합성`으로 시작해야 하고 description/location은 비워야 한다. PATCH는 동일 사용자·동일 연결 세대의 성공한 app-created create 기록 및 remote private operation marker가 맞는 합성 이벤트만 허용하며 title/date/timezone만 수정한다. Unknown은 조회로만 확인한다. 현재 시험 D1의 scope는 readonly로 확인되어 사용자가 해당 시험 사이트에서 Calendar 재동의하기 전까지 live write는 차단한다. 외부 쓰기나 원격 configuration 변경은 동의 전 실행하지 않는다.

실행 결과: 저장 scope별 read/write, synthetic-only create/update 경계를 모의 테스트로 검증하고 version `f70faa4f-c618-46ff-9e31-3fcfc30428e2`에 배포했다. 시험 D1 grant는 readonly라 읽기는 유지하고 실제 일정 쓰기는 차단한다. Calendar OAuth 동의는 앱 로그인과 별도이며 본인이 `/settings`에서 재연결해 승인해야 한다.

## 사용자 결정 (2026-10-05, 정정)

- Google Calendar는 OAuth 동의를 받은 뒤 **실제 일정을 조회·생성·수정·삭제**할 수 있게 한다(앞서의 "읽기 전용"을 대체).
- ChatGPT·Gemini·Claude 같은 **생성형 AI 모델 API 호출은 계속 제외**한다. 이 TASK는 Google Calendar API만 호출한다.
- 처음에는 **사용자가 소유한 캘린더만** 대상으로 하는 최소 권한을 쓴다. 공유 캘린더 등은 별도 제안으로만 다루고 임의로 넓히지 않는다.

## 1. 목표

사용자가 Google 계정을 연결하면 `일정`과 `오늘`에서 기본 캘린더의 일정을 보고, **[저장]을 눌러** 일정을 만들거나 바꾸고, **확인 대화상자를 거쳐** 지울 수 있게 한다. 참석자 알림·초대, 반복 일정 범위, 시간대, 실패 복구를 안전하게 다룬다.

## 2. 배경과 현재 상태 (`origin/main` 9e6f16a 기준)

| 항목 | 현재 |
|---|---|
| Calendar 코드·OAuth·토큰 저장 | **없음** |
| 연결 상태 표시 | `main`에는 연결 상태 모듈이 없다. Task 29(미병합)의 `connection-status.mjs`는 Calendar를 `not_connected`로 표시 |
| 홈 일정 | 사이트 날짜(목표일·메모·학습일·복습일)만. "Google Calendar는 아직 연결되지 않았습니다" 문구 |
| Google Cloud OAuth 클라이언트 | **미확인**(존재 여부·게시 상태·리디렉션 URI 모두 확인 필요) |
| Sites runtime에서 OAuth redirect·secret 사용 가능 여부 | **미확인** |

## 3. 입력 자료와 기준 문서

- PR #42 `docs/contracts/calendar.md` — 이 TASK의 API·데이터 계약 원본(제안)
- Google 공식 문서: scope 선택(<https://developers.google.com/workspace/calendar/api/auth>) — `calendar.events.owned` 존재 확인함(2026-10-05). 그 밖의 동작(§13 미확인 목록)은 착수 시 공식 문서로 재확인
- `app/chatgpt-auth.ts`(사이트 사용자 인증), D1 store·테스트 패턴

## 4. 사용자 흐름

1. **연결:** 연결·설정 > Google Calendar > [연결하기] → 사이트 안 설명 화면(할 수 있는 것: 소유한 기본 캘린더의 일정 조회·생성·수정·삭제 / 하지 않는 것: 공유 캘린더, 다른 Google 서비스, AI 호출 / 쓰기는 저장을 눌렀을 때만, 삭제는 확인 후 / 해제 방법) → [Google로 계속] → Google 동의 → 돌아와 첫 동기화.
2. **보기:** `일정`에서 주간 띠와 날짜별 목록. Google 일정은 실선·시작·종료 시각·`Google Calendar` 라벨, 사이트 마감·할 일·복습·목표일은 점선 띠·`사이트 마감`/`복습` 라벨로 구분한다. `오늘`의 일정 블록도 같다.
3. **만들기:** [+ 일정] → 편집 시트(제목, 종일/시간 지정, 시작·종료, 시간대 기본 Asia/Seoul, 반복, 장소, 참석자, 알림) → 저장 요약 확인 → **[저장]**. 저장 전에는 Google에 쓰지 않는다.
4. **바꾸기:** 일정 열기 → [편집] → (반복이면 범위 선택: 이 일정만/이후 일정/전체) → (참석자가 있으면 영향 패널과 알림 선택, 알림을 보내면 두 번째 확인) → **[저장]**.
5. **지우기:** 일정 열기 → [삭제] → (반복 범위, 참석자 영향·알림) → 삭제 확인 대화상자("Google Calendar에서 삭제되며 되돌릴 수 없습니다", 기본 포커스 취소) → [삭제].
6. **연결 해제:** 연결·설정 > [연결 해제] → 확인 → Google revoke + 토큰·캐시 삭제 → `연결 전`.

## 5. 기능 요구사항

- MUST: OAuth(state + PKCE), scope는 `calendar.events.owned`만 요청. 콜백에서 실제 승인된 scope를 확인하고, 없거나 더 넓은 scope가 섞이면 저장하지 않는다.
- MUST: 대상은 기본(primary) 캘린더만. `calendar.calendarlist.readonly`·`calendar.events`·`calendar`는 요청하지 않는다.
- MUST: refresh token은 서버 secret 키로 암호화해 D1에 저장. access token은 저장하지 않음. 토큰은 응답·로그·오류·브라우저에 내보내지 않는다.
- MUST: 연결 해제 시 revoke + 토큰·캐시 삭제. `invalid_grant`면 `error(token_revoked)`, 쓰기 차단, 캐시 숨김.
- MUST: 생성·수정은 [저장] 요청에서만, 삭제는 `confirm: "DELETE_EVENT"`가 있을 때만 실행한다.
- MUST: `sendUpdates`를 **항상 명시**한다. 기본 `none`. `none`이 아니면 `confirmNotify: true`가 없을 때 422. 참석자 추가(초대)도 같은 확인을 거친다.
- MUST: 반복 일정 수정·삭제는 `single | following | all` 범위를 받는다. `following`은 두 요청을 하나의 작업으로 기록하고, 일부 실패 시 되돌리기를 시도하고 결과를 그대로 보여 준다.
- MUST: 사용자가 주최자가 아닌 일정은 수정·삭제하지 않는다(403 `NOT_ORGANIZER`).
- MUST: 시간대 기본 Asia/Seoul. 종일은 `date`(종료일 배타), 시간 지정은 `dateTime` + 종료 시각. 다른 시간대 일정은 KST로 보여 주고 원래 시간대를 함께 표시.
- MUST: 중복 생성 방지 — 클라이언트가 만든 `eventId` + `opId`. 동시 수정 충돌 — `etag`(If-Match) 검사, 불일치 시 409와 현재 값.
- MUST: 실패 시 입력값 보존(시트 유지). 다시 연결로 페이지를 떠나면 이 기기 sessionStorage에만 임시 보관하고 그 사실을 표시.
- MUST: 연결 전·OAuth 승인 전에는 `연결 전`(또는 사용자가 켠 `샘플`)으로만 표시. 샘플 상태에서는 저장·삭제 버튼 비활성. 서버는 샘플 일정을 돌려주지 않는다.
- MUST NOT: 생성형 AI API 호출, 사이트 항목의 Calendar 자동 복제, 공유 캘린더 쓰기, 응답(참석/불참) 변경.
- SHOULD: 반복 규칙 편집은 매일·매주(요일)·매월·없음 + 종료일/횟수만. 그 밖의 RRULE은 보존하고 "Google Calendar에서 편집" 안내.

## 6. 데이터 모델과 상태 변화 (DB/migration — 제안)

`docs/contracts/calendar.md` §6의 `calendar_connection`, `calendar_events`, `calendar_write_ops`를 그대로 쓴다. 요약:

- `calendar_connection`: `google_sub`, 승인 scope, `calendar_id='primary'`, `refresh_token_enc`, sync token, 마지막 시도·성공, failure, revoked_at
- `calendar_events`: 기본키 `(user_id, calendar_id, event_id)` upsert(반복 동기화 중복 없음), `etag`, 반복 정보, 종일/시간 지정·시간대, `organizer_self`, 참석자 JSON
- `calendar_write_ops`: `opId` 기본키(멱등), kind, scope, `send_updates`, status. **제목·설명·참석자는 넣지 않는다**(외부 쓰기 감사 메타데이터만)
- migration 번호: **임시(NNNN)**. 착수 시 기준 브랜치의 마지막 migration 다음 번호로 정한다(Task 29는 보존, 올릴 시점 미정).
- 기존 테이블 변경 없음. rollback은 새 테이블 3개 DROP(연결 정보·캐시·작업 기록만 사라짐. Google에 있는 일정은 영향 없음).

## 7. API 계약 (제안 — 현재 구현 없음)

`docs/contracts/calendar.md` §7과 같다.

| Method · Path | 요지 |
|---|---|
| `GET /api/calendar/status` | 상태, 승인 scope, 대상 캘린더, 마지막 동기화, failure, `canWrite` |
| `GET /api/calendar/connect` · `/callback` | OAuth 시작·완료 |
| `POST /api/calendar/disconnect` | `{ confirm: true }` → revoke + 삭제 |
| `POST /api/calendar/sync` | 수동 동기화(30초 중복 억제). 예약 동기화는 Sites 지원 확인 전까지 만들지 않음 |
| `GET /api/calendar/events?from&to` | 최대 92일. 연결 전 `events: []` |
| `GET /api/calendar/events/:id/impact?scope=` | 주최자 여부, 반복 여부, 참석자 목록 |
| `POST /api/calendar/events` | `{ opId, eventId, title, …, timeZone: "Asia/Seoul", sendUpdates, confirmNotify? }` → 201 |
| `PATCH /api/calendar/events/:id` | `{ opId, etag, scope?, changes, sendUpdates, confirmNotify? }` → 200 |
| `DELETE /api/calendar/events/:id` | `{ opId, etag, scope?, confirm: "DELETE_EVENT", sendUpdates, confirmNotify? }` → 200 |

오류 code: `CALENDAR_NOT_CONNECTED`(409), `CALENDAR_AUTH_EXPIRED`(401), `SCOPE_INSUFFICIENT`·`NOT_ORGANIZER`(403), `EVENT_GONE`(404), `EVENT_CONFLICT`(409 + current), `NOTIFY_CONFIRMATION_REQUIRED`·`CONFIRMATION_REQUIRED`(422), `RATE_LIMITED`(429), `UPSTREAM_UNAVAILABLE`(503), `PARTIALLY_FAILED`(207, 반복 "이후 일정"). 자동 재시도 없음.

## 8. 인증·권한·기밀·승인 경계

- **외부 쓰기 승인:** 사이트 정책(외부 쓰기는 승인 후)에 맞춰, 생성·수정은 사용자의 [저장] 클릭을, 삭제는 확인 대화상자를, 알림 발송·초대는 두 번째 확인을 그 건에 대한 승인으로 본다. 서버도 각 확인 값을 검사한다(UI만으로 막지 않음).
- **권한:** `calendar.events.owned`만. 공유 캘린더 지원(`calendar.events` 등)은 영향 범위를 적은 별도 제안과 사용자 승인 없이는 하지 않는다.
- **비밀:** OAuth client secret, 토큰 암호화 키는 Sites secret. 토큰·참석자 이메일·일정 본문을 로그에 남기지 않는다.
- **외부 입력:** 일정 제목·설명은 신뢰하지 않는 데이터로 텍스트로만 렌더링한다.
- **AI:** 생성형 AI API 호출 없음.

## 9. UI 상태

| 화면 | 로딩 | 빈 상태 | 오류 | 성공 |
|---|---|---|---|---|
| 연결 카드 | 상태 확인 중 스켈레톤 | `연결 전`: 권한 범위·대상·쓰기 방식 설명 + [연결하기] | scope 누락/거부: "필요한 권한이 승인되지 않았습니다" + 다시 연결. 철회: "Google에서 권한이 해제되었습니다" | `연결됨 · 09:12 동기화 · 기본 캘린더` |
| 일정 목록 | 스켈레톤 | "이 날은 일정이 없습니다" | 동기화 실패: 저장본 + `n시간 전 기준` 또는 오류 카드 | Google(실선)·사이트(점선) 구분 목록 |
| 편집 시트 | [저장] 진행 표시, 시트 유지 | — | §7 오류별 문구, 입력 유지 | 시트 닫힘 + "저장했습니다" + 캐시 즉시 갱신 |
| 삭제 확인 | [삭제] 진행 표시 | — | 404 "이미 삭제된 일정" / 409 충돌 / 401 만료 | "삭제했습니다"(되돌리기 없음) |
| 참석자·알림 | impact 로딩 | 참석자 없음 → 패널 생략 | impact 실패 시 저장 차단 + 다시 시도 | 알림 선택 → 필요 시 두 번째 확인 |
| 샘플 미리보기 | — | `샘플` 배지 | — | 저장·삭제 비활성 |

## 10. 데이터 보존·복구

- 사이트 D1의 기존 테이블은 바꾸지 않는다.
- Google 일정 삭제는 사이트에서 되돌릴 수 없다(확인 대화상자에 명시). 삭제 직전 캐시의 일정 정보는 `calendar_write_ops`에 남기지 않는다(감사는 메타데이터만).
- migration 적용 전후 기존 테이블 행 수를 기록하고, production 적용 전 복구 가능한 D1 백업을 만들어 로컬 복원으로 확인한다(Sites 백업 수단 **미확인** → 확인 전 production 적용 금지).
- 연결 해제는 사이트 쪽 토큰·캐시만 지우고 Google 일정은 건드리지 않는다.

## 11. 구현 순서

1. **사전 확인(코드 전):** Google Cloud OAuth 클라이언트·동의 화면·게시 상태, Sites에서 redirect URI·secret 사용 가능 여부, §13 미확인 항목을 공식 문서로 확인하고 PR에 기록. 막히면 중단하고 보고.
2. migration + 토큰 암호화 유틸 + OAuth connect/callback/disconnect + 테스트(mock Google)
3. 동기화(sync token, 410 재동기화, 429 기록) + events 조회 + 상태 API
4. 쓰기 API(create/patch/delete, opId·eventId 멱등, etag, sendUpdates·confirm 검사, 반복 범위) + 테스트
5. 화면: 연결 카드·설명 화면, 일정 목록 출처 구분, 편집 시트, 반복 범위·참석자 영향·알림 확인·삭제 확인·충돌·만료 화면
6. 실제 계정 smoke(사용자 동의 후): 테스트용 일정 1건 생성→수정→삭제, 참석자 없는 일정으로만
7. 회귀, build

## 12. 테스트 시나리오

- OAuth: scope 누락·더 넓은 scope → 저장 안 함. state 불일치 → 거부.
- 토큰: 응답·로그에 없음. 해제 시 토큰·캐시 삭제, revoke 실패에도 로컬 삭제.
- 쓰기 경계: confirm 없는 DELETE → 422, Google 호출 0. `sendUpdates=all` + confirmNotify 없음 → 422, 호출 0.
- 멱등: 같은 `opId`·`eventId` 재전송 → Google 일정 1개.
- 충돌: etag 불일치 → 409 + current, 덮어쓰지 않음.
- 반복: single/following/all 요청 순서, following 일부 실패 시 되돌리기와 207.
- 주최자 아님 → 403. 연결 전·샘플 → 쓰기 불가.
- 시간대: 종일 배타 종료, KST 경계, 다른 시간대 일정 표시.
- 만료: `invalid_grant` → 401, 입력 보존(클라이언트 테스트).
- 출처 구분: `오늘`·`일정`에서 Google 항목과 사이트 항목이 다른 라벨·모양.
- AI: 생성형 AI API 호출 없음(외부 fetch 대상이 Google OAuth·Calendar 도메인뿐임을 확인).

## 13. 선행 작업과 미확인 항목

- **필수:** 이 TASK 문서 PR 병합, 사용자의 Google OAuth 동의 의사 확인, Google Cloud OAuth 클라이언트 준비(사용자 계정에서 — 에이전트가 만들지 않음).
- **권장:** IMPL-03 이후(오늘 화면의 일정 블록에 연결), PR #43 병합.
- **미확인(착수 시 확인):**
  1. Google Cloud 프로젝트가 "Testing" 게시 상태면 refresh token이 7일 뒤 만료된다 — 이 경우 주 1회 다시 연결이 필요하다는 점을 화면에 알리거나, 게시·민감 scope 검증을 진행할지 사용자가 정한다.
  2. `sendUpdates` 생략 시 기본 동작(이 TASK는 항상 명시하므로 영향 없음).
  3. 수정·삭제의 `If-Match`(etag) 조건부 요청과 412 응답 동작.
  4. 클라이언트 지정 `eventId`의 허용 문자·길이와 중복 insert 시 409 동작.
  5. Sites runtime에서 OAuth redirect·secret·D1 사용 가능 여부와 백업 수단.

## 14. 완료조건

- [ ] §13 미확인 항목을 공식 문서·로컬 확인으로 정리해 PR에 남겼다(확인 못 한 항목은 미확인으로 표시).
- [ ] OAuth 연결·해제·철회가 동작하고, 승인 scope가 `calendar.events.owned`뿐임을 확인했다.
- [ ] 연결 전·샘플 상태에서 실제 일정처럼 보이는 요소와 쓰기 버튼이 없다.
- [ ] 저장을 눌러야 생성·수정되고, 삭제·알림 발송·초대는 확인 없이는 서버가 거부한다(테스트).
- [ ] 반복 범위 세 가지, 참석자 영향 패널, 시간대·종일 표시가 화면과 테스트로 확인됐다.
- [ ] 충돌·만료·중복·저장 실패에서 입력값이 보존된다.
- [ ] Google 일정과 사이트 마감·할 일·복습 날짜가 구분돼 보인다.
- [ ] migration 번호 확정 근거, 적용 전후 행 수, 복구 가능한 백업 확인을 PR에 남겼다(백업 수단 미확인이면 production 미적용).
- [ ] 생성형 AI API 호출이 없음을 확인했다.
- [ ] 지정 테스트, `pnpm build` 통과. `pnpm validate:project` 결과를 사실대로 기록했다.
- [ ] 실제 계정 smoke는 사용자 동의 후 참석자 없는 테스트 일정으로만 진행하고 결과를 기록했다.

## 15. 범위 밖 항목

- 공유 캘린더·다른 사람 캘린더 쓰기(별도 제안: `calendar.events` 등, 영향 범위 문서화 후 사용자 승인)
- 참석 응답 변경, 회의 링크 생성, 첨부
- 사이트 마감·할 일을 Calendar로 자동 복제
- 예약(백그라운드) 동기화 — Sites 지원 확인 후 별도
- 생성형 AI 기능 일체

## 16. 결과 보고 형식

`CODEX_RESULT_TEMPLATE.md`를 사용한다.

## 17. 중단·에스컬레이션 조건

- OAuth 클라이언트·redirect·secret을 Sites에서 쓸 수 없으면 중단하고 보고한다.
- `calendar.events.owned`로 필요한 동작(예: 기본 캘린더 일정 생성)이 안 되면 scope를 넓히지 말고 중단해 별도 제안으로 넘긴다.
- 실제 계정에서 참석자에게 알림이 갈 수 있는 테스트는 하지 않는다.

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: **Conditional pass** (Claude Code, 2026-10-05)
- 확인한 항목: 최소 권한(`calendar.events.owned`, 기본 캘린더만), 외부 쓰기마다 사용자 확인 + 서버 검사, 알림 발송 별도 확인, 토큰 비노출·철회·해제, 멱등·충돌·만료·부분 실패 처리, 입력 보존, 연결 전·샘플 표시, AI 호출 없음
- 발견 결함과 수정: (1) "이후 일정" 수정은 Google API 요청 두 개라 원자적이지 않음 → 작업 단위 기록 + 되돌리기 시도 + 207로 사실 표시. (2) 주최자가 아닌 일정 수정은 다른 사람 일정에 영향 → 1단계 제외. (3) Testing 게시 상태의 7일 토큰 만료 → 미확인 항목과 사용자 결정으로 명시.
- 해소 조건: §13 사전 확인, OAuth 클라이언트 준비, 이 PR 병합.
- 잔여 위험: Google 쪽 동작(etag 412, eventId 규칙)은 공식 문서 재확인 전까지 미확인. 삭제는 되돌릴 수 없다.

## 2026-10-08 승인 범위 보정 — Ready

최신 사용자 승인에 따라 기존 BE 전용 브랜치에서 backend를 재사용·구현한다. OAuth 설정 미준비는 live 검증만 보류하며 로컬 구현을 막지 않는다. 이번 범위는 primary, owned scope, 명시적 저장으로 생성/수정이다. 삭제·참석자 초대/알림·기존 사용자 일정의 실제 테스트 변경·반복 원본 분할은 구현/실행하지 않는다. 연결 해제는 암호화 기존 기록·캐시를 소프트 보존하되 비활성화한다. current 계약은 docs/contracts/calendar.md의 최신 구현 절을 따른다.

## 2026-10-08 최신 결과

승인된 로컬 backend 구현·최종286/286·문서/build/diff 검증 완료. API 계약과 bundle 갱신. 외부 설정/실연동/Claude UI 연결/운영 DB·배포는 완료와 분리해 Partial로 유지한다. 주간 관계/회고는 기존 제목·내용 보존하고 optional 지원, Lam 원문은 기존 자료 참조만 저장한다. 상세 증거: docs/results/remaining-user-features.md.
