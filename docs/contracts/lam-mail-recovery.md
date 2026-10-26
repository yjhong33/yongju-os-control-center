# LAM mail recovery — backend contract (2026-10-26)

Owner of this change: Codex. Claude `claude/UX-24-lam-mail-coverage` worktree has uncommitted `lam-project.tsx`/`v2.css`; those are preserved and not integrated or rewritten. Base is deployed mobile-deploy 288799a.

## Extraction
Only existing Daily/아침 다이어리 subject families and explicit LAM Day headings produce lessons. `D · Lam FPE 스터디 — Day 29`, `D · Lam FPE — Day 30`, normalized spaces, separators and optional section prefix/FPE/스터디 are accepted. HTML requires a real heading; same-level next section ends the lesson. Plain-text prefixed market/schedule/HR/startup/briefing feedback sections also stop extraction. Schedule/market/HR announcements are not lessons. Explicit lesson date is separate from received date; no inferred lesson date from received time. Existing sectionKey format is retained.

## Bounded recovery
`GET /api/gmail/reprocess-learning` is a minimal authenticated operational form, not a replacement learning screen. `POST` accepts JSON `{labelId, messageIds:[...up to 3 unique immutable IDs...]}` or same-origin form fields (whitespace-delimited IDs). No inbox search/list, cursor reset, attachment read, schedule extraction or Gmail mutation. Origin is mandatory; existing Gmail readonly scope, mailbox profile, selected active Daily/Study learning binding, existing label ID/name, message label membership, self From/To and digest subject are checked. Existing connection generation and binding/project are guarded for every write. Unknown/other-owner selections fail closed.

Only missing sections are appended. Existing source/library/user answer/note/read/archive/completion records are never updated. Exact original content retry is duplicate. A changed same-message+section body is an append-only revision with content-hash dedupe and `relatedLibraryId`; existing records stay on the original ID. New originals store sourceBodyHash so user annotations do not manufacture source revisions. Legacy sections without source hashes use existing body as conservative comparison. Separate correction/supplement messages retain their own message identity, original source link and relation metadata.

## Response and UI meanings
`state=manual_recovery_completed`, `scheduledRun=false`, `recordsPreserved=true`, results per message (`importedSections`/`duplicateSections`/`skipped`), and saved `lessons` metadata. `source` follows actual transport (`mock` vs `google_remote`). Partial failures can preserve earlier inserted sections; retry safely deduplicates. No claim of global sync or scheduler success.

`GET /api/gmail/lessons` retains all old fields plus optional `relatedLibraryId`; `deliveryKind=revision` indicates a separately saved source revision, `supplement` a separately sent supplement. `buildLessonIndex` carries `gmailRelation`/`deliveryKind` from section metadata. Lesson ID is the stable library ID; records remain joined by existing Day contract, not reset on import. Existing sourceKind/completeness/lessonDate/receivedAt/sectionKey remain usable by Claude UX-24. `inline_section` means a bounded source block; generated lesson content is not evidence of user study completion.

## Label delivery
The app Gmail token remains readonly. It never assigns Gmail labels. Existing connector corrected only the 10/25 and 10/26 self-addressed Daily messages. A Gmail delivery filter now matches self From + self To + subject Daily 브리핑, applies only existing Daily label, with no archive/read/star/delete/forward action and no retrospective bulk application. No test mail was sent. This safeguards label delivery independently of the external generator; future natural arrival and server Cron success require separate evidence.

## Validation
Synthetic regression: tests/lam-mail-recovery.test.mjs and tests/ux18-gmail-learning.test.mjs. Operational evidence/result: docs/results/LAM-MAIL-RECOVERY.md. Private originals remain outside Git.
