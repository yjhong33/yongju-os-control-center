# Codex Result Report — Home first-screen density

## Outcome

Home keeps its scenic composition and readable hero metric, while reducing reserved hero/group/card space. The weekly concept is now an unframed editable line. The full short todo heading, counter and 44px day arrows fit together. On a 390×844 phone with safe areas 59/34 and the installed top inset, the first six checks, pagination and card clear the dock, including a photo, long mentor and an 11-item challenge.

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| landscape-design.css | Hero height/gaps and compact card, open weekly line, intrinsic todo title, 44px arrows; retain 16px input against iOS focus zoom |
| home-hero.tsx | Short empty placeholder; related-project second row removed from Home, preserved on Weekly |
| home-todo.tsx | Compact numeric historical heading; current short labels retained in full |
| tests and UI/design rules | Native safe-area/fold regression, actual 2/11 → 18%, errors/save/reload/weekly entry, short title and open theme guards |

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| pnpm validate:project | Pass | 13 project documents |
| pnpm exec tsc --noEmit | Pass | No type errors |
| pnpm build | Pass | Worker and 11 data-free private route shells |
| Focused unit checks | Pass | 9 checks: bilingual copy, CSS scrollers, dark boot, greeting pools |
| home-first-screen.browser.mjs | Pass | 12 ko/en views at 320/360/390/430/1440 plus Large; true safe-area 59/34 and iOS installed top-branch emulation; 11 tasks, real persisted two checks, photo, long quote; whole first page above dock at 390/430; day navigation and theme failure/retry/save/reload/editor |
| dark-compact-home.browser.mjs | Pass | All greeting pool strings, photo alignment, actual arc marks, dark-only and compact group spacing |
| Repository audits | Pass | UI polish with new Home guards, spacing and design; final polish rerun after restoring 16px input also passes |
| Authorized deployment | Prepared | Same-source CI and activation proof recorded after push in ignored .sites-runtime/home-first-screen-deployment.json |

## 완료조건 판정

- [x] Main top inset reduced slightly; large inter-group whitespace and card padding reduced.
- [x] Full current/yesterday todo title and count, accessible arrows; normal vertical scrolling at narrow/Large sizes.
- [x] 390/430 first-page card including pagination above dock with realistic dense content.
- [x] Weekly theme becomes an open line; editing, saving, errors and project associations remain available on Weekly.
- [x] Actual Home score/checkbox state, dark-only, scenery, typography, profile and arc marks retained.

## 가정

“One screen through today's kept actions” means the whole current six-item checklist page, retaining paging to the other five actions. Narrow 320px and Large text keep legibility and normal scrolling. The browser supports native safe-area emulation but cannot emulate iOS installed display-mode; the test activates the existing installed Home inset branch explicitly. All fixture changes are isolated synthetic records.

## 잔여 위험

Production account-specific rendering uses the owner's own existing login/data. No private user records were changed during testing.

## 외부 영향과 승인

Only the same private Worker deployment already authorized in the conversation. No new resource/cost/permission, data migration/deletion or messages to others. No secrets printed or committed.

## 후속 작업

Final same-source CI/activation evidence is recorded in the ignored deployment JSON after activation.
