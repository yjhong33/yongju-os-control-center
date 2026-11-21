# Contract — Needs Attention 메일함 (NA-01)

- 상태: Ready for Codex (backend) · 2026-11-11
- TASK: `TASKS/2026-11-11-needs-attention-mailbox.md`
- 디자인: Claude Design 캔버스 "Needs Attention 확장" (아트보드 1–5, 라이트·다크)
- 기준 코드: `codex/mobile-deploy` (7b27831) — `lib/gmail/attention-api.mjs`, `lib/gmail/attention-classifier.mjs`, `lib/gmail/transport.mjs`, `lib/gmail/content.mjs`, `lib/gmail/links.mjs`, `tests/gmail-attention.test.mjs`

## 0. 확정된 제품 결정

| ID | 결정 |
|---|---|
| NA-D1 | 독(하단 탭)에 Attention을 3번째 탭으로 추가: Home · Calendar · Attention · Projects · Settings. 배지 = To confirm 수. |
| NA-D2 | **Promotions(광고·뉴스레터)는 배지 수에 넣지 않는다.** 상태 `open` + 카테고리 `all` 목록에서도 빠지고, `category=promotions`를 고르거나 `status=all`일 때만 보인다. |
| NA-D3 | Home의 Needs Attention 카드는 이번 주 상위 5건 + View all. Promotions는 홈에 나오지 않는다. 기존 `GET /api/gmail/attention?limit=5` 그대로 사용(백엔드 변경 없음, 단 NA-D2 필터는 적용). |
| NA-D4 | 메일 행을 누르면 Gmail 웹이 아니라 앱 안 리더(`/attention/[messageId]`)로 간다. 광고 메일도 전문을 앱 안에서 보여 준다. |
| NA-D5 | 리더의 "원문 보기 · Gmail"은 Gmail 앱을 우선 연다(플랫폼별 링크는 프론트가 만든다). 실패하면 웹 Gmail. |
| NA-D6 | 메일 미리보기·본문 앞의 "알 수 없는 코드"(미리보기 채움 문자, 새어 나온 CSS/엔티티)를 숨긴다. 저장된 원본은 바꾸지 않고, 무엇을 숨겼는지는 사용자에게 보여 줄 수 있어야 한다. |
| NA-D8 | 기존 메타데이터(`sender`, `sender_email`, `subject`, `snippet`, `labels_json` 등)의 D1 저장과 응답의 `senderEmail` 필드는 **지금처럼 유지**한다(신규 행 포함, null로 바꾸지 않음). 발신자 규칙(§7)과 리더의 발신자 표시가 이 값에 의존한다. 금지 대상은 ① 메일 본문의 D1 저장, ② 본문·주소·토큰의 로그 출력이다. (2026-11-11 Codex 설계 검토 질의에 대한 결정) |
| NA-D7 | Gmail 권한은 지금과 같은 `gmail.readonly`만. 메일 발송·라벨 변경·읽음 처리 등 Gmail 쓰기는 하지 않는다. LLM API 호출 없음(D-016). |

## 1. 공통

- 인증: 기존 owner 세션. 미인증 401 `unauthenticated`. Gmail 계정 불일치 403 `gmail_account_mismatch`.
- 응답 헤더: `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`(기존 `json()` 사용).
- 오류 코드·HTTP 상태는 `attention-api.mjs`의 `codeStatus` 표를 그대로 쓴다. 새 코드는 아래에 명시한 것만 추가.
- 카테고리 enum: `action_required | important_information | research_insights | daily_briefing | general | promotions | low_priority`.
  - UI 칩: Reply needed=`action_required`, Important=`important_information`, Research=`research_insights`, Briefing=`daily_briefing`, General=`general`, Promotions=`promotions`. `low_priority`는 칩 없음(`status=all&category=all`에서도 제외).

## 2. `GET /api/gmail/attention` (확장, 하위 호환)

기존 호출(`limit`, `offset`만 사용)은 **지금과 같은 응답**을 유지한다(이번 주 창, offset 페이지). 단 NA-D2에 따라 기존 응답에서도 `promotions`는 빠진다.

새 쿼리 파라미터(모두 선택):

| 이름 | 값 | 기본 | 설명 |
|---|---|---|---|
| `range` | `week` \| `all` | `week` | `all`이면 주 경계 없이 저장된 전체 기간 |
| `status` | `open` \| `all` \| `confirmed` | `all` | `open` = `acknowledged_at IS NULL`, `confirmed` = NOT NULL |
| `category` | 위 enum(단 `low_priority` 제외) \| `all` | `all` | |
| `cursor` | opaque string ≤ 512 | 없음 | `range=all`에서만 허용. `offset`과 함께 쓰면 400 |
| `limit` | 1–100 | 50 | |

