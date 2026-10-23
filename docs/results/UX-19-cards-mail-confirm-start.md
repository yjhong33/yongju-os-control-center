# UX-19 결과 — Next Actions 카드 간격 · Needs Attention Confirm · 시작 화면 YH 통일

2026-10-23, Claude Code. TASK: `TASKS/2026-10-23-ux-19-cards-mail-confirm-start.md`.

## 위치·출처·commit

- Branch/worktree: `claude/UX-19-cards-mail-confirm-start`, `/Users/ray/Documents/ClaudeProjects/yongju-os-claude-ux19`
- 기준: `origin/codex/mobile-deploy` `16ae948` (UX-18 통합·배포본)
- 통합한 Codex backend: `codex/mail-confirmation` 구현 commit `7dbca7c` → 이 브랜치 `e58e14e` (cherry-pick, 저자 유지, 충돌 없음).
  계약 `docs/contracts/mail-confirmation.md`, Codex 인계 `docs/results/MAIL-CONFIRM-claude-handoff.md`(Codex 브랜치의 docs commit `cf62f0e`, 이 브랜치에는 미포함).
- Claude commits: `3ff38ba` 카드 간격, `2b04bc9` Confirm(MAIL-CONFIRM 연결), `1c35c1a` YH 시작·아이콘, `032abec` 테스트, 마지막 commit(메타 문구 복원·테스트 정렬·문서).

## 1. Next Actions 카드 간격

원인(측정 확인): `.v2-pj-stack .v2-pj-top { min-height: 40px }`, 이름 링크 `min-height: 44px` + 고정 음수 margin(-12/-10),
⋯ 버튼 margin(-8 0 0)이 제목 행 높이를 고정. 한 줄 제목은 빈 공간, 세 줄 제목은 다음 행동 쪽으로 넘침. 카드 사이 grid gap은 원인 아님.

수정(`.v2-pj-stack` 범위 — 이 카드 컴포넌트는 Home에서만 사용): 제목 행 min-height 제거, 이름 링크 `padding:12px 0; margin:-12px 0`
(터치 박스 ≥44px, 레이아웃 높이 = 글자 높이), ⋯ 44px 유지·흐름 높이 1줄, 카드 내부 gap 8px, 행동 추가 링크 margin 조정.

제목 글자 하단 → 다음 행동 글자 상단(px, `docs/evidence/ux-19/{before,after}/measure.json`, 합성 이름에 `[합성] ` 접두어가 붙어 360/390에서는 2줄):

| 폭 | 변경 전 (특허·Mckinsey·App·Lam) | 변경 후 |
|---|---|---|
| 360 | 18 · 18 · 15 · **2(겹침 직전)** | 18 · 18 · 17 · 18 |
| 390 | 18 · 18 · 15 · 18 | 18 · 18 · 17 · 18 |
| 430 | **28** · 18 · **25** · 18 | 18 · 18 · 17 · 18 |
| 1440 | **28** · **28** · **25** · 18 | 18 · 18 · 17 · 18 |

카드 높이: 한 줄 제목 카드는 줄어듦(430/1440 특허 116→104, App 98→84). 두·세 줄 제목 카드는 이전에 제목이 행동 영역에 겹쳐 있던
만큼 +8px(360/390 특허 136→144). 실제 사용자 이름(접두어 없음)은 390에서 대부분 한 줄이라 축소 쪽에 해당. 2열 유지, 큰 글자(21px)에서
1열 전환·겹침 없음, 체크·⋯·이름·행동 추가 44px 확인.

## 2. Needs Attention Confirm (실제 API 연결)

- 계약 일치 확인: 첫 구현은 기존 `PATCH /api/library/:id {read:true}`(read_at)를 사용했으나, Codex 계약은 read_at을 종전 열람 상태로
  규정하고 별도 `library_items.confirmed_at`(migration 0025)과 `POST /api/library/:id/confirm {}`, `GET /api/library?view=attention`
  (서버 summary)를 정의함 → 계약대로 교체. read_at·Gmail 상태는 Confirm이 바꾸지 않음(테스트로 D1 확인).
