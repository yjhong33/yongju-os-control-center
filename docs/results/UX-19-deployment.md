# Codex Result Report — UX-19 backend·UX-20 latest design integration

## Outcome

- 상태: Completed.
- 한 줄 결과: 승인된 migration 0025와 UX-19 backend, Claude UX-19/UX-20 및 2026-10-24 최신 UI를 기존 비공개 Worker에 통합·검증했다.
- 통합 branch/worktree: `codex/ux-19-integration`, `.sites-runtime/ux-19-integration`.
- 최신 통합·배포 소스: `863bfb99e648c6fd51a01143cc79bea354a9e93c` (`feat: Home Today list slides in from the swipe side`). 이 commit은 UX-19 통합/release commit `112562ef6f72cc7f0ecd3113151fed2cb72c9d88`의 후손이며 `origin/codex/mobile-deploy`와 동일하다.
- UX-19 Claude 원본 `dab2ea6`, UX-19b `d203ba2`, UX-20 최종 `490bc50`과 이후 Claude authored commit `74b4b28`, `fd710db`, `9922dd7`, `37d5812`, `33e7e6a`, `863bfb9`를 직접 확인했다. 다른 worktree의 미커밋 파일은 보존했다.

## 변경 파일

| 파일/영역 | 변경 목적 |
|---|---|
| `scripts/mobile-deploy-migrations.json`, `drizzle/`, `docs/approvals/UX-19-0025.md` | 승인된 0025와 migration 이력에 맞춰 배포 gate를 기록하고 적용 근거 보존 |
| `app/` 및 기존 mail-confirmation route/store | 사용자별 확인 상태, 전체 집계와 UX-19 화면/API 연결 |
| `app/components/v2/`, `app/layout.tsx`, `public/` | Claude 최신 Curlio/Moment 시작 화면, 카드 간격, navigation/calendar/Today 제스처 디자인 반영 |
| `tests/`, `TASKS/`, `docs/results/`, `docs/design/` | 구현 회귀 검증, Claude 인계, 프로젝트 상태와 이번 배포 결과 기록 |

## 기능·화면 변경

- 메일 Confirm은 Gmail 읽음/보관과 분리된 사이트 내부 확인 상태다. owner와 안정적인 library ID로 저장하며 첫 확인 시각을 유지하고 재요청은 안전하다. 전체 Needs Attention 집계, 서버 페이지 조회, 원문 링크, Show more, Archive가 통합됐다.
- 최신 live UI 문구는 `0 to confirm · 14 total`이며 14건이 Confirmed로 표시된다. 이 세션에서 실제 메일의 Confirm·Archive·읽음 상태를 쓰거나 원문을 열지 않았다. 앞서 확인한 7/7과 다른 현재 상태의 원인이나 변경 주체는 이 read-only 증거만으로 판단하지 않는다.
- UX-20: 설치 이름 Curlio, Moment 앱 아이콘·favicon·헤더 마크, splash와 이어지는 시작/대기 모션, 한 번만 재생되는 시작 화면, 접근성·동작 줄이기 처리, 카드 제목과 다음 행동 간격 개선, Android 키보드 종료 뒤 하단 탭 위치 재측정을 포함한다.
- 후속 Claude UI: 캘린더 밀기 이동, 하단 탭 스와이프, Home Today를 어제/오늘/내일로 전환하고 이동 방향에서 목록을 표시한다. LAM 일자 순서 변경은 후속 revert까지 통합되어 UX-20 기준 순서를 보존한다.

## 인증·7403

- Wrangler의 기존 로컬 OAuth 인증으로 진행했다. `whoami`, 대상 D1 metadata/SQL read, Worker 설정 조회가 성공했고 Worker의 `DB` binding이 승인한 D1을 가리켰다.
- 이전 `7403`은 당시 OAuth 설정 갱신 뒤 같은 계정의 읽기 요청들이 성공한 정황이 있다. 정확히 만료와 일시적인 접근 상태 중 무엇이 원인이었는지는 보존된 오류 응답만으로 구분할 수 없다. 재로그인·비밀값 재입력·scope 확대는 필요하지 않았다.
- Shell/GitHub Actions의 credential 값은 읽거나 출력하지 않았다. Wrangler의 추가 AI/email/queue 권한을 요청하지 않았다.

## D1 대상·백업·migration 0025

- 기존 D1 `yongju-os-private-trial`, ID `e04c7fec-66e9-439c-8c06-4ffd786b3bf1`; Worker `yongju-os-private-trial`의 `DB` binding과 일치했다.
- 적용 전 schema history는 25개 migration, 마지막은 0024였고 `confirmed_at`은 없었다. 적용 직전 비공개 export는 773500 bytes, SHA-256 `b297c72072eb4139a7e9005a91047d0f1336fbba1615e85872a300e9734273bc`다. 파일은 `.sites-runtime/private-backups/ux19-pre-0025.sql`에 mode 0600으로 보관하며 실제 업무·인증 데이터라 저장소에 추가하지 않는다.
- 격리 복원 integrity check=ok, foreign-key 위반 0, 기존 62개 테이블 schema와 행 수가 원격 snapshot과 일치했다. 같은 격리본에 승인 SQL을 적용한 뒤에도 integrity/FK 검사가 통과했다.
- 사용자 승인 문서에 정의된 SQL 하나만 적용했다: `ALTER TABLE \`library_items\` ADD \`confirmed_at\` text;` (SHA-256 `c3c8a0344b8ebe255f7e3dd15700b132b03d417dcd0c0fcc9cf821193bcd121a`). 적용 후 history 26개, 0025 기록, nullable TEXT 컬럼을 확인했다. library_items 64행 중 당시 confirmed 0건이었다. 기존 업무 행은 보존됐고 Gmail `read_at`, Archive, 원문 데이터는 변경하지 않았다.
- 최신 배포 Actions의 remote migration-history gate도 26개 원격/로컬 이력을 일치로 통과했다.