규칙:
- 알 수 없는 파라미터·잘못된 값 → 400 `invalid_contract`(기존 동작 유지).
- `range=all`: 정렬 `received_at DESC, message_id DESC`, keyset cursor. thread 당 최신 1건(기존 `thread_latest` 규칙 유지). `hidden_at IS NULL`, 스누즈 중(`snoozed_until > now`)은 제외.
- 고정(pinned) 메일은 `range=all`에서 **첫 페이지(`cursor` 없음)의 `pinned` 배열**로 따로 내려주고 `items`에는 넣지 않는다(키셋 정렬을 깨지 않기 위해).
- `status=open` 또는 `status=confirmed`이면서 `category=all`이면 `promotions`를 제외(NA-D2). `status=all&category=all`은 `promotions` 포함, `low_priority` 제외.
- `snippet`은 항상 §5의 `cleanMailPreview()`를 거친 값. 행마다 `previewCleaned: boolean` 추가.

응답(기존 필드 유지 + 추가):

```jsonc
{
  "ok": true,
  "state": "connected",
  "items": [ /* 기존 publicMessage 형태 + previewCleaned, dueHint */ ],
  "pinned": [ /* range=all 첫 페이지에서만, 같은 형태 */ ],
  "summary": { "total": 48, "unconfirmed": 12, "confirmed": 36 },   // 현재 필터 기준
  "window": { "start": "...", "end": "...", "timeZone": "Asia/Seoul" } , // range=week일 때만, range=all이면 null
  "page": { "limit": 50, "offset": 0, "hasMore": true, "nextCursor": "..." }, // range=all이면 offset 없음
  "sync": { /* 기존 그대로 */ }
}
```

`dueHint`(SHOULD, Phase 2에서 채워도 됨. 없으면 `null`):

```jsonc
{ "date": "2026-11-20", "text": "11/20 기한", "source": "subject" | "snippet" }
```
- 제목·스니펫의 날짜 표현을 규칙 기반으로 찾은 **추정값**. UI는 "기한 11/20" 배지로 보여 주고 틀릴 수 있음을 전제로 한다.

## 3. `GET /api/gmail/attention/summary` (신규)

독 배지와 카테고리 칩 개수용. 가벼운 쿼리 1–2개.

```jsonc
{
  "ok": true,
  "state": "connected",
  "badge": 12,                       // range=all, status=open, promotions·low_priority 제외, hidden/스누즈 제외
  "byCategory": {
    "action_required": { "total": 9, "unconfirmed": 3 },
    "important_information": { ... }, "research_insights": { ... },
    "daily_briefing": { ... }, "general": { ... }, "promotions": { ... }
  },
  "sync": { "lastSuccessAt": 0, "failureCode": null, "moreAvailable": true }
}
```
- Gmail 미연결이면 `200 { ok: true, state: "not_connected", badge: 0, byCategory: {} }`(배지를 숨길 수 있게 오류로 만들지 않는다).

## 4. `GET /api/gmail/attention/:messageId/content` (신규)

리더용 본문. 요청할 때만 Gmail에서 읽는다(`transport.read`, `format=full`, 기존 readonly 범위).

- `messageId`는 `safeId` 검사. 이 owner의 `gmail_attention_messages`에 없는 id → 404 `not_found`(Gmail에 직접 묻지 않는다).
- **본문을 D1에 저장하지 않는다.** 응답 `no-store`.
- 크기 상한: 정리 후 HTML 512 KB. 넘으면 잘라내고 `bodyMayBeTruncated: true`.

```jsonc
{
  "ok": true,
  "messageId": "...", "threadId": "...", "rfc822MessageId": "<abc@example.com>" | null,
  "subject": "...", "from": { "name": "...", "email": "..." }, "to": [{ "name": null, "email": "..." }],
  "receivedAt": 0, "category": "promotions", "labels": ["CATEGORY_PROMOTIONS", "UNREAD"],
  "html": "<div>…sanitized…</div>" | null,   // text/html 파트가 없으면 null
  "text": "…plain text…",                      // 항상. html만 있으면 htmlToSafeText 결과
  "cleaned": { "count": 2, "kinds": ["preheader_filler", "css_text"], "removedPreview": "…≤500자…" },
  "images": { "remote": 7, "trackingRemoved": 2 },
  "links": 4,
  "attachments": [{ "filename": "a.pdf", "mimeType": "application/pdf", "byteSize": 12345 }],   // 메타데이터만
  "originalUrl": "https://mail.google.com/mail/?authuser=...#all/<id>",
  "bodyMayBeTruncated": false
}
```

