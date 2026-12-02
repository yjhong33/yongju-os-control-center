# Codex Result Report — Home lift and direct habit growth

## Outcome

- 상태: Completed implementation; deployment activation proof is recorded separately after CI.
- Home checks sit slightly higher; habit detail opens on growth without its redundant calendar tab, with a softly blurred tree backdrop and sharp text.

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| `landscape-design.css` | Mobile Home hero bottom padding 10→2px; habit background-only 2px blur and subtle veil, content shell above backdrop |
| `thirty-days-item-insights.tsx` | Render existing growth hero directly |
| `habit-hero-carousel.tsx` | Remove unused calendar/pager implementation |
| `item-insights.css` | Remove calendar pager and reserved page height |
| Existing browser tests and review rules | Cover direct growth, removed tab, correct background layer and existing forecast/stage behavior |

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| `pnpm validate:project` | Pass | Project docs |
| `pnpm exec tsc --noEmit` | Pass | Types |
| English / CSS unit checks | Pass | Existing tests |
| `pnpm build` | Pass | Final production build |
| Existing Home browser | Pass | 12 ko/en viewport/large cases; mobile card top/bottom 8px higher (normal size), desktop unchanged; reflection and weekly save behaviors retained |
| Habit forecast browser | Pass | Direct growth at mobile/desktop widths, honest remaining-window forecasts, next-period creation preserves original period |
| Habit stages and UI audits | Pass | Background blur and raised content layer; 5 stages, shared arc and tree scene; ko/en, large text; polish, spacing and design |
| Visual review | Pass — mobile/desktop | Synthetic fixtures only; screenshots under ignored `.sites-runtime/` |

## 완료조건 판정

- [x] Lift requested Home section slightly without changing its internal layout.
- [x] Remove only the habit-detail calendar tab/page and its pager; retain global/challenge calendars and stored records.
- [x] Blur only the tree background, preserving clear text and touch targets.

## 가정

- Calendar deletion refers to the habit-detail calendar shown in the screenshot; it does not remove the app's main schedule tab.
- Background softening refers to the same habit-detail tree scene.

## 잔여 위험

- None identified after required verification; CSS backdrop filtering depends on browser support, with the dark veil retained as fallback.

## 외부 영향과 승인

- Same authorized private Worker only. No data deletion, migration, new resource, cost, sharing or messages.
- 비밀값 저장: 없음. 추가 승인: 없음.

## 후속 작업

- Verify successful CI activation for the exact commit and private access; store proof in ignored `.sites-runtime/home-checklist-lift-deployment.json`.
