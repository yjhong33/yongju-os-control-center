# UX-12 Gmail learning material audit — 2026-10-22

## Actual mailbox evidence

Connected Gmail profile matches the application owner account. Read-only connector search and full-message/thread review performed; no send/delete/archive/label/read-status operation. Study label: 4 messages, Daily:29, both fully enumerated with no next page. Eight actual lesson messages, eight separate single-message threads; all eight have no attachment. Original subject/body/date/from headers were reviewed, and the existing parser extracted nonempty lesson body for all8. Latest confirmed lesson Day8 (class date2026-10-02). Arrival and class dates differ for Day6 supplement and Day7; neither receipt nor class date implies study completion.

Search scope: connected account, excluding Spam/Trash, global LAM/스터디/Day subject queries, direct Day27/Day27-without-space/27일차 query, after2026-10-01 lesson subject search and full Study/Daily labels. Broad later LAM matches include diary/HR references; these are not imported as lesson originals. Day27 direct search empty; no actual lesson aboveDay8 found within this scope. This is not a claim about another mailbox, deleted/Spam data or other external sources.

## Per-Day state

Mailbox discovery and production app persistence are distinct. Current live app tab requires Google account selection; app ledger/sync is access_unavailable until human sign-in. Do not label discovered mail imported merely because it was read through the connector.

| Day | Actual mailbox evidence | App persistence in this task |
|---|---|---|
| 1 | original, class 2026-09-26, arrived 2026-09-26 | access_unavailable — authenticated app ledger not yet read |
| 2 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 3 | original, class 2026-09-28, arrived 2026-09-28 | access_unavailable — authenticated app ledger not yet read |
| 4 | original, class 2026-09-28, arrived 2026-09-28 | access_unavailable — authenticated app ledger not yet read |
| 5 | original, class 2026-09-29, arrived 2026-09-29 | access_unavailable — authenticated app ledger not yet read |
| 6 | supplement, class 2026-09-30, arrived 2026-10-02; original, class 2026-10-02, arrived 2026-10-02 | access_unavailable — authenticated app ledger not yet read |
| 7 | supplement, class 2026-10-01, arrived 2026-10-02 | access_unavailable — authenticated app ledger not yet read |
| 8 | original, class 2026-10-02, arrived 2026-10-02 | access_unavailable — authenticated app ledger not yet read |
| 9 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 10 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 11 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 12 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 13 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 14 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 15 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 16 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 17 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 18 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 19 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 20 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 21 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 22 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 23 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 24 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 25 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 26 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |
| 27 | mail_not_found — no matching lesson in stated search scope | access_unavailable — authenticated app ledger not yet read |

No day_ambiguous or failed body read among the eight reviewed messages; Day1 title has no separator after the Day number but the existing parser resolves Day1 and its stated class date. No production import attempted or import_failed state asserted while unauthenticated. No fabricated Day2/9–27 or source link. Same-Day supplement and original are retained separately; different Days in a common thread must remain separate. Existing answers/memos/completion rows are not rewritten.

## Parser verification and source fingerprints

Actual reviewed bodies were checked privately through the existing candidate parser; raw mail bodies are not committed here. The local file used for review is private under /tmp. Message fingerprint = first12 hex SHA-256 of immutable Gmail message ID; body fingerprint covers the existing importer's safe text, not a replacement for the original mail.

| Day / kind | Message fingerprint | Safe-body SHA-256 | bytes |
|---|---|---|---|
| 8 / original | 4eec0e3cddb7 | 67e34adff1e8e29e4f6a088685d76402cf0584ffc169375db8a6dc5251b31a09 | 11104 |
| 7 / supplement | 6ee8d752ed9c | 9f7baf1019d67d6952aec4622e4f65c7c7d6abba2faad5b03e804fe263f2ff82 | 5165 |
| 6 / supplement | ce64f7444408 | 11db07a8d5cc9a9ececb9ecc4cd496e6a6c0af109e345c7cd1151b4ea5bb872a | 5742 |
| 6 / original | 5b6dfef39bad | e4f46f9ffaa054f3aaec9c7d229a2f70b5d1597e6a3a12d8b7f3fed36714f36c | 12151 |
| 5 / original | 6b1e5b37045a | 524abed6ed2de70b6fdf3044d316f15ebdf7694e311651b4ec560c81b1cf40df | 9821 |
| 3 / original | 34fe85452330 | 13be7e10ba41095d42e0aacc1166511a323e90c360e9074db777fa93af5fef13 | 9770 |
| 4 / original | 1fca2c6e5433 | 8ae2b76199281e0399e5e5896a36bf54539619e51cbd62a2b84dc9415c012d2f | 8487 |
| 1 / original | 368591c2028c | 4f59159ac8d8bcc45f1b848ba60990df10038c96d0dfb8b42f6ece318cd102a1 | 6274 |