HTML 정리(서버, 허용 목록 방식):
- 제거: `script`, `style`의 바깥으로 새는 텍스트, `iframe`, `object`, `embed`, `form`, `input`, `button`, `link`, `meta`, `base`, SVG 내 스크립트, 모든 `on*` 속성, `javascript:`/`data:`(이미지 제외)/`vbscript:` URL.
- 인라인 `style` 속성과 `<style>` 블록 안의 CSS는 메일 레이아웃 유지를 위해 **허용하되**, `url()`·`expression()`·`@import`는 제거.
- 원격 이미지: `src`를 `data-remote-src`로 옮겨 기본 차단. 1×1/0×0 또는 `display:none` 추적 픽셀은 아예 제거하고 `images.trackingRemoved`에 집계.
- 링크: `href`만 남기고 `target="_blank" rel="noopener noreferrer nofollow"` 부여.
- 본문 시작부에 §5 규칙을 적용(첫 텍스트 노드들).

새 오류 코드: `gmail_body_too_large`는 쓰지 않는다(잘라서 200). `gmail_source_missing`(404)은 Gmail에서 메일이 지워졌을 때.

## 5. 미리보기 정리 `cleanMailPreview(text)` (신규, `lib/gmail/preview-clean.mjs`)

순수 함수. 반환 `{ text, removed: { count, kinds, preview } }`.

| kind | 대상 |
|---|---|
| `preheader_filler` | U+034F, U+200B–U+200D, U+2060, U+FEFF, U+00AD, U+2007, U+00A0이 3개 이상 연속(사이 공백 포함) |
| `entity_text` | 글자로 남은 `&zwnj;` `&nbsp;` `&#847;` `&#8203;` 등 엔티티 반복 |
| `css_text` | 텍스트로 새어 나온 `@media …{…}`, `.class{…}`, `#id{…}`, `<!--[if mso]>…<![endif]-->` |
| `view_in_browser` | 맨 앞 한 줄의 "View in browser", "웹에서 보기", "이메일이 보이지 않으면" 류 |

- 적용 위치: (a) 수집 시 `classifyAttentionMessage`의 `snippet`, (b) 읽기 시 `publicMessage`(기존 행도 즉시 정리되도록), (c) §4 본문 시작부.
- 정리 후 빈 문자열이면 원래 텍스트에서 제어문자만 뺀 값으로 되돌린다(내용을 통째로 지우지 않는다).
- 실제 사용자 메일 샘플이 없으므로, 테스트 픽스처는 대표 패턴으로 만들고 "실메일 검증 필요"를 결과 보고에 남긴다.

## 6. 분류기 변경 — `promotions`

- `labels`에 `CATEGORY_PROMOTIONS`가 있거나, 기존 `newsletter` 조건이면서 research/important/action 신호가 없으면 `promotions`.
- `promotions`는 `is_attention=1`로 저장(목록에 나오도록)하되, 배지·`status=open&category=all`에서는 §2 규칙으로 제외.
- 기존 행 재분류: 저장된 `labels_json`·`subject`·`snippet`만으로 가능한 범위에서 1회 마이그레이션(또는 읽기 시 재계산). `List-Id` 헤더는 저장돼 있지 않으므로 그 신호는 다음 sync부터 반영된다는 점을 결과에 기록.
- `reason` 문구도 기존처럼 "규칙 기반, LLM 아님"을 유지.

## 7. Phase 2 (같은 TASK의 후속, 따로 PR 가능)

- `POST /api/gmail/attention/:messageId/category` `{ "category": "<enum>" }` — 이 메일만 카테고리 수정. 컬럼 `category_override` 추가.
- 발신자 규칙: `GET/POST/DELETE /api/gmail/attention/sender-rules` `{ senderEmail, action: "hide" | "category", category? }`. 새 테이블 `gmail_attention_sender_rules(user_id, sender_email, action, category, created_at, version, UNIQUE(user_id, sender_email))`. 수집·읽기 시 적용.
- `dueHint` 채우기.

## 8. 이미 있는 것 (재사용, 변경 없음)

- `POST /api/gmail/attention/:id/acknowledge | hide | snooze | pin` — Triage의 Confirm/나중에, 리더의 확인에 그대로 사용. Triage "나중에" 프리셋(오늘 저녁/내일 아침/다음 주)은 프론트가 `snoozedUntil`로 환산.
- `POST /api/gmail/attention/sync` `{ rescan? }` — "Load older mail" 버튼이 이 엔드포인트를 호출(20건, 5분 제한 그대로).