- Home은 `/api/library?view=attention`(prefetch 키 동일)을 읽고 제목 옆에 서버 `summary` 기준 **"N to confirm · M total"**(영문 UI, UX-10;
  `미확인 N · 전체 M`과 같은 의미)을 표시. 첫 3건 외 Show more, 첫 서버 페이지(100) 초과 시 다음 offset 페이지를 읽음.
- 행: [점][제목 · 메타 · Original↗][Confirm]. 미확인 = 채운 청록 점 + Confirm, 저장 중 = 버튼 잠금 "Saving…" aria-busy(중복 요청 0),
  성공 = 속 빈 원 + "✓ Confirmed" 텍스트(색 외 모양·문구로 구분), 실패 = 미확인 유지 + "Couldn’t save the confirmation. Try again." + Retry,
  `schema_required`/401 = 이유 표시·버튼 잠금(가짜 성공·localStorage 없음), 404/네트워크 불명확 = 목록 재조회. 성공 후 목록·집계 재조회.
- 제목·원문을 열어도 확인되지 않음, 확인된 행은 유지, Archive 링크·Show more 유지, 보관은 별개(보관 시 confirmed_at 불변).
- 원문은 `originalUrl ?? sourceRef`를 메타 줄의 작은 인라인 "Original ↗"(새 탭)로 유지(좁은 폭에서는 다음 줄로 깔끔히 줄바꿈; UX-06에서 정한 "Received/Added 시각" 문구 유지). 오른쪽 열 80px 고정으로 상태 전환 시 제목 폭 불변.
- attention 읽기 실패 시 Home 전체가 오류 화면이 되지 않고 Needs Attention만 오류·재시도를 표시(0건으로 가장하지 않음).

## 3. 시작 화면 YH 통일

- 원인: (1) 설치형 앱 OS splash = manifest 아이콘(`public/app-icon*.png`, Y 단독) + `background_color` → "Y만" 화면.
  (2) 웹 시작 화면 `launch-screen.tsx` = [Y 아이콘][YH]. 둘이 이어져 Y → YH로 바뀌어 보임. 인증 gateway 페이지·skeleton은 Y를 그리지 않음.
