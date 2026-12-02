# Codex Result Report — Period elapsed and aligned card footers

## Outcome

- 상태: Complete: period metric and compact chapter tabs deployed to the personal app.
- Habit and goal cards now show calendar-period elapsed, with a clear label, percentage and inclusive day fraction. Their Home footers share label/number/day baselines and bottom insets. Friends deployment remains excluded. Records/Insights now use unframed icon/label tabs, a soft selected tint and a 44px touch row (previously 66px).

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| `lib/projects/elapsed-period.mjs` | Inclusive KST-date inputs, 0–100 bounds, valid-date handling; no task-count dependency |
| `project-card-progress.tsx`, facts/callers | Shared period metric; existing start/end metadata supplied independently of completed tasks; unknown periods remain a dash |
| `expressive-motion.css` | Let the habit body/facts grow and anchor its footer to the same bottom edge as goal cards; stable shared number/day lines |
| Tests and design rules | Mixed-card geometry, 100%/missing periods, completion independence and explicit owner clarification |

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| `pnpm exec tsc --noEmit` | Pass | Final runtime source |
| `pnpm validate:project` | Pass | Project documentation |
| Elapsed / English / CSS unit tests | Pass | 8/8; 10/30 = 33%, 22/30 = 73%, future/end/one-day/leap/invalid periods |
| `pnpm build` | Pass | Production personal bundle |
| Card browser — default cases | Pass | 10 ko/en width/text-size cases (320/390/430/1440 + 320 Large); actual persisted Home ordering pairs habit and goal cards; equal number/day baselines and 10–16px bottom insets; no-period dash; full-width Projects retained |
| Card browser — full-period edge | Pass | 390 Korean and 320 Large ko/en; 100% beside habit/unknown-period cards, same baselines and no overflow |
| Check independence | Pass | Actual synthetic check count changes 0/3 → 1/3 → 0/3 while period stays 20/30 = 67%; goal day 1/90 = 1% or 90/90 = 100% despite 4/6 completed tasks |
| Polish / spacing / design browsers | Pass | Cross-screen audit including safe areas, dark-only, copy, focus and controls |
| Visual review | Pass | Mobile, English Large and 100% screenshots; synthetic fixtures only |

## First personal activation

- Source `6e257c45c1b6bbbb6a8ce4a3d5ab1d5e7e751d89`, Actions `46991334804`: success; 857 tests passed, 0 failed.
- Active Worker `6b88159e-05fd-4f4e-bc88-db98fb3fc43b`; exact-source Secret/D1 binding checks passed. UI run `46991334884` also succeeded.
- Compact-tab follow-up removes only the large frame; keyboard, swipe, selection and motion remain. Production build/types and all three UI audits passed. The full Home → Insights → Habit → Back flow passed at 390px Korean and 320px English Large, including unframed geometry, selected tint and retained gestures/motion.

## 완료조건 판정

- [x] Percentage means period elapsed consistently across card kinds.
- [x] Explicit day fraction resolves ambiguity; missing dates never fall back to work completion.
- [x] Mixed Home cards share metric baselines/bottom insets at narrow and Large text sizes.
- [x] Task counts/actions, stored project data, colours and navigation are preserved.

## 가정

- The owner's 10/30 example defines inclusive current-day position, matching existing Day N semantics. Future periods show 0 and ended periods show 100.
- Existing progress cells keep their established meaning; this correction targets the large lower-right metric.

## 잔여 위험

- Chromium mobile/desktop emulation is verified; physical iOS is not directly available. Live signed-in access is restricted by the environment proxy; deployment proof comes from exact-source activation and access checks.

## 외부 영향과 승인

- Existing personal app only; friends remains untouched. No API/schema/resource/cost/permission changes, real record writes/deletion or external messages.
- Verification writes only to isolated synthetic D1 fixtures. No secret values stored; no additional approval needed.

## Final personal activation

- Compact-tab source `c12b6bc818df326584f682b0b3b50d9adb2f9d92`, deployment run `46993390502`, job `143866150336`: success; 857/857 tests, 0 failed.
- Worker `95a4b905-18ce-4e5d-a565-6f3afa7a0493` passed exact-source Secret/D1 binding checks; private access check succeeded. UI run `46993390497` succeeded.
- Friends retained `ad0c7f693cfd43500c648278f56678fa9b964085`. Owner notified immediately after activation.

## 후속 작업

- None for this scope. The owner subsequently requested portrait scenic insight previews in a separate Ready task.