## 검증 결과

- `pnpm validate:project` | Pass | 최신 Actions source `863bfb9`: 13 files; 이후 보고 문서 변경 뒤 로컬 재검증 Pass.
- TASK 필수 검사 / `pnpm exec tsc --noEmit` | Pass | Actions `40072838636`; test 527/527, fail/skip/cancel 0; UX-19/UX-06/UX-09 및 UX-20 browser 증거 재사용.
- `pnpm build` | Pass | Actions `40072838636`, 정확한 source `863bfb99e648c6fd51a01143cc79bea354a9e93c`.
- migration gate와 기존 Worker deploy | Pass | Actions `40072838636`, D1 migration 26개 일치, 비공개 access check 통과.
- 실제 앱 | Read-only Pass | Curlio, Needs Attention 집계와 메일 상태/링크 표시 확인; Confirm 요청 없음.
- 같은 source build와 테스트 증거는 [GitHub Actions 실행](https://github.com/yjhong33/yongju-os-control-center/actions/runs/40072838636)에서 확인했다. UX-19/UX-06/UX-09 browser 검사는 통합 결과의 동일 runtime 증거를 재사용했고, UX-20 전용 시작 화면·모바일 카드 검사도 Claude 인계에서 통과를 확인했다.
- 실브라우저는 기존 사용자 로그인 세션으로 읽기만 했다. 최신 Curlio title/설치 버튼, `Needs Attention 0 to confirm · 14 total`, Confirmed 상태, 원문 링크, Archive, 확장 버튼이 응답했다. 실제 Confirm 요청은 전송하지 않았다.
- 모바일 실기기 재설치, Android/iOS 시스템 splash·아이콘/WebAPK 갱신과 터치 제스처는 직접 확인하지 않았다.

## 배포

- URL: https://yongju-os-private-trial.yongju5138.workers.dev/
- GitHub Actions 실행 `40072838636` 성공, source `863bfb99e648c6fd51a01143cc79bea354a9e93c`.
- Cloudflare 최신 deployment ID `84ee4144-0c35-438d-b2b7-fdffdc748fa6`; Worker version `6319699d-2f7d-4236-a7e0-c964073863ba`, traffic 100%, 생성 `2026-10-24T07:09:54Z`.
- UX-19와 migration 0025 최초 배포 commit `112562e`의 Actions `39972959215`도 성공했다. 이어 UX-20 및 최신 화면 변경은 전용 `codex/mobile-deploy`의 성공한 Actions로 이미 배포되어 있었다. 현재 latest 실행/버전은 위 `863bfb9`이다. 이번 작업에서 별도 중복 배포를 시작하지 않았다.
- D1 binding/schema 대상은 그대로 유지됐다. main 병합이나 새 리소스·권한·비용 생성은 하지 않았다.

## 완료조건 판정

- [x] 대상·OAuth·7403 상태와 worker binding 확인
- [x] 적용 직전 백업과 격리 복원 검증
- [x] 승인된 0025 단일 컬럼 적용 및 원격 migration history/schema 확인
- [x] UX-19 backend와 Claude UX-19/UX-20 및 최신 Claude UI 후속 통합
- [x] 전체 검증과 기존 비공개 Worker 배포 확인
- [x] 사용자 메일 데이터를 건드리지 않고 실제 화면 집계/상태 read-only 확인
- [ ] Android/iOS 설치 앱 재설치 후 시스템 splash·아이콘·터치 동작 실기기 확인

## 가정

- 없음. 기존 `7/7`과 현재 `0/14` 실제 집계의 변화 원인은 현재 read-only 증거로 귀속하지 않았다.

## 잔여 위험

- Android/iOS 설치 앱의 시스템 splash, WebAPK 아이콘 교체와 실제 터치 제스처는 기기에서 확인되지 않았다.
- 현재 actual Confirm 저장은 합성 D1·built Worker에서 검증했다. 이 세션은 실제 메일을 확인 처리하지 않았으므로 live-user Confirm write를 검증한 것으로 표현하지 않는다.

## 외부 영향과 승인

승인된 시험 D1의 단일 nullable column addition과 기존 비공개 Worker 배포만 수행했다. Gmail 읽음/보관/발송, 실제 메일 Confirm, 데이터 삭제, 새 OAuth scope, 생성형 AI 호출, 신규 리소스, 공개 범위 확대는 없었다. 확인 시각은 migration 이전 `read_at`에서 채우지 않았다. 과거 Worker로 복귀하더라도 새 컬럼과 사용자 확인값을 삭제하지 않는다.

- 외부 발송·공개·비용·삭제: 없음.
- 사용한 비밀값: 저장하거나 출력하지 않음.
- 필요한 승인: 0025 단일 nullable column 및 동일 기존 private Worker 배포의 명시 승인을 사용했다. 추가 승인은 없음.

## 후속 작업

- Android/iOS에 앱을 재설치한 뒤 시스템 splash·아이콘과 터치 제스처를 확인한다.
- 실제 메일의 Confirm 지속성은 사용자가 원하는 개별 항목을 직접 확인한 뒤 재조회하는 실사용 단계가 남아 있다. 이 보고서에서는 쓰지 않았다.

정확한 승인과 복구 순서는 [UX-19-0025 승인 기록](../approvals/UX-19-0025.md), UX-19 API 계약은 [mail-confirmation contract](../contracts/mail-confirmation.md), Claude UX-20 검증 세부는 [UX-20 handoff](./UX-20-curlio-app-identity.md)에 기록한다.
