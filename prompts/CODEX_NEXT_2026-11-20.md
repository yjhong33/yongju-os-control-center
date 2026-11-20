# Codex 작업 프롬프트 모음 — 2026-11-20 (backend 대기 목록)

각 블록을 **하나씩** Codex에 붙여 넣는다. 공통 규칙은 `prompts/CODEX_BACKEND.md`를 따른다.
권장 순서: 1 → 2 → 3 → 4 → 5. 1번은 인증 변경이라 사용자가 이 프롬프트를 보내는 것으로 승인한 것으로 본다.

---

## 1. AUTH-01 — 사용 중 세션 자동 연장

```text
너는 YONGJU OS Control Center(yjhong33/yongju-os-control-center)의 backend engineer다.
prompts/CODEX_BACKEND.md의 시작·금지·검증·반환 규칙을 먼저 읽고 따른다.
기준: codex/mobile-deploy 최신. 새 브랜치 codex/auth-01-session-renewal.

[배경 — 사용자 승인됨]
lib/oidc/auth.mjs의 사이트 세션은 SESSION_TTL=900(15분) 고정이고 사용 중에도 연장되지 않는다.
아이폰 앱을 잠깐 백그라운드에 두면 다음 저장이 401이 된다(프론트는 app/components/v2/session-guard.tsx로
만료 시 재로그인을 유도 중). 근본 해결로 "사용 중 자동 연장"을 구현한다.

[요구사항]
1. 세션 JWT에 최초 로그인 시각(auth_at, 초)을 넣는다. 기존 쿠키(auth_at 없음)는 iat를 auth_at으로 간주.
2. 유휴 만료(idle) 30분: 인증된 요청에서 남은 시간이 절반 이하이면 같은 sub/email/provider/auth_at으로
   새 세션을 seal해 Set-Cookie로 갱신(HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=idle).
3. 절대 만료 12시간: now - auth_at > 12h 이면 갱신하지 않고 기존 만료를 따른다(재로그인 필요).
4. 갱신은 GET/HEAD 포함 모든 인증 요청에서 가능하되, /api/ 응답과 페이지 응답 모두에 붙인다.
   정적 자산(/_next/*)에는 붙이지 않는다. 한 요청에 Set-Cookie 하나만.
5. unseal 검증 규칙(exp-iat ≤ ttl 등)은 새 idle TTL 기준으로 맞추고, 소유자 이메일/sub 검증은 그대로.
6. 상수는 SESSION_IDLE_TTL=1800, SESSION_ABSOLUTE_TTL=43200으로 이름 붙여 한 곳에 둔다.

[금지] 새 OAuth 범위, refresh token 저장, 비밀값/쿠키 로그 출력, 프론트(app/** UI) 수정, main push, 배포.

[테스트] 기존 oidc 테스트 유지 + 추가:
- 남은 시간 > 절반: Set-Cookie 없음 / ≤ 절반: 새 쿠키, auth_at 유지
- auth_at 12h 초과: 갱신 없음, 만료 후 401
- auth_at 없는 기존 쿠키 호환
- 정적 자산 응답에는 Set-Cookie 없음
pnpm validate:project, node --test tests/*.test.mjs, pnpm build 통과.

[반환] 변경 파일, 결정한 TTL 근거, 테스트 결과, 보안상 남은 위험.
```

---

## 2. HOME-BOOTSTRAP-01 — 홈 첫 화면 묶음 읽기

```text
너는 YONGJU OS Control Center의 backend engineer다. prompts/CODEX_BACKEND.md 규칙을 따른다.
기준: codex/mobile-deploy 최신. 새 브랜치 codex/home-bootstrap-01.

[배경] 홈 첫 로드 시 앱 자체 데이터 요청이 여러 개이고, 30 Days는 active → day 두 단계가 직렬이라 첫 화면이 늦다.
목표: 앱 소유 D1 데이터를 요청 하나로. 외부 제공자(날씨, Google Calendar, Gmail API)는 포함하지 않는다.

[요구사항]
1. GET /api/home/bootstrap?date=YYYY-MM-DD (KST 오늘, 생략 시 서버가 KST로 계산)
2. 응답(각 필드는 기존 엔드포인트 응답 형태를 그대로 재사용):
   { ok: true,
     life:       <GET /api/life?view=home>,
     tasks:      <GET /api/tasks?status=open>,
     attention:  <GET /api/gmail/attention?range=all&status=open&category=all&limit=5>,
     week:       <GET /api/weekly-concepts?weekStart=<그 주 월요일>>,
     thirtyDays: { active: <GET /api/life/30days/active>, day: <GET …/projects/:id/day?date=> } | null,
     errors: { [section]: code } }   // 섹션별 부분 실패 허용
3. 서버 안에서 섹션 읽기는 병렬(Promise.all / D1 batch). 30 Days active→day 순서는 서버 안에서 처리.
4. 인증·권한은 기존 OIDC 세션, 전 섹션 owner-scoped. 401은 전체 401. 기존 개별 엔드포인트 유지.
5. docs/contracts/home-bootstrap.md에 계약 작성.

[금지] 원격 마이그레이션, 리소스 생성, 비용 변경, 외부 제공자 호출 추가, 프론트 UI 수정, main push, 배포.

[테스트] 섹션별 부분 실패, 401, 다른 사용자 데이터 미노출, 30 Days 없음(null). validate/test/build 통과.
[반환] 변경 파일, 계약 경로, 테스트 결과, 기존 개별 요청 대비 로컬 응답 시간.
```

---

## 3. 30D-READ-01 — 회고 목록 + 항목별 기록 7일

