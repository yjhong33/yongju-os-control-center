# UX-10 — Frontend ↔ backend handoff proposal (Claude → Codex)

Integrated resolution: [ux-10-english.md](ux-10-english.md) is the shared contract. Backend English errors/fields, existing code casing and source preservation are implemented; the optional new field-code/schema proposals below are not API changes in this release.

- Author: Claude Code, 2026-10-21. TASK: [`TASKS/2026-10-21-ux-10-design-system-english.md`](../../TASKS/2026-10-21-ux-10-design-system-english.md).
- UX-10 changes no route, schema, migration, auth or secret. The only API-call change is the additive `projectId` query on
  programme alerts (§2), which Codex's contract requested. One build script changed (§3); please review it as a
  cross-cutting change.
- The app UI is now English (glossary: `docs/design/DESIGN_SYSTEM.md` §3, aligned with Codex's
  `docs/contracts/ux-10-english.md`). Server-generated text is Codex's: §1 shows what Codex's branch already covers, and
  §2 lists what is left.

## 1. Server-generated text — status after Codex `codex/ux-10-english-contract` (cafb7b4)

Codex's branch (`docs/contracts/ux-10-english.md`, a4d1823…cafb7b4) already makes these English. Claude did not
duplicate any of it:

| Source (server) | Shown where | On 420c239 | On Codex cafb7b4 |
|---|---|---|---|
| `lib/life/life-api.mjs`, `journal-api.mjs`, `life-data-store.mjs`, `app/api/life/domains/[id]` | `life-forms.tsx`, `notes-panel.tsx` | Korean `error`/field text | English |
| `lib/library/library-api.mjs`, `library-store.mjs`, `app/api/library/[id]` | `library-capture.tsx` | Korean | English |
| `app/api/lam-journal/route.ts`, `lib/lam/lam-journal-store.mjs` | `lam-journal-form.tsx` | Korean | English |
| `lib/projects/project-mail-actions-api.mjs` step `note` | Project › Tasks step note | "메일 요청 근거 · …" | "Mail request evidence · …" (quoted mail text unchanged) |
| `lib/oidc/auth.mjs` sign-in/cancel/error/logged-out pages | outside the app shell | Korean, `lang="ko"` | English, `lang="en"` (Codex updated `ux09-auth-entry` to match) |
| `lib/projects/program-api.mjs` alerts | Patent › Grants alert rows | — | adds `displayLabel` and `?projectId=` scoping |

The forms already display the server's `error` sentence when one is present and keep their own English fallback otherwise,
so they show English once Codex's branch is integrated. No frontend change is needed for that.

## 2. Remaining requests (small, additive)

1. `lib/projects/bizinfo-discovery.mjs` still writes the program title "기업마당 신규 공고 확인" (it is still Korean on
   cafb7b4). Please use an English title or add `kind: 'discovery'` so the UI can label it. Titles taken from official
   notices stay as published.
2. Optional, later: a stable `code` on the remaining error responses that only send a sentence (life, library, lam-journal),
   so the UI can map codes to English the way `gmail-errors.ts` does. Not needed for UX-10, since Codex's sentences are
   English.

**Frontend side of Codex's contract, done in this branch:** the Patent › Grants alerts request
`/api/project-programs/alerts?projectId=<current project>` and show `displayLabel` when present. The fallback is neutral
("Official page changed · needs review" / "Application deadline"), and no "Confirmed" claim is made. On 420c239 the
server ignores the query and returns the owner-wide feed, as before. The glossary follows the shared contract:
**RAM Retouch** and **Materials not linked**.

## 3. Build guard (cross-cutting, please review)

`scripts/prepare-private-shells.mjs` refused the build because it detected the data-free loading shell by its Korean text.
It now also accepts the language-independent marker `data-private-shell-loading`:

```js
const hasDataFreeLoadingState = text.includes('data-private-shell-loading') || text.includes('화면 불러오는 중') || text.includes('저장된 내용을 불러오는 중');
```

The marker is on `PrivateReadState` and the five `*-deferred` loaders. The other safety checks (no private data in the
shell) are unchanged. `tests/oidc-worker.test.mjs` now asserts the marker instead of the Korean sentence.

## 4. Observed, not changed (carried over)

- Mail action state stays `open` after its step is completed in Tasks (`ux05` prints this as OBSERVED). The mail list
  reads the step state, so the UI is correct; the server row is stale.
- Labels follow the shared glossary in Codex's `docs/contracts/ux-10-english.md`: **RAM Retouch** (`lam_study`) and
  **Materials not linked** (distinct from "Nothing on this day").