## 9. 프론트 측 책임 (Claude, 참고)

- `nav-config.mjs`에 Attention 탭, `/attention`, `/attention/[messageId]` 화면, 홈 카드 5건 + View all.
- 본문은 `iframe sandbox`(스크립트 불허) + `srcdoc` + CSP(`default-src 'none'; style-src 'unsafe-inline'; img-src data:`; "이미지 표시" 시 `https:` 추가하고 `data-remote-src`→`src`).
- 다크모드: 앱 바깥 UI는 Midnight 토큰, **메일 본문은 흰 카드 위 원래 색**(반전하지 않음).
- "원문 보기 · Gmail": Android는 Gmail 패키지 intent + `browser_fallback_url`, iOS는 `googlegmail://` + 웹 fallback, 데스크톱은 `originalUrl`. **특정 메일로 바로 열리는지는 실기기 검증 전까지 가설.**

## 10. 테스트(백엔드)

- 하위 호환: 기존 `limit/offset` 호출 응답 형태 불변(단 promotions 제외) — 기존 `tests/gmail-attention.test.mjs` 통과.
- `range=all` 키셋 페이지네이션: 중복·누락 없음, `offset`+`cursor` 동시 사용 400.
- `status`·`category` 조합 표(특히 NA-D2) 단위 테스트.
- `summary.badge`가 promotions·low_priority·hidden·스누즈 중을 제외.
- `content`: 다른 owner의 messageId 404, 스크립트·on*·javascript: 제거, 추적 픽셀 제거, 원격 이미지 `data-remote-src` 이동, 512 KB 절단, D1에 본문 쓰기 없음.
- `cleanMailPreview`: 각 kind 픽스처, 빈 결과 시 원문 복귀, 정상 한국어/영어 문장은 변경 없음.

## 11. 변경 기록 — Gmail에서 지운 메일 (2026-11-12, 사용자 요청으로 Claude가 서버 쪽까지 수정)

- 문제: 저장 후 Gmail에서 삭제·휴지통·스팸 처리된 메일이 Attention에 남음. 동기화가 history의 `messagesAdded`만 받고, 대상이 아니게 된 기존 행을 그대로 두었기 때문.
- 변경(`lib/gmail/attention-api.mjs`, `lib/gmail/transport.mjs`):
  - history 요청에 `messageDeleted`, `labelAdded` 추가. 삭제되었거나 `TRASH`/`SPAM` 라벨이 붙은 메일은 기존 `hidden_at`으로 숨김.
  - sync마다 숨겨지지 않은 저장 행 10건(`synced_at` 오래된 순)을 metadata로 재확인해, history 밖에서 지워진 메일도 정리. 남아 있으면 `labels_json`·`synced_at` 갱신.
  - `GET …/content`에서 404 또는 `TRASH`/`SPAM`이면 숨기고 `gmail_source_missing`(404) 반환.
  - sync 응답에 `removed` 개수 추가.
- 데이터 삭제·스키마 변경 없음(행 유지, `hidden_at`만 설정). 새 OAuth 범위 없음(readonly 그대로).
- 테스트: `tests/gmail-attention-removed.test.mjs`.
- 범위 밖: Gmail에서 보관(archive)만 한 메일은 기존 정책대로 계속 표시됨(받은편지함 밖 메일도 수집하는 넓은 쿼리).

## 12. 결정 변경 — 앱에서 삭제 (2026-11-12, 사용자 요청)

