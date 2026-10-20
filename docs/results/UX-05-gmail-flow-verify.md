# UX-05 — Verifying the user flows after the real Gmail integration (Claude → Codex handoff)

- Author: Claude Code, 2026-10-21. Branch: `claude/UX-05-gmail-flow-verify`. Verified on `origin/codex/mobile-deploy` at 6b9b6bf (the deployed source), then **rebased onto Codex's 81d9e93 (`fix: complete UX-05 Gmail project flow`) and verified again**.
- **Not deployed and not pushed to `codex/mobile-deploy`.** Codex integrates and deploys.
- Contract reference: `docs/contracts/ux-04-work-projects.md` (Codex). No server, schema, migration, auth or workflow file was changed.

## Verification method and limits

| Item | Method | Limit |
|---|---|---|
| Server and API | Built Worker (`dist/server`) + Miniflare + an isolated D1 with every migration through 0020 + a synthetic owner session. **All site APIs are the real code.** | Not the remote trial D1 or the deployed Worker |
| Google | Only the Google endpoints (`oauth2.googleapis.com/token`, `gmail.googleapis.com`, `accounts.google.com` consent) are answered by a **local fake with synthetic data**. Gmail's real empty-label response shape (no `messages` field) is reproduced. | **This is not evidence of live Gmail access.** The trial Worker still lacks the Gmail OAuth settings and owner consent (Codex UX-04 report). |
| Scheduled runs | Only checked that the `/api/project-programs/reminders` response is displayed as is | No Cron run was observed |
| User data | Synthetic projects and mail only. No user work records were read or changed. | — |

## Defects reproduced and fixed (frontend)

| # | Symptom (reproduced) | Cause | Fix |
|---|---|---|---|
| 1 | **Every project detail screen crashed** with "화면을 불러오지 못했습니다" (`ReferenceError: module is not defined`), including the deployed source | `projects-screen.tsx` `<details open={!module}>`; TypeScript passes it because of Node's global `module` type | Changed to `screenModule`. Codex made the same fix in 81d9e93, so it is identical after the rebase |
| 2 | "Gmail 읽기 연결" is a Next `<Link>`. The router fetches the API as RSC (`?_rsc`), which creates an **extra OAuth state** and doesn't reliably navigate | Client navigation to an API route | Full-page navigation via a GET `<form>` (one connect request, verified) |
| 3 | Every Gmail, mail-request and program form field had no border, and labels and selects ran onto one line | `.v2-field` is not defined in CSS | Added `.v2-field` rules matching the existing `.v2-label`/`.v2-control` look |
| 4 | Errors shown as raw codes, e.g. "요청 실패 (gmail_rate_limited)" or "HTTP 503" | No message mapping | `gmail-errors.ts`: plain Korean messages; the code stays in `data-code` |
| 5 | At 390, a candidate row with three buttons squeezed the title to one character wide (vertical text) | `v2-row` does not wrap | `.v2-mail-action` lets the buttons wrap below the title |
| 6 | After a to-do was completed or cancelled in the 할 일 tab, the mail list still showed "프로젝트 할 일" with 완료/취소 buttons. A to-do cancelled in the 할 일 tab could not be restored later | The action's state doesn't follow the step's state | The shown state comes from the linked step (`/api/projects/:id/steps`). A step cancelled from the 할 일 tab gets "할 일 복원" (steps PATCH `archived:false`) |
| 7 | When a confirmed due date was quoted as "11월 5일까지", the save button was disabled with no reason given | Server rule: the quote must contain the date in `YYYY-MM-DD` form | Added a hint below the field ("2026-11-05 형식… 아니면 ‘날짜 확인 필요’") |
| 8 | Settings › 연결 한눈에: Gmail said "Study·Daily → Lam" (out of date), the link was `#gmail-h` (no such anchor), 알림 said "없음" | Copy left over from UX-04 | Gmail: "직접 고른 라벨…", `#gmail-projects-h`. 알림: from `reminders`/`alerts` — "예약 확인 실행 전" until a run succeeds, then the last check date or a failure, plus the unread count; "휴대전화 푸시는 없습니다" |
| 9 | After mail had been read, the UI still said "첫 읽기 전" or "아직 가져온 메일 없음" (server item A) | Wording asserted something it could not know | "동의 완료" (no claim that nothing has been read) |
| 10 | 지원사업 tab said "자격 확인은 ‘할 일’ 탭의 후보에서 등록", but those candidates were removed in the integration | Leftover copy | "‘할 일’ 탭에 직접 추가" |

