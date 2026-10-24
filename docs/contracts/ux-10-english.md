# UX-10 shared English UI and data contract

Extends UX-09 without changing route, method, auth, owner isolation, idempotency, review CAS or external write limits. Codex owns server responses/auth/data; Claude owns UI and lib/integrations presentation helpers. No parallel rewrite of Claude's screen files.

## Glossary
| Meaning | English label | Machine/source value |
|---|---|---|
| Home arrivals requiring attention | Needs Attention | same KST weekly arrival query; not a task-completion count |
| User review pending or source revision changed | Needs Review | reviewed=false / needsReview=true |
| Explicit user acknowledgment | Reviewed | reviewed=true; undo supported |
| Actual source-confirmed date | Confirmed | certainty=confirmed / datesConfirmed; never derived from review or elapsed time |
| Learning display name | RAM Retouch | lam_study, module lam, lesson/library IDs unchanged |
| Source lacks actual date/material evidence | Materials not linked | null/unlinked; distinct from No events |

## Language boundary
- English: app-defined headings, actions, state labels, validation/error text, server fallback HTML, app-generated notifications and accessibility descriptions.
- Verbatim: mail subject/body/attachment filename, account/alias/header values, user project/document/note content, provider event titles, actual lesson topics, source institutions/proper nouns and collected source text. Never detect “translation missing” from Hangul in these fields.
- No database UPDATE/translation/backfill for language. Significant source fields and sourceRevision hashes stay unchanged. Do not translate survey-derived source titles or summaries in place; label the surrounding UI in English.
- Machine enums, error codes (including case), IDs, JSON field names, provider scopes, OAuth state/nonce/PKCE and returnTo are unchanged. Human-readable error/fields values become English; HTTP status and validation rules remain identical. Frontend displays code-mapped English fallback; never dumps provider/internal exception text.
- Display dates/numbers in en-US/en-GB consistently using Asia/Seoul. Stored timestamps and all-day ISO dates remain unchanged; never shift date-only values through UTC. OAuth UI/account language and browser preferences are not modified.
- No generative translation calls, new package or external font/image/tracking requests.

## Existing feature/action contract
- Calendar creates only explicit user submissions on the verified owned primary calendar. Permission/read-only/unknown result/duplicate retry states remain truthful. Re-query on success; no test writes to personal events.
- Patent/Lam review stable sourceId+revision+version: Needs Review → Reviewed via actual PUT; undo/reconnect persistence, owner isolation and source-change re-review preserved. Confirmed remains independent.
- Mail direction from stored real SENT/header evidence, grouping by real threadId. Source text inert/safe, attachments via existing owner routes, original links account-specific. No title-similarity merging.
- Programme alerts remain typed eventType/state values; render English from event semantics, preserve source title/evidence URL. No dot/badge without actual unread data. Source0/key missing does not mean tracking active.
- Carousel page count/selection derives from rendered real cards. Tab swipe preserves projectId and action targets. Popover actions reuse existing real operations, with focus return/Escape/outside close and viewport bounds. Disabled or unimplemented paths never return success.

## Handoff and verification
Frontend branch claude/UX-10-design-system-english starts at420c239. Read final commit, docs/contracts/ux-10-frontend.md, docs/results/UX-10-design-system-english.md and design system before integration. UXUI Pro MAX installation is visible at /Users/ray/.claude/skills/ui-ux-pro-max/SKILL.md; actual use requires final evidence. Current Codex turn has no three reference-image attachments, so image inspection is not claimed.
Use existing fixtures for English server messages, source round-trip and regressions; native mobile/real OAuth are distinct from emulation. Preserve the existing authenticated/handoff browser session and do not retry blocked callback or ask repeated login.

## Evidence boundary verified during implementation
The legacy Notion snapshot contract persists evidence presence as a boolean. Its API string `Registered` replaces the previous app-generated label only during normalization/deserialization. No translated string is written back on read. Tests retain Korean input and check exact stored JSON/hash before/after reading, including a historical string-valued row. User-owned title/priority/owner/nextAction remain verbatim. Existing enum/error code comparisons are unchanged.

## Additive programme alert display/scope
`GET /api/project-programs/alerts?projectId=<actual id>` limits unread events to that owned project's programmes. Omitting projectId retains the existing owner-wide feed; empty/overlong IDs return400 invalid_contract. Responses retain every existing field/code and add `displayLabel` in English. Source updates use a neutral needs-review label; deadline event labels do not assert a current Confirmed state. Unknown types use Program update. No data is mutated by this query. Frontend project panels should send their current projectId and display displayLabel, preserving source titles verbatim.

## Final integration resolution of the frontend proposal
The frontend handoff's ux-10-frontend.md is a proposal/history; this document resolves the shared contract. The existing English `error`/`fields` sentences remain backward compatible, as do every existing machine code (including uppercase journal codes). Do not replace field sentences with codes during integration: current forms render them and do not depend on new field codes. Unknown errors keep their English UI fallback.
The existing project-step evidence_kind for accepted mail is `url`; do not introduce a mail_request enum/schema change. New generated note prefixes are English while the quoted mail text and old stored notes remain verbatim. The internal Bizinfo feed-control row is already excluded from visible programme lists, so its historical title is not a UI translation leak. Official notice titles remain source text.
The requested display spelling is **RAM Retouch**. Only app-owned labels/related test selectors change; lam/lam_study, stored project names and source text remain unchanged. Date-only weekly ranges retain their existing no-shift date handling; English formatting does not change an instant or timezone.

## UX-11 superseding user display decision (2026-10-22)

LAM Research replaces RAM Retouch in app-owned display strings only. Intentional Korean captions for actual project-detail tabs are now allowed; see ux-11-backend.md for the exact scoped exception and mappings. Historical labels above describe UX-10, not the current UX-11 display. All IDs/enums/source-data/OAuth/timezone preservation rules remain in force.