- NA-D7("Gmail 쓰기 없음")을 다음으로 좁혀 바꾼다: **사용자가 Settings에서 직접 켠 경우에만** Attention의 Delete가 메일을 Gmail **휴지통으로 이동**한다(Gmail에서 30일 복구 가능). 영구 삭제·발송·라벨 변경은 하지 않는다.
- 권한: 기본은 여전히 `gmail.readonly`. `GET /api/gmail/connect?access=modify`로 다시 연결하면 `gmail.modify` 하나만 요청한다. 모든 읽기 경로는 두 범위 중 하나를 허용(`isGmailReadScope`), 상태 `scope`는 `gmail.readonly` | `gmail.modify`.
- API: `POST /api/gmail/attention/:messageId/trash` `{}` → Gmail `messages.trash` 후 `hidden_at` 설정. `gmail.modify`가 아니면 403 `gmail_scope_insufficient`. `GET …/summary`에 `canDelete`.
- 자동 동기화: Attention 동기화가 프로젝트 라벨 동기화 결과와 무관하게 실행(이전에는 그쪽이 실패하면 Attention이 멈춰 삭제 정리가 돌지 않음). 재확인 10 → 40건.
- Google OAuth 동의 화면에 `gmail.modify`가 없거나 앱이 미검증이면 Google이 경고하거나 막을 수 있다 — 사용자 콘솔 설정 영역.
- 테스트: `tests/gmail-attention-removed.test.mjs`.
- 2026-11-12 추가: `POST /api/gmail/attention/:messageId/untrash`(삭제 직후 Undo, `gmail.modify` 필요, `hidden_at` 해제). `GET /api/gmail/connect?access=modify&returnTo=/attention?m=…`는 동의 후 그 화면으로 돌아옴(`/attention`·`/settings`만 허용, HttpOnly 쿠키 10분).
- 2026-11-12 수정(버그): 동의 콜백이 받은 범위와 관계없이 `gmail.readonly`를 저장해 Delete가 계속 꺼져 있던 문제 → 실제 부여된 범위를 저장. 토큰 `scope`가 여러 값을 가질 수 있어 `normalizeGmailScope`(readonly·modify만 허용, modify 우선)로 판정. 콜백 실패는 JSON 대신 돌아갈 화면으로 `?gmail_error=<code>` 리디렉트(`gmail_modify_not_granted` 신설: Delete를 켜려 했는데 Google이 읽기 전용만 줌), 성공 시 `?gmail=authorized[&delete=on]`. 돌아갈 화면 허용: `/`, `/attention…`, `/settings…`.

## Inbox scope and Gmail label tabs (2026-11-22, user request)

- `GET /api/gmail/attention` accepts `scope=inbox` (every stored received message, newest per thread, not hidden or
  snoozed; trashed/spam mail already leaves the store) and `label=<id>` (a Gmail label id: system `INBOX`-style or the
  user's own `Label_123`). The cursor carries scope and label; a cursor from another view is `400 invalid_contract`.
  Default (no `scope`) keeps the attention cohort unchanged.
- `GET /api/gmail/attention/summary` adds `labels: [{ id, total, unconfirmed }]` for the user's own labels on received mail.
- Sync now keeps the user's own label ids (`Label_\d+`) in `labels_json` (no schema change). Messages stored earlier get
  them when Gmail reports a label change or the message is re-read.
- UI: the Attention tab lists received mail with tabs All + labels (names from `GET /api/gmail/labels`).
- Tests: `tests/gmail-mailbox.test.mjs` (inbox scope, label filter + cursor, summary labels), `tests/ios-look.browser.mjs`.

## 2026-11-22 (2) — sync budget, labels outside the Inbox

User report: "Needs Attention doesn't sync" and "the Daily label isn't there".

- **Sync budget.** A sync read metadata for every listed message (latest 20 + backfill 20 + history) plus 40 re-checks,
  about 65 Gmail calls; Workers allow 50 external subrequests per invocation, so once the mailbox was large every
  sync failed. Now every Gmail call of `POST attention/sync` stays within 46: new mail first (latest, history, then
  backfill), then listed mail not read for 10 minutes, then re-checks. Backfill and history only advance when all their
  new mail was read, so nothing is skipped (`tests/gmail-attention.test.mjs`, budget tests).
- **Attention needs the Inbox.** scope `attention` (Home, badge) now also requires the `INBOX` label: archived mail is
  handled, and label mail that skips the Inbox never counts.
- **Label tabs.** `GET attention?scope=inbox&label=Label_n` lists that label's mail in and out of the Inbox (never
  Trash/Spam); `summary.labels` counts the same. The client shows every user label from `GET /api/gmail/labels` that
  has mail.
- **New `POST attention/label-sync {labelId}`** (`Label_\d+`): refresh + profile + one label list + at most 20 metadata
  reads; stores only mail not yet stored (`ON CONFLICT DO NOTHING`, same classification); returns
  `{ ok, labelId, listed, stored }`. The Mail screen calls it when a label tab opens (at most every 5 minutes per label).
- `POST attention/recheck` also returns `gone` (deleted/trashed); `removed` keeps its meaning (gone or archived).
  A label tab drops only `gone`.
- No schema change, no new scope (read-only list/metadata as before).
- Fix (same day, user: "the Daily tab isn't shown"): Gmail's `labels.list` carries no message counts (`messagesTotal`
  reads 0), so filtering tabs by "has mail" hid every label without stored mail — Daily included. The Mail screen now
  shows every user label; opening one runs `label-sync`. `tests/ios-look.browser.mjs` uses count-less labels.
