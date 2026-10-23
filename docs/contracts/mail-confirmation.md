# MAIL-CONFIRM — 내부 확인 상태 API / Claude frontend 계약

2026-10-23. Backend `codex/mail-confirmation`, 기준 UX-18 `9537f5c`.
이 계약의 Confirm은 YONGJU OS에서 사용자가 항목을 확인했다는 표시다. Gmail unread/read, 발송 승인, 업무 승인, 업무 완료와 무관하다. Gmail transport·scope는 추가/변경하지 않는다.

## 실제 경로와 저장 원장

모바일 Worker는 `worker/private-api.mjs`에서 목록과 새 confirm 경로를 직접 라우팅한다. 개발용 framework 경로는 `app/api/library/[id]/confirm/route.ts`이며 같은 handler를 사용한다. 현재 `app/home-reads.ts`의 `/api/library` → `lib/library/library-api.mjs` → `library_items`가 홈 자료 원장이다. `app/home-view.tsx`는 KST 이번 주 `arrivalAt ?? receivedOn`을 정렬해 첫 3건·Show more를 표시한다. 기존 `!readAt`은 내부 열람 상태이며 상세 열람으로 자동 변경되므로 Confirm에 사용하지 않는다.

`library_items.confirmed_at TEXT NULL`을 additive `drizzle/0025_mail_confirmation.sql`로 추가한다. null은 미확인, UTC ISO 8601 서버 시각은 확인 완료. 기존 readAt에서 backfill하지 않는다. PK id와 user_id 조건을 모두 사용한다. id는 매 조회 생성하는 키가 아닌 서버에 영속된 library ID다. Gmail은 기존 `(user_id,message_id)` 원장 및 `(user_id,dedupe_key)` unique로 재수집 시 기존 library ID를 재사용한다. 제목·수신일·thread URL로 다시 매칭하지 않는다. 새 메일은 같은 thread여도 다른 ID다. 기존 single-mailbox/user 계약을 따른다.

Diary LAM section은 기존 message+section dedupe의 별도 자료 행이다. 이번 변경은 각 자료 행의 확인 상태를 관리한다. 동일 원문에서 파생된 다른 section/자료를 일괄 확인하지 않는다. 홈의 전체 M도 기존처럼 자료 행 수다. 이는 mailbox 전체 메일 수가 아니다.

## GET /api/library (기존 목록)

기존 `status=active|unread|archived`, kind/topic/q 및 기본 최대 100행 계약 유지. 모든 item에 다음이 추가된다. `unread` filter/readAt은 종전 열람 기능이므로 Confirm 필터로 사용 금지.

```json
{"items":[{"id":"stable-library-id","confirmed":false,"confirmedAt":null,"readAt":"2026-10-23T01:00:00.000Z","sourceRef":"https://mail.google.com/mail/u/0/#all/source-thread","originalUrl":"https://mail.google.com/mail/?authuser=owner%40example.com#all/source-thread"}]}
```

기존 상세 GET `/api/library/:id`의 `item`에도 confirmed/confirmedAt을 포함한다. 원본 sourceRef는 수정하지 않으며 계정 문맥 원문 링크는 originalUrl(목록) 또는 기존 detail.original.url을 사용한다. 예시 URL은 합성 값이다.

## GET /api/library?view=attention&limit=100&offset=0 (홈 전용)

Claude는 `HOME_URLS.library`와 prefetch/cache 키를 이 URL로 바꾸고 HomeScreen → HomeView에 summary/page를 전달한다. 기존 일반 목록을 다시 클라이언트에서 집계하지 않는다.

- 기본 limit 100, 허용 1–200, offset 기본 0, 0 이상의 safe integer. 미지원 필터·잘못된 값은 400.
- 서버 시각의 KST 월요일 00:00 이상 다음 월요일 00:00 미만. 종전 홈의 이번 주 범위를 유지한다.
- 도착 시각 우선순위: gmail_project_messages.received_at → gmail_imports.received_at → received_on → created_at. 종전 LIST_COLUMNS 재사용. 원문 수신 시각을 수집 시각으로 덮지 않는다.
- archived_at이 null인 로그인 사용자의 모든 자료. 기존 synthetic_confirmed 제외. confirmed/read 상태로 숨기지 않는다.
- summary는 LIMIT/OFFSET 적용 전 같은 전체 cohort에서 계산한다. D1 batch의 동일 transaction snapshot으로 페이지와 집계를 읽는다. 3건만 표시해도 전체 수 유지. 페이지 밖에 확인된 항목도 집계에 반영.
- arrivalAt 내림차순, createdAt 내림차순, id 순서. offset pagination 중 새 동기화가 오면 첫 페이지부터 다시 읽는다.

```json
{
  "ok":true,
  "items":[{"id":"stable-library-id","title":"Mail title","confirmed":false,"confirmedAt":null,"sourceService":"gmail","sourceRef":"https://mail.google.com/mail/u/0/#all/source-thread","originalUrl":"https://mail.google.com/mail/u/0/#all/source-thread","arrivalAt":1792728000000,"readAt":null}],
  "summary":{"unconfirmed":7,"confirmed":0,"total":7},
  "window":{"start":"2026-10-18T15:00:00.000Z","end":"2026-10-25T15:00:00.000Z","timeZone":"Asia/Seoul"},
  "page":{"limit":100,"offset":0,"hasMore":false}
}
```

