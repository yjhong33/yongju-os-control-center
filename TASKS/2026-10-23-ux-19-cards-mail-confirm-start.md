# TASK — UX-19 Next Actions 카드 간격 · Needs Attention Confirm · 시작 화면 YH 통일 (frontend)

## 상태

- 상태: Done(구현·로컬 검증) — 내부 설계 검토 Pass (2026-10-23, Claude). 원격 0025·배포·실기기 미수행. 결과: `docs/results/UX-19-cards-mail-confirm-start.md`.
- 담당: Claude Code (frontend·디자인). Backend: Codex `codex/mail-confirmation` `7dbca7c`(MAIL-CONFIRM)를 이 브랜치에 cherry-pick(`e58e14e`)해 통합.
- 기준: `origin/codex/mobile-deploy` 16ae948 (UX-18 통합·배포본). 시작 시 Codex 계약 없음 → 작업 중 Codex가 `docs/contracts/mail-confirmation.md` 발행(재확인 후 반영).
- 브랜치/worktree: `claude/UX-19-cards-mail-confirm-start`, `../yongju-os-claude-ux19`

## 1. 목표

1. 모바일 Next Actions 2열 카드의 제목 ↔ 다음 행동 간격을 16–20px로 일정하게 하고 카드 높이를 콘텐츠에 맞춘다.
2. Needs Attention의 Original 자리를 실제 저장되는 Confirm 버튼으로 바꾸고 원문 접근은 작은 링크로 유지한다.
3. 설치형 앱 시작이 Y 단독 화면 → [Y][YH] 화면으로 바뀌는 중복을 없애고 YH로 통일한다.

## 2. 원인 조사 결과

- 카드: `.v2-pj-stack .v2-pj-top { min-height: 40px }`와 이름 링크의 `min-height: 44px` + 고정 음수 margin(-12/-10)이
  원인. 한 줄 제목은 빈 공간 28px, 세 줄 제목은 다음 행동 영역으로 넘쳐 간격 2px(360px Lam Onboarding).
  ⋯ 버튼(44px, margin -8 0 0)도 제목 행 높이를 36px로 키움. 카드 간격(grid gap)은 원인이 아님.
- Confirm: 초기 조사에서는 기존 `PATCH /api/library/:id {read:true}`(read_at)를 후보로 봤으나, Codex MAIL-CONFIRM 계약이 read_at을 종전
  열람 상태로 규정하고 별도 `confirmed_at`(migration 0025), `POST /api/library/:id/confirm {}`, `GET /api/library?view=attention`(서버 summary)을
  정의함 → 계약으로 교체. Gmail 읽음 상태와 무관. 보관은 별개(`archived_at`).
- 시작 화면: (1) 설치형 앱의 OS splash = manifest 아이콘(`public/app-icon*.png`, Y 단독) + `background_color`
  → "Y만" 화면. (2) 웹 시작 화면 `launch-screen.tsx` = [Y 아이콘][YH]. 둘이 연속되어 Y → YH 변화로 보임.
  다른 시작 단계(인증 gateway 페이지, skeleton)는 Y를 그리지 않음. `lib/oidc/auth.mjs` INSTALL_ASSETS가 아이콘 파일명을
  허용 목록으로 가지므로(인증 파일, Codex 소유) 새 파일명이 아니라 같은 파일명의 내용을 교체한다.

## 3. 설계

- 카드(`.v2-pj-stack` 범위만, 이 컴포넌트는 Home에서만 사용): 제목 행 min-height 제거, 이름 링크는
  `padding:12px 0; margin:-12px 0`(박스 ≥44px, 흐름 높이 = 글자 높이), ⋯ 버튼 44px 유지·흐름 높이 1줄,
  카드 gap 8px → 제목 글자 하단 → 행동 글자 상단 약 18px. 체크(44px), 행동 추가 링크(44px) 유지.
- Needs Attention 행: [점][제목·메타(… · Original ↗ 작은 링크)][Confirm]. 오른쪽 폭 고정으로 상태 전환 시 흔들림 없음.
  상태: 미확인(채운 점 + Confirm) → 저장 중(버튼 잠금·"Saving…"·aria-busy) → 성공(속 빈 원 + "✓ Confirmed" 텍스트)
  / 실패(미확인 유지 + 짧은 오류 + Retry) / schema_required·401(이유 표시·잠금). 성공 후 목록 재조회로 서버 값과 맞춤.
  집계 "N to confirm · M total"(영문 UI, UX-10) — 서버 `summary`(이번 주 보관 제외 전체 cohort, 페이지 밖 포함).
- 시작: 웹 시작 화면은 YH만 중앙 표시. manifest 아이콘 4개를 같은 파일명으로 YH(#ECECEE, 배경 #0E0F11 = splash 색)로
  교체해 OS splash도 YH. favicon(브라우저 탭)과 앱 헤더의 Y 아이콘은 시작 화면이 아니므로 유지.

## 4. 승인 경계

- 자동 실행: 이 worktree의 UI·CSS·정적 아이콘·테스트·문서, 격리 D1·합성 owner 검증.
- 하지 않음: 서버 route·D1 schema·인증 파일의 Claude 자체 수정(Codex commit 통합만), 원격 0025 적용, main 병합, 배포(새 운영 배포 승인 추정 금지), 실제 사용자 데이터 쓰기.

## 5. 검증

- 신규 `tests/ux19-cards-confirm-start.browser.mjs`(카드 간격 360/390/430/1440·긴/두 줄/행동 없음/큰 글자,
  Confirm 저장 중·성공·실패·재시도·새로고침 유지·집계·보관 별개·상세 열기만으로 미확인 유지, 시작 화면 YH만·manifest 아이콘),
  `tests/ux19-measure.browser.mjs` 전후 측정, 영향 suite(ux18, ux15, ux08, ux06), validate:project, build, tsc, lint.

## 6. 완료조건

- 사용자 요청의 [완료조건] 전체. 실기기(Android 설치 앱) 확인은 이 환경에서 불가 — 결과 문서에 한계로 기록.

## 7. 롤백

- 이 브랜치 commit revert(아이콘 PNG는 git 이력으로 복구). 정적 UI는 commit revert. Confirm은 `confirmed_at`에만 쓰며 rollback 시 확인 데이터는 보존한다. `read_at` 변경 없음.

## 설계 검토

- Pass (2026-10-23, Claude): 기존 live 계약만 사용, 가짜 저장·localStorage 없음, 색 외 모양·텍스트로 상태 구분,
  터치 영역 44px 유지, 카드 수정은 같은 컴포넌트 범위 내, 시작 화면 외 아이콘 유지, OS splash 한계를 결과에 명시.
