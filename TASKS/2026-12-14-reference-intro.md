> Owner withdrew this introduction after its successful deployment. This document is historical. Current action: `TASKS/2026-12-14-revert-reference-intro.md`.

# Reference-led app introduction
- 상태: Completed
- Owner: Codex; user requests a clean three-screen introduction inspired by the supplied Burger King reference, in the existing calm wellness palette.
## Scope and design review
Pass (2026-12-14): one centered message and one large visual per slide, restrained 25px headings/14px body, varied dark mineral teal/blue/plum grounds, native horizontally swipeable pages, three dots and pinned pill action. No autoplay or initial content arrival delay. Reuse existing licensed/local scenery and capture the actual shipped pattern UI with explicitly fictional example data, rather than inventing features. Final Start opens the existing Google/guest/Kakao choices. Preserve destinations, invitation/returnTo, legal links, authentication/CSP and device records; no API/schema changes. Mark the explicitly completed tour in session only so fresh setup starts at name instead of repeating the old product tour; saved drafts and completed accounts take precedence.
## Completion
Personal/friends builds and types; focused source/auth/guest gates; browser320Large/390/430reduced/1440, KO/EN, swipe/button/dots/back/resize/manual navigation/delayed assets/JS-off fallback, no page errors/overflow or private fetch/write; fresh guest setup skips repeated tour and saved/reentry data remains. UI polish/spacing/design gates. Verify both existing authorized release deployments, no new resources, data changes or main merge.
## Stop boundaries
No OAuth consent automation, private data screenshots, DB changes, external assets, changed API or account access; keep last working version if checks fail.
## Result
TASKS/2026-12-14-reference-intro-result.md

## Data and assets provenance
Intro photography reuses the app's existing alpine-dusk/meadow-dawn artwork (meadow copied under the exact public intro asset name; original scenes remain gated). `intro-pattern{,-en}.png` were captured by Playwright at2x from the current built friends' `/guest?demo=1&tab=projects&section=insights` pattern explorer, with demoState input and reduced motion; no account/session data. Asset route additions are a four-file exact allowlist, no directory access. Public root remains data-free and original returnTo/auth providers are preserved.
