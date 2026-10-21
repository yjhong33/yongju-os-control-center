# UX-09 — Frontend ↔ backend contract (Claude → Codex)

- Author: Claude Code, 2026-10-21. Frontend branch: `claude/UX-09-mobile-density` (base `origin/codex/mobile-deploy` 6ac38cf).
- No server route, schema, migration, auth or secret was changed. Items 1–2 are **new backend requests**: the UI already
  calls them and shows an honest disabled or absent state until they exist. Items 3–4 record frontend decisions that touch
  existing contracts.

## 1. Patent schedule "확인" — `GET/PUT /api/patent-schedule` (new, requested)

Used by `usePatentReviews` / `Schedule` in `app/components/v2/project/project-workspace.tsx` (patent project, 일정 tab).
Same shape and rules as your UX-08 `/api/lam-onboarding`, so `lam-review-api.mjs` can likely be generalised.

| Call | Request | Response used by the UI |
|---|---|---|
| Read | `GET /api/patent-schedule?projectId=<patent project id>` | `{ ok: true, items: [{ ...PATENT_CASE.timeline item (date, text, certainty, url), sourceId, sourceRevision, reviewed, reviewedAt, version }] }` |
| Toggle | `PUT /api/patent-schedule/<sourceId>` `{ projectId, sourceRevision, reviewed: boolean, expectedVersion }` | `{ ok: true, item: { …same row… } }` |

- Owner-scoped. The project must be linked to the `patent` module (`404 project_not_found` otherwise). CAS on `version`. `source_revision_conflict` when the timeline item changed. No external writes.
- Only `certainty: "expected"` items show the "확인 필요" button. "확인" means the owner checked the date; it **does not** make the date confirmed (the row keeps "안내 기준 예상일 · 확정 아님"), and it never changes mail, to-dos or Calendar.
- UI behaviour (implemented): optimistic move to "확인한 일정", with the message "…확인했습니다. 아래 ‘확인한 일정’으로 옮겼습니다" and **되돌리기**; "확인 취소" in that section. A failed PUT restores the row and says "원래 상태로 되돌렸습니다". `version_conflict` re-reads. A passed date is never treated as checked.
- Until the route exists, GET answers 404 (anything other than `project_not_found`): the buttons are disabled with "확인 저장은 서버 연결 후 사용할 수 있습니다." Nothing is kept in the browser.
- Please add a stable `sourceId` to each `PATENT_CASE.timeline` item (as you did for `ONBOARDING_ITEMS`). This branch did not edit `lib/projects/patent-snapshot.mjs`.

## 2. Project mail list fields — `GET /api/gmail/project-messages` (additive, requested)

The redesigned 메일 자료함 (`project-mail-workspace.tsx`, `mail-thread.tsx`) answers "누구에게서 / 내가 보냈나 / 무슨 내용" **only when the data says so**. Today the API returns `messageId, threadId, labelId, category, receivedAt, subject, originalUrl, libraryId, hasAttachment`, so the list shows subject, date, conversation size, attachments and category, and nothing about the sender.

Requested optional fields per item (all read from the Gmail message headers at import; no new scope beyond `gmail.readonly`):

| Field | Meaning | UI |
|---|---|---|
| `from: { name, email }` | `From` header | sender name (or email) on the row and the mail header |
| `to: [{ name, email }]` | `To` header | "받는 사람 …" for sent mail |
| `direction: "received" \| "sent"` | `sent` when the message carries Gmail's `SENT` label (not guessed from addresses) | badge 받은 메일 / 보낸 메일 |
| `snippet` | Gmail's `snippet` (provider text, not a summary) | 2-line preview under the subject |

- The fields are typed as optional and rendered only when present (checked with a test mock). No client-side guessing.
- Search now filters by subject (and by sender once `from` exists). A server-side `q=` is not needed while a project has fewer than ~200 mails.

## 3. Mail body rendering (existing detail API, unchanged)

- `GET /api/gmail/project-messages/:id` returns `bodyIsInertText: true`. The UI renders it with the existing `RichText` (React text nodes only: no HTML, no scripts, no remote images; markdown tables become scrollable tables; long lines wrap).
- **Root cause of the reported widening:** the body was in `<pre class="v2-mail-plain">` with no CSS, so `white-space: pre` kept long URLs, unbroken strings and table rows on one line. With the synthetic long mail the page became 3873px wide at 390px. Fixed in CSS (`.v2-mail-body`: `overflow-wrap: anywhere`, `min-width: 0`, images fit, table-only horizontal scroll) → page width = viewport.
- If you later store sanitised HTML, keep it server-sanitised and tell me the field. The same container rules apply (`img { max-width: 100% }`, wide tables scroll in place).

## 4. Weather attribution (weather.md)

- weather.md requires the Open-Meteo CC BY 4.0 credit and says "홈은 기준 시각과 출처 링크를 함께 표시한다". The user asked to remove "Open-Meteo" from the home line. It is now in the weather details on home (one tap: feels-like · precipitation · base time · **출처 Open-Meteo (CC BY 4.0)** link) and still in 설정 › 날씨. CC BY allows credit "in any reasonable manner", so I consider this compliant. **Please confirm or update weather.md**; if you decide the credit must be visible without a tap, it's a one-line change in `home-weather.tsx`.

## 5. Calendar add (existing contract, frontend only)

- "+ 일정" always opens the form. Fields: 제목, 날짜, 종일, 시작·종료, 장소, 메모, and **캘린더 = Google 기본 캘린더** (fixed by the contract). Saving is enabled only when `status.canCreate` (or `canEdit` when editing). Otherwise the form shows the reason (not configured / not connected / 다시 연결 / 수동 생성 꺼짐) with a link to 설정, and the save button is disabled. States: 저장 중… → success only after the server re-read → error message with the input kept; `calendar_unknown` → 결과 확인 (no resend).
- Lam 리터치 items carry their linked material client-side: lessons from `/api/library` + `buildLessonIndex`, and study-record review dates matched to the lesson with the same Day. No API change.
