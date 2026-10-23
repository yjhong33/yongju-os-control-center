# Codex Result Report — UX-19 integration

## Outcome

- 상태: Completed — 로컬 통합·검증·검토 가능한 배포 준비 완료. 원격 0025/배포는 승인·대상 인증 대기로 미수행.
- 통합 구현 commit: `262bf7a7c2603f4f5bd5c5dd46e235f06cb2ab61` (카운트 수정·실행 증거·승인 패킷). 이 뒤 commit은 인계 식별자 문서만 갱신한다.
- 통합 브랜치: `codex/ux-19-integration`, worktree `/Users/ray/Documents/ClaudeProjects/yongju-os-codex/.sites-runtime/ux-19-integration`.
- Claude 최종: `claude/UX-19-cards-mail-confirm-start` / `dab2ea6ed929db52583efa57605a72d09707d0db`. Done TASK/최종 인계·커밋된 측정·스크린샷과 원본 clean 상태를 직접 확인했다. 실행 프로세스 존재만으로 완료를 판단하지 않았다. 실제 최종 인계는 `docs/results/UX-19-cards-mail-confirm-start.md`.
- origin/codex/mobile-deploy는 `16ae9480a2af7a9169ed28160b0aa5444b93c7f8`. `git ls-remote`에서 Claude UX-19 원격 ref는 반환되지 않아 인계의 push 표현을 원격 전달 증거로 사용하지 않았다. 로컬 최종 ref/commit에서 독립 통합했다.

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| 기존 Claude UX-19 전체 소스·증거 | 카드 17–18px 간격, 콘텐츠 높이, Confirm/원문/서버 집계, YH 웹 시작·4개 manifest 아이콘 통합 |
| docs/results/MAIL-CONFIRM*.md | 빠진 cf62f0e 인계만 a243b1d로 cherry-pick |
| app/home-view.tsx | 뒤 페이지의 이전 상태와 새 첫 페이지 summary가 섞일 때 확인을 두 번 차감하는 결함 수정. 서버 summary만 사용 |
| tests/ux19-cards-confirm-start.browser.mjs | 105행 중 page 2 Confirm 후 page 2 재조회 지연 상태에서 summary가 정확히 103→102로 한 번만 줄어드는 실제 API 회귀 추가 |
| tests/ux06-home-header-density.browser.mjs | visible SSR input만으로 client keyboard effect 준비를 추정하지 않도록 network idle 후 baseline 검사. 기존 단언·키보드 동작 모두 유지 |
| TASKS/2026-10-23-ux-19-cards-mail-confirm-start.md | rollback에 read_at을 쓴다는 오래된 문구를 confirmed_at 보존 계약으로 수정 |
| TASKS/2026-10-23-ux-19-integration.md, docs/approvals/UX-19-0025* | 내부 Ready/설계 검토, 정확한 대상·SQL·비활성 reviewed bundle 후보·권한/승인 경계 |
| docs/evidence/ux-19-integration/* | 최종 통합 build에서 직접 재생성·열람한 카드/확인/YH 화면 |

## 중복 통합 확인

- 원래 backend 7dbca7c는 ancestry상 포함되지 않았지만 Claude의 e58e14e가 같은 cherry-pick이다. 두 patch-id 모두 `a6df6c5c52fdbb069102b48d81a241560571fa8b`이며 library/worker route/schema/migration/mail-confirm tests 파일 diff가 없다. backend를 다시 cherry-pick하지 않았다.
- 원래 cf62f0e는 미포함이어서 문서 commit만 `a243b1d`로 통합했다. 이 통합 이후 backend·DB·API 변경은 없다.
- Claude 원본, 기존 Codex 원본의 미커밋 변경을 수정/삭제/checkout하지 않았다. integration은 origin/codex/mobile-deploy의 후손이므로 추후 승인 완료 시 fast-forward 경로가 가능하다. main 병합 없음.

## 검증 결과

| 검사 | 직접 최종 결과 | 실제 범위 |
|---|---|---|
| pnpm validate:project | Pass | 필수 문서 13개 |
| pnpm exec tsc --noEmit | Pass | 타입 오류 0 |
| pnpm lint | Pass | 오류 0, 기존 무관 경고 33. 변경 코드 별도 lint도 오류/경고 0 |
| pnpm build | Pass | private HTML/RSC shell 6개. 기존 Vinext manifest/fallback 안내 유지 |
| node --test tests/*.test.mjs | Pass **527/527** | fail/skip/cancel 0, 67.349초. build 종료 후 실행. 사용자 격리·첫 확인 시각·재수집·재로그인/D1 restart·전체 집계/주 경계·실패·migration metadata 및 built Worker 포함 |
| ux19-cards-confirm-start.browser.mjs | Pass | built Worker/격리 D1/합성 OIDC. 360/390/430/1440·큰 글자·dark/light, 실제 Confirm 저장·재조회·Archive/read 분리, 105건 페이지와 늦은 page 2 회귀, YH 시작·manifest 아이콘 실제 응답 |
| ux06-home-header-density.browser.mjs | Pass | 초기화 완료 후 실제 키보드 emulation 숨김/복구·회전·date/desktop·390/834/1440. 이전 Claude 실패는 성공 증거로 사용하지 않음 |
| ux09-mobile-density.browser.mjs | Pass | 집계 N/M와 숨긴 행·전체 행 일치, 360/390/430/1440·125% zoom·light/dark, calendar/mail/project/학습 회귀 |
| git diff --check | Pass | 공백 오류 없음 |

직접 실행한 위 결과와 Claude 기존 인계의 UX18/UX15/UX08 통과 기록을 구분했다. 변경 없는 해당 흐름은 소스 검토 및 기존 증거를 재사용했고 이번 직접 재실행으로 표현하지 않는다. 최종 source에서 UX19의 cold start·홈·Confirm과 UX06/UX09 영향 검사를 추가했다.

## 완료조건 판정

- [x] Claude 최종 인계/커밋 및 backend patch 동일성 검토, 중복 적용 방지
- [x] API·저장·전체 집계·카드 간격·YH 시작 통합 검토 및 late page 집계 결함 수정
- [x] 최종 영향 검사 및 인계 commit 확정
- [x] 0025 대상/환경/정확한 SQL·단계·복구를 검토 가능하게 준비
- [ ] 원격 0025 적용/배포 (별도 승인·대상 인증 대기, 이번 완료 주장 범위 아님)

## 가정

Needs Attention은 기존 이번 KST 주 도착 자료 cohort(보관·synthetic 제외)다. 전체 M은 mailbox unread 수가 아니며, 뒤 페이지도 같은 서버 summary로 계산한다. Confirm은 내부 확인 상태이며 업무 승인/메일 발송 승인과 무관하다.

## 잔여 위험

- 실제 Android/iOS 설치 앱 OS splash는 직접 확인하지 않았다. WebAPK 아이콘 갱신까지 이전 Y가 남을 수 있고 OS 마스크/크기는 브라우저 제어 밖이다. 브라우저에서 YH 웹 시작과 4개 icon 응답까지만 검증했다.
- 실제 사용자 Gmail/인증된 배포 앱에서 Confirm 쓰기는 하지 않았다. 운영/시험 서비스의 사용자 데이터를 자동 확인하지 않았다.
- 로컬 Cloudflare metadata read가 7403(계정/권한)으로 거절됐다. 현재 원격 confirmed_at 존재/0025 history는 미확인이다. 이번에 원격 적용하지 않았다는 것과 원격에 컬럼이 없다는 주장은 다르다.
- 기존 실제 URL의 비로그인 읽기만 직접 수행: `/` 303 → `/auth/login`, `/api/library?view=attention` 401. 현재 서비스의 비공개 차단 확인이며 새 UX-19 배포·인증된 실데이터 Confirm 검증은 아니다.

## 외부 영향과 승인

- 외부 메일/공개/AI/새 비용/권한 확대/자료 삭제 없음. 합성 로컬 D1만 수정.
- 0025 원격 migration 및 Worker 배포를 실행하지 않았다. 전용 배포 브랜치 push·PR·main 병합 없음.
- 기존 docs/MOBILE_DEPLOY.md는 같은 private trial Worker 코드 배포를 허용한다. UX18의 승인 SQL은 0024에 한정되며 0025는 계약/양측 인계에서 명시 미승인이다.
- 실제 필요한 사용자 동작은 `docs/approvals/UX-19-0025.md`의 정확한 시험 D1 ALTER 승인과 기존 대상 계정 Cloudflare 접근 복구를 한 묶음으로 확인하는 것이다. 비밀값을 채팅으로 받지 않는다.
- 활성 schema baseline/승인 migration manifest/원격 history gate를 변경하지 않았다. 신규 0025가 있으므로 로컬 fixture account로 prepareMobileDeploy를 호출해 새 schema/0025가 config 생성 전 차단되는 것을 직접 검증했다(외부 호출 없음). `UX-19-0025-pending.json`은 검토 후보이며 실행 도구가 읽지 않는다.

## 후속 작업

1. 정확한 대상의 승인·인증이 확인되면 현재 원격 상태를 먼저 읽고 적용 중복을 피한다. 사전 export/격리 복원 → 0025만 적용/history 확인 → 승인 bundle 해시 반영 → 기존 동일 Worker Actions 배포 → 실제 인증 smoke를 진행한다.
2. build 검토 묶음: `.sites-runtime/ux19-build.tar.gz`, SHA-256 `179ad866d39ae67c05be6f466f57b5b99cea581dd2a825e04c56cde9ffe3ae9a`. 이는 로컬 build archive이며 직접 원격 deploy config나 적용 증거가 아니다. 실제 배포는 고정 target binding/keep-vars의 prepareMobileDeploy와 원격 history gate를 거쳐야 한다.
3. 사용자 중계나 다른 대화 발송 없이 이 브랜치와 문서를 직접 읽어 이어갈 수 있다.

## 최종 증거 SHA-256

- `.sites-runtime/build.log`: `662985ad3d791c94449188929296e955db56baf40b1f6611f5ec6a667fdfe08c`
- `.sites-runtime/full-tests.log`: `334d6675243df804774a1607db68525a2b0e2755c93cc6738b0a3fcf24a3b54b`
- `.sites-runtime/tsc.log`: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`
- `.sites-runtime/lint.log`: `e7271d11cbb7e0e7f2debef7fc442bebfc8e173d7ca5d53a031d77b3b13b8df3`
- `.sites-runtime/changed-lint.log`: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`
- `.sites-runtime/ux19.log`: `38fc2d355ba77dae8f0a93eb8831b1ea4d4a7bbe32e5e5bfc19a423fe226728e`
- `.sites-runtime/ux06.log`: `c1222fca1a7ab9473eec39394f9d17320939a3e80b117cb722dccd6cb88b9a9d`
- `.sites-runtime/ux09.log`: `b0d9b5316355357a3aa8c68d18d63becdbfc996bcecdae8b0e3a9695888872a1`
- `.sites-runtime/prepare-gate.log`: `3e9fe1dadd70d1cfa7f7093370bed17ab66e1f715e33391ad72e0bdabf4fa4f8`
- `.sites-runtime/remote-private-gate.jsonl`: `a3180425b21fe64f80dfa79e6db8df2d47bd2663d284eed2ce348287cc3e9e3e`

빌드가 자동 갱신하는 무관한 dev-history.generated.json과 Claude 기존 화면 증거는 원본을 보존했다. 이번 화면은 별도 docs/evidence/ux-19-integration에 기록했다. Backend/DB/API 원장은 최종 검사 후 변경하지 않았다.
