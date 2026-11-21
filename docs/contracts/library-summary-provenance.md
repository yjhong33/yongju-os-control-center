# Library `summary` holds Gmail diary-section provenance — handoff to Codex

Status: proposal (frontend stopgap shipped; no stored data, route or schema changed by Claude Code)
Reported: 2026-11-12, owner on phone — `/library/<id>` for a Day 48 Lesson showed a raw JSON object above the lesson text.

## Findings

- `lib/gmail/import-store.mjs` (diary-section import) writes `library_items.summary = JSON.stringify({version:1, sourceKind:'morning_diary_lam_section', sourceBodyHash, relationKind, relatedLibraryId, …, sectionKey, sourceHeading, lessonDate, dayNumber})`. This is documented in `ux-18-gmail-learning.md` §7. `body` is clean lesson text.
- The same column is the **human-written, editable summary** for every other item (`lib/library/library-store.mjs`: "summary is a separate, editable field"; capture form "Summary (optional)").
- `/api/library/<id>` returns `item.summary` as-is, and `library-detail.tsx` printed it as the first paragraph of "Saved text". So the stored data matches the contract; the screen was wrong to treat it as text. The deeper cause is two meanings sharing one column.

## Frontend stopgap (this change)

`app/components/v2/library/stored-summary.mjs` → `splitStoredSummary(summary)`: when `summary` parses to an object with `version === 1 && sourceKind === 'morning_diary_lam_section'`, it is not rendered. `Day N · Lesson date YYYY-MM-DD` is shown as a small label when those facts are valid. Any other summary (including other JSON a person typed) renders unchanged.

## Remaining risks (backend)

1. **PATCH overwrites provenance.** `PATCH /api/library/<id>` accepts `summary`; any future "edit summary" UI on a diary-section lesson would erase `sourceBodyHash`/`sectionKey`, and the importer's update detection (`JSON.parse(original.summary)?.sourceBodyHash`) and `/api/gmail/lessons` section listing would silently drop it.
2. **List snippet / search.** `library-store.mjs` builds `snippet` from `coalesce(summary, body)`, so list rows and search `LIKE` over `summary` hit the JSON (e.g. a search for "original" or "version" matches every section lesson; the snippet is JSON, not lesson text).

## Proposed contract (Codex)

Preferred:
- Add `library_items.source_meta TEXT NULL` (JSON). Diary-section import writes provenance there; `summary` stays NULL for imported sections.
- Migration: for rows with `dedupe_key LIKE 'gmail-section:%'` whose `summary` parses to `{version:1, sourceKind:'morning_diary_lam_section'}`, copy to `source_meta` and set `summary = NULL`. Update readers (`import-store.mjs` lines reading `summary` for `sourceBodyHash` and section listing; `/api/lam-journal`) to read `source_meta`.
- `/api/library/<id>` returns `item.summary` (human text or null) and, optionally, `item.lesson: { lessonDate, dayNumber, sourceHeading } | null` from `source_meta`. Raw `source_meta` is not returned.
- `snippet` uses `coalesce(summary, body)` unchanged (now correct).

Minimum, if no migration now:
- In `relations-api.mjs` / `library-store.mjs` read paths, return `summary: null` plus `lesson: {…}` when `summary` is the provenance shape; build `snippet` from `body` for `gmail-section:%` rows; exclude `summary` from search for those rows.
- Reject `summary` in PATCH for `gmail-section:%` rows (422) until provenance has its own column.

Once either lands, the frontend can drop `splitStoredSummary` and read `item.lesson` directly.
