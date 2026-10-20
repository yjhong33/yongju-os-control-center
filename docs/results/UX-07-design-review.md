# UX-07 — Full design review with UI UX Pro Max (Claude → Codex handoff)

- Author: Claude Code, 2026-10-21. Branch: `claude/UX-07-design-review`.
- Base: `claude/UX-06-home-header-density` (8952f2b) plus a merge of `claude/UX-05-gmail-flow-verify` (2ec236c), on top of `origin/codex/mobile-deploy` 81d9e93. **The branch includes UX-05 and UX-06**, so Codex can integrate this one branch alone.
- Not deployed. No backend, schema, auth or secret files changed. Synthetic data only.

## Method

1. Ran the UI UX Pro Max `--design-system` query ("personal productivity dashboard korean minimal calm"). It recommended Noto Sans KR, a minimal single column and micro-interactions, which match the current v2 tokens and font. **Kept the existing green palette and layout; no new design system.**
2. Took the skill's CRITICAL/HIGH UX rules (contrast, focus, touch, input size, horizontal scroll, fixed elements, dark mode, pointer cursor) and wrote them into an automated audit: `tests/design-audit.browser.mjs`.
   - Scope: **14 screens** × 390/834/1440 × light/dark, built Worker, isolated D1, synthetic owner.
   - Screens: home, calendar, project list, patent (할 일, 특허·자료, 메일·자료함, 지원사업), Lam (학습, 온보딩), development log, settings, memo archive, search, library detail.
   - `AUDIT_STRICT=1` makes the test fail if any finding remains.
3. Reviewed the 390 screenshots myself for problems the automated check misses: copy, layout, information density.

## Findings and fixes

| Rule | Before | Fix |
|---|---|---|
| Touch targets ≥44px | 23 kinds: weather "지역 선택" (41×17), project names on home cards (24px tall), 이번 주 도착 rows (41px), every "‹ back" link (32px), development-log Notion links (17px), "설정" in the calendar sentence (23px wide), "발자취로 가기" in the archive | Visual size unchanged; only the hit area grows to 44px (`min-height` with negative margins). The inline link gets `v2-inline-target`. |
| Text ≥12px | Weather "지역 선택" was 11px | 12px |
| Pointer on controls | The ⋯ `summary` had `cursor:auto` | `.v2-root summary { cursor: pointer }` |
| Contrast 4.5:1 · horizontal scroll · white surfaces in dark · content behind the tab bar · mobile inputs ≥16px | **0 findings** (both themes, all 3 widths) | — |
| Focus visible | Two search inputs reported, but they are false positives: the ring is shown by `:focus-within` on the wrapping `label.v2-input`, which is also the 44px hit area | Audit now measures the wrapping label |
| Library detail layout (manual) | "원문과 연결" labels and values were stacked identically, and the two cards had no gap between them: `.v2-settings`/`.v2-settings-facts` live in `settings.css`, which only the settings page loads | Import `settings.css` in `library-detail.tsx` |
| Raw markdown in library (manual) | The stored body showed `## 8. 퀴즈` and `* 1-A` as is | Moved the Lam renderer (React text nodes only, scripts never run) to `app/components/v2/rich-text.tsx` and used it in the library detail too |
| Technical terms in normal states (manual) | Search: "검색 API 확장(BE-9) 이후…", "Gmail…검색 대상이 아닙니다" (wrong now). Settings Calendar: "OAuth 설정(클라이언트 ID·비밀값·redirect·암호화 키)…" | Search: "사이트에 저장된 기록만 찾습니다. 가져온 Gmail 메일도 자료함에 저장된 것만 나옵니다." Calendar: "서버에 Google Calendar 연결 설정이 아직 없어 연결할 수 없습니다." |
| Duplicate and long explanations (manual) | Memo archive repeated the same explanation top and bottom, and its link used the old term "발자취". 할 일 tab: a two-line explanation | Archive: kept one line at the bottom; link is now a "메모로 가기" button. 할 일: "할 일을 다 끝내도 프로젝트는 진행 중으로 남습니다." |

Left as is (checked):

- The project tab row at 390 intentionally runs to the right edge (`margin-right:-16px`) so the cut-off last tab signals that the row scrolls.
- The memo archive's chip row scrolls sideways on purpose.
- Disabled buttons ("+ 일정", "Google로 연결") are pale on purpose to show they're disabled; WCAG exempts disabled controls from contrast.

## Verification (local)

| Check | Result |
|---|---|
| `AUDIT_STRICT=1 node tests/design-audit.browser.mjs` | **0 findings** (`docs/evidence/ux-07/findings-after.json`) |
| ux01 · ux02 · ux03 · ux04 · ux05 · ux06 · home-weekly-concept browser | all PASS (ux02/ux03 pass because this branch includes UX-05) |
| `node --test tests/*.test.mjs` · `tsc` · `pnpm lint` · `validate:project` · `build` · `git diff --check` | 398/398 · pass · 0 errors (existing 29 warnings) · pass · pass · pass |
| Evidence | `docs/evidence/ux-07/*.png` (home, calendar, archive, patent 할 일 at 390 light; library and search at 390 dark) |

Limits: Chromium only, no real iOS/Android device and no screen-reader (VoiceOver/TalkBack) check. The contrast check is automatic, so it doesn't evaluate text over images or gradients; this app has neither.