## Requests for Codex (server — not changed here)

`tests/ux05-gmail-flows.browser.mjs` prints these under `OBSERVED`. They are not asserted, so the test keeps passing after the fixes.

- **A. `POST /api/gmail/sync-label` does not update `gmail_connection.last_read_at`/`state`.** After a successful read, status stays `authorized_read_pending`, so the settings badge never reaches "최근 앱 읽기 성공". Suggestion: on success, update the connection the way `sync` does.
- **B. An empty label fails with 503 `gmail_unavailable`.** Gmail `users.messages.list` returns `{"resultSizeEstimate":0}` with no `messages` field for an empty label, and the check `!Array.isArray(page.messages)` rejects it. Suggestion: treat a missing field as `[]`, so the result is "새 자료 0건".
- ~~**C. `evidence_ref` of an accepted step is the message ID.**~~ **Fixed by Codex in 81d9e93** (now `original_url`; confirmed after the rebase).
- **D. The step note starts with the English text "Gmail request • …"** and is shown as is in 할 일. Suggestion: "메일 요청 · …" or the quote only.
- **E. After the step is completed or cancelled through `/api/projects/:id/steps`, `project_mail_actions.state` stays `open`.** The screen now shows the step's state (fix 6), but syncing on the server, or deriving the state, would keep the ledger consistent.
- **F (policy check).** A confirmed due date requires the `YYYY-MM-DD` string in the quote, so Korean dates like "11월 5일" can only be saved as "확인 필요". The UI explains this, but if this isn't the intended policy, please review it.

## Verification results (local, 2026-10-21)

| Check | Result |
|---|---|
| `tests/ux05-gmail-flows.browser.mjs` (new) | PASS: not connected → consent (gmail.readonly only, one request) → user labels only (system labels excluded) → explicit binding (no import on binding alone) → 429 message → retry, 2 items → re-read, 2 duplicates → empty label → mail → candidate (date-format hint) → edit → accept → 할 일 (due 11/5) → second candidate dismissed, reloaded, restored (no to-do created) → cancel and restore in the mail list → complete/cancel in 할 일 reflected in the mail list → patent originals (https, `noopener noreferrer`) → program stays "확인 전"/"예약 확인 대기" with the date-save button disabled → 지원사업: 2026 "(참고)" and 2027 "공고 미발표", no submit or payment button → settings 알림 "예약 확인 실행 전" → 390/834/1440 × light/dark: no horizontal scroll, no white surfaces in dark, request titles at least 160px wide, 0 page errors |
| ux02 / ux03 / ux04 browser | PASS. They had been failing because of defect 1 and stale tests. Updates: ux02/ux03 now use the real `/api/project-modules` instead of a mock; after the rebase, ux04 uses **Codex's 81d9e93 version as is** (the mail candidate → accept flow) |
| Lam (ux02/ux03) | Date and content views, lesson/quiz/provided answers/my answer kept apart, mail HTML stays inert, scroll, view and search kept after back navigation, 390/834/1440 light+dark |
| `node --test tests/*.test.mjs` | 398/398 pass |
| `tsc --noEmit` · `pnpm lint` · `validate:project` · `git diff --check` · `pnpm build` | Pass · 0 errors (the existing 29 warnings; none added) · pass · pass · pass |
| Evidence | `docs/evidence/ux-05/*.png` (390 not connected/consented, patent mail and documents, 390 dark, 834 light, 1440 dark settings) |

`tests/oidc-worker-fixture.mjs` gained an optional `outbound` handler and `dispatch`. They are backward compatible, and existing tests are unchanged.

## Not completed (needs real conditions)

- Live Gmail OAuth, label selection and import: needs the Gmail settings on the trial Worker and owner consent.
- The first real weekly and daily Cron runs: no evidence yet. The screen keeps showing "예약 확인 실행 전".
- An authenticated check on the deployed site: not done.