- 수정: 웹 시작 화면은 YH만 중앙 표시(높이 40px). manifest 아이콘 4개를 **같은 파일명**으로 YH(#ECECEE, 배경 #0E0F11 = splash 색)로 교체
  (`lib/oidc/auth.mjs` INSTALL_ASSETS 허용 목록이 파일명을 고정하므로 인증 파일 수정 없음). favicon(브라우저 탭)과 앱 헤더의 Y 아이콘 유지.
- 아이콘 SHA-256: 192 `6426f963…`, 512 `9605dbd1…`, maskable-192 `85450379…`, maskable-512 `7c434350…` (생성: Source Serif 4 YH 윤곽선을 설치된 Chrome으로 렌더).
- 영향·한계(정확히):
  - Android는 splash 전용 아이콘 설정이 없고 manifest 아이콘으로 splash를 만들므로, **홈 화면 앱 아이콘도 YH로 바뀜**.
  - 이미 설치된 앱은 Chrome의 WebAPK 갱신(manifest 아이콘 변경 감지, 보통 앱 실행 후 수일 내)이나 재설치 전까지 이전 Y splash가 남을 수 있음.
  - OS splash의 아이콘 크기·원형 마스크는 Android 버전·런처가 정하므로 웹 시작 화면과 픽셀 단위 일치는 보장 불가(같은 YH·같은 배경색까지 통일).
  - iOS는 manifest splash를 사용하지 않음(빈 화면 후 웹 시작 화면 YH).

## 검증 (최종 통합 소스 — 아래 마지막 commit; 결과는 그 소스에서 실행)

| 검사 | 결과 |
|---|---|
| `pnpm build` | Pass (최종 UI 소스) |
| `pnpm validate:project` | Pass (13 files) |
| `pnpm exec tsc --noEmit` | Pass |
| `pnpm lint` | 0 errors, 33 warnings(모두 무관한 기존 파일) |
| `git diff --check 16ae948 HEAD` | Pass |
| `node --test tests/*.test.mjs` | **527/527 Pass**, fail/skip/cancel 0 — Codex `mail-confirmation`(8)·`mail-confirmation-worker`(1) 포함, 통합 소스에서 재실행 |
| `tests/ux19-cards-confirm-start.browser.mjs` (신규) | Pass |
| `tests/ux19-measure.browser.mjs` before/after | 실행·기록 |
| 영향 browser suites | 아래 표 |

영향 browser suites (빌드 후 하나씩 실행):

| Suite | 최종 소스 결과 | 비고 |
|---|---|---|
| `ux19-cards-confirm-start` | Pass | 신규. 카드 간격, Confirm 전 상태, 서버 summary, 100건 초과 페이지, schema_required, YH 시작·아이콘 |
| `ux18-home-cards-grants` | Pass | 시작 화면 단언을 YH 단독으로 갱신 |
| `ux15-launch-home-tasks` | Pass | library read URL을 `/api/library?view=attention`(1회)으로, 시작 화면 로고 단언을 YH로 갱신 |
| `ux08-home-calendar-lam-settings` | Pass | 변경 없음 |
| `ux09-mobile-density` | Pass | 집계 단언 강화: "N to confirm · M total"의 N·M = 서버 `summary`, 펼친 행 수 = M, Confirm 남은 행 수 = N |
| `ux06-home-header-density` | **Fail (환경, 기존과 동일)** | `:83:9` 키보드 메뉴 단언. 변경 없는 base `16ae948`에서도 같은 줄 실패를 이번에 재현. UX-19 행 문구 단언(54줄)은 통과 |

참고: UX-09 1차 재실행 결과는 테스트 파일 편집 실수(주석이 `total>3` 단언을 가림)로 무효 처리하고, 수정·강화 후 단독 재실행한 결과만 기록.
측정 probe(`ux19-measure after`)는 최종 소스에서 재실행.

실행 환경: macOS, 빌드된 Worker(Miniflare) + 격리 D1(0025 포함 전체 migration) + 합성 OIDC owner + 설치된 Google Chrome의
모바일 에뮬레이션(360/390/430, isMobile·hasTouch, DPR 2)과 1440 데스크톱. **실제 Android/iPhone 기기, 설치형 앱의 OS splash,
실제 Gmail·원격 D1·배포 앱에서의 확인은 수행하지 않았음.** 주입한 것은 Confirm 요청의 503(storage_unavailable/schema_required)과
지연뿐이며, 저장 성공은 실제 route → D1 `confirmed_at`을 다시 읽어 확인.

화면 증거: `docs/evidence/ux-19/before/` (카드·Needs Attention 360/390/430/1440), `docs/evidence/ux-19/after/` (카드 각 폭·큰 글자·Light,
Confirm 미확인/저장 중/실패/확인/스키마 미적용/펼침, 360/430/1440 Needs Attention, 시작 화면 dark/light).

## 남은 운영 적용 (승인 범위 밖 — 수행하지 않음)

1. 원격 시험 D1 `0025_mail_confirmation.sql` 적용: 기존 0024 승인과 별개. 백업·격리 복원 확인 후 사용자 승인 필요(Codex 계약 순서).
2. 배포: 이 브랜치를 `codex/mobile-deploy`에 반영하면 backend가 함께 배포되므로 **0025 적용 전에는 배포하지 않음**. 적용 전 배포 시
   Home의 Needs Attention은 오류·재시도만 표시(가짜 성공 없음)하지만 목록을 볼 수 없음. 이번 작업에서는 push한 작업 브랜치만 있고 배포·병합 없음.
3. 배포 후 실기기 확인: Android 설치 앱 cold start(YH splash → YH 시작, 기존 설치는 WebAPK 갱신 또는 재설치 필요 가능), Confirm 저장·새로고침 유지.

## Backend 인계

- 새 route·schema 요청 없음. Codex `7dbca7c`를 그대로 사용. Codex 인계 문서의 docs commit `cf62f0e`는 Codex 브랜치에 있음.
- 확인 취소 API는 계약 범위 밖이므로 UI에도 없음(필요 시 별도 결정).