```text
너는 YONGJU OS Control Center의 backend engineer다. prompts/CODEX_BACKEND.md 규칙을 따른다.
기준: codex/mobile-deploy 최신. 새 브랜치 codex/30d-read-01.
계약 근거: docs/contracts/thirty-days-insights.md 의 "Proposed: reflections list" 절.

[배경]
- 인사이트 "회고 모아보기"는 목록 API가 없어 경과일마다 GET …/day 를 한 번씩(최대 30회) 읽는다.
- 기록 탭 "항목별 기록"은 7일을 보여주는데 day 응답의 history가 4일이라, 4일 전 날짜를 한 번 더 읽는다.

[요구사항]
1. GET /api/life/30days/projects/:id/reflections?from=YYYY-MM-DD&to=YYYY-MM-DD
   → 200 { reflections: Array<{ date, dayNumber, body, updatedAt }> } — 본문 있는 것만, 최신순.
   from/to 기본값은 실험 기간, 오늘로 clamp. 오류 규칙은 day 라우트와 동일(401, 남의 프로젝트 404).
2. GET …/projects/:id/day 에 선택 파라미터 historyDays(4–14, 기본 4). history[].days 길이가 그 값이 되고,
   기존 호출(파라미터 없음)의 응답은 바이트 단위로 동일해야 한다.
3. 계약 문서의 해당 절을 "Implemented"로 갱신.

[금지] 스키마 변경 없이 가능해야 한다(필요하면 제안만). 프론트 UI 수정, main push, 배포.
[테스트] 빈 목록, 기간 clamp, 다른 사용자, historyDays 경계(3/4/14/15), 기본 응답 불변. validate/test/build 통과.
[반환] 변경 파일, 테스트 결과. 머지 후 프론트(Claude)가 thirty-days-reflections.tsx와 30 Days 화면을 한 번 읽기로 바꾼다.
```

---

## 4. CAL-CHECK-01 — 홈 일정 체크를 기기 간 공유

```text
너는 YONGJU OS Control Center의 backend engineer다. prompts/CODEX_BACKEND.md 규칙을 따른다.
기준: codex/mobile-deploy 최신. 새 브랜치 codex/cal-check-01.

[배경] 홈 Today의 Google Calendar 일정마다 "했음" 체크가 있다(app/components/v2/calendar/event-checks.tsx).
지금은 기기 localStorage에만 "date|calendarId|eventId" 키로 저장되어 다른 기기에서 안 보인다.
Google Calendar에는 아무것도 쓰지 않는다(앱 내부 기록).

[요구사항]
1. D1 테이블 calendar_event_checks(user_id, date TEXT, calendar_id TEXT, event_id TEXT, checked_at INTEGER,
   PRIMARY KEY(user_id,date,calendar_id,event_id)) — 추가형 마이그레이션 파일만 작성(원격 적용은 하지 않음).
   제목 등 일정 내용은 저장하지 않는다.
2. GET /api/calendar/checks?from&to (≤ 62일) → { checks: Array<{date,calendarId,eventId,checkedAt}> }
   PUT /api/calendar/checks { date, calendarId, eventId, done: boolean, clientMutationId } → 멱등.
3. owner-scoped, 기존 origin 검사 규칙 동일. 90일 지난 행은 쓰기 시 정리해도 된다.
4. docs/contracts/calendar-event-checks.md 작성(로컬 기록을 서버로 옮기는 1회 업로드 절차 포함).

[금지] Google Calendar 쓰기, 원격 마이그레이션 실행, 프론트 UI 수정, main push, 배포.
[테스트] 멱등 PUT, 해제, 기간 제한, 다른 사용자, 401. validate/test/build 통과.
[반환] 변경 파일, 마이그레이션 파일명(원격 적용 필요 여부 명시), 테스트 결과.
```

---

## 5. WEATHER-DAILY-01 — 날짜별 날씨 기록 (날씨별 패턴용)

```text
너는 YONGJU OS Control Center의 backend engineer다. prompts/CODEX_BACKEND.md 규칙을 따른다.
기준: codex/mobile-deploy 최신. 새 브랜치 codex/weather-daily-01.
계약 근거: docs/contracts/thirty-days-insights.md 의 "Proposed: daily weather" 절.

[배경] 30 Days 인사이트에 날짜별 날씨 아이콘과 "날씨별" 달성률 보기를 붙이려 한다.
지금은 weather_cache에 현재 날씨 한 줄만 있어(15분마다 덮어씀) 과거 날짜 날씨가 없다.

[요구사항]
1. GET /api/weather/daily?from&to (KST, ≤ 62일)
   → { ok, location: { label }, days: Array<{ date, code, tempMax, tempMin, precipitationMm }> }
   저장된 날씨 위치 기준. 위치 없으면 404 weather_location_missing.
2. 과거 날짜는 현재 lib/weather/api.mjs가 쓰는 제공자의 과거/일별 엔드포인트로 읽고, 날짜당 한 번만 저장
   (추가형 테이블 weather_daily(user_id, date, location_version, payload, fetched_at)). 같은 날짜 재요청 금지.
   오늘 날짜는 하루가 끝나기 전엔 저장하지 않거나 갱신 가능 표시.
3. 새 API 키·유료 제공자 금지. 제공자가 과거 데이터를 무료로 주지 않으면 구현하지 말고 대안과 함께 보고.
4. 계약 문서 절을 "Implemented"로 갱신.

[금지] 비용 발생, 새 비밀값, 원격 마이그레이션 실행, 프론트 UI 수정, main push, 배포.
[테스트] 캐시 재사용(제공자 1회 호출), 위치 변경 시 분리, 기간 제한, 401, 제공자 실패. validate/test/build 통과.
[반환] 변경 파일, 제공자 엔드포인트와 무료 여부 근거, 마이그레이션 파일명, 테스트 결과.
```
