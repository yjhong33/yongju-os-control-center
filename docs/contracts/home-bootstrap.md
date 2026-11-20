# Home bootstrap (HOME-BOOTSTRAP-01)

`GET /api/home/bootstrap?date=YYYY-MM-DD`

담당: Codex backend. 기준 소스: `codex/mobile-deploy`의 `a9770aa`.
이번 backend 브랜치는 UI를 변경하지 않는다. 이전 UI 작업은 원래 worktree에 보존했다.

## 요청과 인증

기존 Google OIDC 세션 필수. 인증된 userId만 owner로 사용하며 query/header로 owner를 받지 않는다.
인증이 없으면 DB 접근 전에 HTTP 401 `{ "ok": false, "code": "unauthenticated" }`.
섹션에서 401이 발생해도 데이터 없는 전체 401을 반환한다.
`date` 생략 시 요청 시작 시각의 Asia/Seoul 오늘. 실제 달력 날짜만 허용하며 잘못된 날짜,
중복 date, 알 수 없는 query는 HTTP 400 `invalid_contract`. GET 이외는 405.

## 성공 응답 (HTTP 200)

```json
{
  "ok": true,
  "life": { "life": { "domains": [], "goals": [], "projects": [], "journal": [], "executionAvailable": true }, "lamEntries": [] },
  "tasks": { "ok": true, "items": [] },
  "attention": "기존 Attention GET 응답 객체 전체",
  "week": { "ok": true, "item": null, "weekStart": "2026-11-16" },
  "thirtyDays": null,
  "errors": {}
}
```

위 attention 문자열은 자리 설명이며 실제 응답은 기존 GET의 JSON 객체다.
각 필드는 아래 GET의 **JSON body 전체**를 재사용하며 wrapper/필드를 제거하지 않는다.

| 필드 | 기존 GET |
| --- | --- |
| life | `/api/life?view=home` |
| tasks | `/api/tasks?status=open` |
| attention | `/api/gmail/attention?range=all&status=open&category=all&limit=5` |
| week | `/api/weekly-concepts?weekStart=<date가 속한 주 월요일>` |
| thirtyDays.active | `/api/life/30days/active` |
| thirtyDays.day | `/api/life/30days/projects/:id/day?date=<date>` |

`date`는 week 선택과 30 Days day에 적용된다. life의 현재 시점 요약과 Attention의
시각 필터/동기화 상태, active의 날짜는 개별 API와 동일한 현재 시점 의미를 유지한다.

## 빈 결과와 부분 실패

active만 404 `not_found`이면 thirtyDays는 null이며 errors에 추가하지 않는다. 읽기로 초기화하거나 seed하지 않는다.
그 밖의 섹션 실패는 해당 필드를 null로 두고 `errors[section]`에 기계 판독 code를 넣는다.
예: `{ "ok": true, "life": null, "tasks": {...}, "attention": {...}, "week": {...}, "thirtyDays": null,
"errors": { "life": "storage_unavailable", "thirtyDays": "invalid_input" } }`.
day 조회 실패는 `errors.thirtyDays`이며 active만 노출하지 않는다. 모든 섹션이 실패해도 인증 실패가 아니면
HTTP 200, ok:true, 전체 null 및 섹션별 errors다. SQL/예외 message/비밀값을 반환하지 않는다.
원래 code가 없는 5xx/예외는 storage_unavailable, 다른 HTTP 오류는 section_unavailable로 정규화한다.

## 실행·일관성·보안

다섯 섹션은 Promise.all로 병렬 실행하며 30 Days만 active 이후 day를 읽는다.
기존 GET 처리 함수를 같은 프로세스에서 호출한다. HTTP self-fetch는 없다.
Gmail에는 빈 config/transport를 제공하며 이 GET은 저장된 D1 데이터만 읽는다.
날씨·Google Calendar·Gmail provider 호출, 토큰 복호화/갱신, D1 쓰기와 migration은 없다.
각 기존 API의 owner 조건/프로비넌스 필터를 유지한다. 응답은 private, no-store이며 공유 캐시가 없다.
여러 섹션의 단일 원자적 snapshot은 보장하지 않는다. 중복 GET/재시도는 쓰기 없이 동일 계약을 따른다.

## 검증

`tests/home-bootstrap.test.mjs`: 기존 응답 동일성, 섹션별 실패, 전체 실패, 전체 401,
owner 격리, 30 Days 미존재, 날짜/KST/월요일, 병렬 실행, 외부 호출·쓰기 0.
`tests/home-bootstrap-worker.test.mjs`: 빌드된 Worker의 실제 OIDC 경계와 라우팅.
로컬 측정 방법과 결과는 `docs/results/HOME-BOOTSTRAP-01.md`에 기록한다.
D1 스키마 변경 없음. 기존 엔드포인트의 삭제/변경 없음.