빈 목록은 items=[] 및 모든 summary=0. offset이 끝을 넘어도 summary는 전체 수다. 원본 목록의 title/source/time/link 등 필드는 그대로 포함된다. summary.total > items.length이면 Show more가 다음 서버 페이지도 가져와야 한다. UI 제목은 `미확인 {summary.unconfirmed} · 전체 {summary.total}` 또는 동등하게 명확한 의미를 사용한다. 0 미확인도 표시한다. Gmail unread라는 표현은 사용하지 않는다.

## POST /api/library/:id/confirm

Content-Type: application/json, body `{}`. 최대 1024 bytes. URL id는 목록의 item.id이며 클라이언트는 userId·확인 시각·메일 제목을 보내지 않는다. bool false/확인 취소 API는 범위 밖이다.

```json
{"ok":true,"item":{"id":"stable-library-id","confirmed":true,"confirmedAt":"2026-10-23T03:00:00.000Z"}}
```

항상 200(첫 요청/중복 동일). UPDATE의 coalesce로 첫 저장 시각 보존, 동시에 여러 번 눌러도 첫 성공 시각 유지. readAt, archivedAt, updatedAt, 본문, URL, 프로젝트·일정·승인 원장에 쓰지 않는다. 보관된 행도 직접 confirm할 수 있으나 홈에는 기존 보관 제외 규칙 적용. 다른 사용자/없는 ID/synthetic은 동일 404로 구분하지 않는다. 서버 저장 후 응답이 유실돼도 같은 요청을 재시도하면 첫 저장 결과를 돌려준다.

## 인증·저장 일관성과 오류

기존 getChatGPTUser의 userId만 사용한다. 모든 SQL은 user_id와 id로 제한. mutation은 Origin이 있으면 앱 origin과 같아야 하며 sec-fetch-site=cross-site 거절. D1 first-primary session을 사용해 다음 새로고침/재로그인 요청도 최신 확인을 읽는다. 성공/오류 모두 Cache-Control:no-store. 브라우저 캐시는 별도 invalidate 필요.

| HTTP | code | frontend 처리 |
|---|---|---|
| 400 | invalid_contract | 잘못된 body/id/페이지, 저장 성공 표시 금지 |
| 401 | unauthenticated | 로그인 안내, 기존 항목 보존 |
| 403 | origin_rejected | 요청 실패, 확인 표시 금지 |
| 404 | not_found | 다른 사용자 여부 노출 없이 목록 재조회 |
| 413 | payload_too_large | 빈 JSON body로 수정 |
| 503 | schema_required | 확인 컬럼 미적용. 저장 비활성 및 이유 표시, localStorage 대체 금지 |
| 503 | storage_unavailable | 저장/조회 실패, 수동 재시도 |

오류 JSON은 `{ok:false,code,...}`. 오류 원문·메일 내용·token을 로그/응답으로 반환하지 않는다. GET 상세의 종전 오류 형식은 유지한다(일반 storage_unavailable 가능). 실패를 confirmed:false 전체 0으로 바꾸지 않는다.

## Claude 상태 전이

| 상태 | 표시/동작 |
|---|---|
| 미확인 | Confirm 활성, confirmed=false/confirmedAt=null |
| 저장 중 | 해당 행 버튼 disabled·진행 접근성 표시, 연속 submit 방지, 행/원문 유지 |
| 확인 완료 | 200 응답의 서버 confirmedAt 사용, 확인 완료 표시·재확인 버튼 비활성. 행 유지 |
| 실패 | 이전 상태 유지, 오류·재시도 표시. 네트워크 결과 불명확 시 먼저 목록 재조회 가능 |

Confirm 성공 후 HomeScreen의 `library.retry()` 또는 기존 `yongju-private-refresh` event로 attention을 재조회한다. `usePrivateRead`는 진행 중 read만 공유하며 성공 데이터는 component state에 남으므로 서버 no-store만으로 화면이 자동 갱신되지는 않는다. 재조회로 서버 summary와 모든 불러온 행을 갱신한다. readAt이나 청록색 점을 확인의 근거로 계속 사용하지 않는다. 확인된 행 자동 숨김/보관 금지. 기존 Archive 링크·동작 유지. Original 자리에 Confirm을 배치하되 기존 originalUrl/sourceRef를 별도 ‘원문 보기’ 링크로 유지. 화면 담당은 Claude이며 이번 backend commit에는 화면 변경이 없다.

## migration·통합·검증

원격 DB 적용은 미승인. 새 컬럼 없으면 정상 자료함 GET까지 schema_required가 되므로 backend 코드를 먼저 운영 배포하지 않는다. 승인된 현재 대상 백업/격리 복원과 migration history 확인 → 승인된 정확한 0025 적용 → backend+Claude UI 같은 소스로 통합·검증 → 승인된 배포 순서다. 기존 Worker는 nullable 새 컬럼과 호환되므로 rollback은 코드만 이전 버전, 컬럼/확인 데이터 보존. DROP·행 삭제·readAt backfill 없음.

`tests/mail-confirmation.test.mjs`: 사용자/메일 격리, 저장·재로그인·D1 재시작, 동시/중복, 기존 Gmail 재수집, 100건 초과 전체 집계·페이지·보관·주간 범위, 저장 장애·schema 부재, migration 기존 자료·백업 복원 보존. 최종 검증과 commit은 `docs/results/MAIL-CONFIRM.md` 참조.
