# Codex Result Report — Home card consistency

## Outcome

Implemented single-line Home section headings and sentence-aware mentor prose, one shared compact project-card rhythm, uppercase duration badges, atmospheric local project symbols and a collapsed-dock label fix. Keep the one-line centered greeting, dark scenery, saved choices, real progress and existing pulse.

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| landscape-design.css | Short headings/actions, consistent title/grid geometry, card metadata wrapping, scenic swatches, dock labels |
| project-swatch.tsx / display-settings.ts / display-settings-api.mjs | Ten local atmospheric scenes and stable varied defaults, preserving explicit saved icons |
| sentence-text.tsx / sentence-parts.mjs / mentor-note.tsx | Native sentence boundaries; decimals, original text and punctuation preserved |
| period-label.mjs / projects-screen.tsx | Uppercase D/M/Y and full-width titles without redundant project label |
| tests and UI rules/design docs | Geometry, headings, dock, localization and behavioral regressions |

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| pnpm validate:project | Pass | 13 project documents |
| pnpm exec tsc --noEmit | Pass | No type errors |
| pnpm build | Pass | Private Worker and 11 data-free route shells |
| Focused unit tests | Pass | 15 tests: duration, sentences, varied default/persisted appearance, copy and scroll-snap |
| Browser checks | Pass | 10 dense Home/Projects cases at 320/390/430/1440 ko/en + 320 Large; all 3 repository audits, 44px title targets; screenshots in .sites-runtime/home-card-consistency |
| Authorized private deployment | Prepared | All local checks pass; final same-source CI/activation evidence is recorded after push in the ignored deployment JSON named below |

## 완료조건 판정

- [x] Common Home section names stay together; long mentor prose prefers sentence boundaries.
- [x] Habit/goal cards share icon/title/grid geometry; metadata can wrap without clipping.
- [x] Uppercase exact D and standard/calendar M/Y; original dates unchanged.
- [x] Meaningful scenic icon tiles and stable varied defaults; explicit saved choices retained.
- [x] Expanded dock separates icons/labels; collapsed dock hides labels with their space.
- [x] Final browser checks pass; same-source deployment is prepared and its activation evidence is tracked separately.

## 가정

37 and 72 days retain exact 37D/72D rather than being rounded to misleading months, as the owner permits exact D. A sentence wider than the viewport can wrap at words; short complete sentences move together. Existing one-line greetings remain unchanged.

## 잔여 위험

Production account-specific screens require the owner's existing login; local screenshots use synthetic records. No real account records were modified for testing.

## 외부 영향과 승인

Same private trial Worker deployment is already authorized in this conversation. No new service, cost, permission, migration, external messaging or real-data deletion. No secrets printed or committed.

## 후속 작업

Record CI source/Worker verification in ignored .sites-runtime/home-card-consistency-deployment.json after activation.
