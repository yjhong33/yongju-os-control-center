# Codex Result Report — LAM-MAIL-RECOVERY

## Outcome

- 상태: Completed — backend 수정·라벨 경로 보강·운영 3건 복구·Claude UX-24 통합 배포 완료. 변경 후 실제 자연 정기 실행은 아직 미확인으로 분리 보고한다.
- 기준: 실제 배포 소스 `288799a0393e2a1913cbf8c7b82d565c7a5e368a`, Actions `40294472535` success. 독립 `codex/lam-mail-recovery`, `.sites-runtime/lam-mail-recovery`에서 진행. 기존 원본 Codex dirty worktree 및 Claude UX-24의 당시 미커밋 `lam-project.tsx`/`v2.css`를 보존했다. 후속 완성 커밋 `809ff54`/`1f64e2e`를 직접 읽고 `9f528d6`/`7ed132c`로 그대로 통합했다.
- 최신 배포 계열은 main과 다르다. 이번 UI 재작성·schema/migration·provider 권한·외부 발송 추가 없음.

## 변경 파일

| 파일 | 목적 |
|---|---|
| lib/gmail/content.mjs | 실제 h2 접두어/FPE/스터디/구분자 변형·명확한 비학습 경계 |
| lib/gmail/import-store.mjs | 원장 불변, source hash 기반 retry dedupe 및 별도 수정본 보존 |
| lib/gmail/learning-recovery.mjs, workspaces-api.mjs | 최대 3개 명시 ID/선택된 Daily·Study 라벨/본인 From·To 검증 후 학습 섹션만 복구, 운영용 인증 폼 |
| lib/lam/lesson-parse.mjs | 수정·보강 관계를 기존 화면 데이터 계약에 전달 |
| tests/lam-mail-recovery.test.mjs, lam-mail-recovery.browser.mjs | 실형식·오인·경계·권한·수정본·원장 보존·built Worker 폼/재시도 |
| docs/contracts/lam-mail-recovery.md | Claude용 데이터·상태 의미, 운영 복구 계약 |
| TASKS/2026-10-26-lam-mail-recovery.md | 내부 설계 Pass/Ready 및 사용자 승인 경계 |

## 원인과 복구 전 검증

운영 LAM 프로젝트 화면을 직접 열어 **19 lessons / 0 records**, 최신 **10/23 Day28** 확인.

| 학습일 | Day | 원문 메시지 ID | 수정 전 Daily | 실제 heading | 수정 파서 결과 |
|---|---:|---|---|---|---|
| 2026-10-24 | 29 | 1a16ac830caa0a59 | 있음 | D · Lam FPE 스터디 — Day 29 | 학습 구간 1589자 |
| 2026-10-25 | 30 | 1a16feb60be0203a | 없음 | D · Lam FPE — Day 30 | 학습 구간 1290자 |
| 2026-10-26 | 31 | 1a17517236de6dc8 | 없음 | D · Lam FPE 스터디 — Day 31 | 학습 구간 1857자 |

기존 regex는 `D ·`와 `FPE` 단독 변형을 인식하지 못한다. 선택 label 기반 수집은 Daily 없는 두 메일을 발견하지 못한다. 이미 받은 메시지는 기존 재수집 경로에서도 section 파서가 빈 결과여서 누락이 유지됐다. 수정 파서에 실제 원문을 넣어 날짜/Day/본문 길이를 대조했으며 일정·시장·HR 블록은 포함되지 않았다. 개인 원문은 Git에 저장하지 않았다.

## 검증 결과

| 명령/확인 | 결과 | 증거 |
|---|---|---|
| pnpm validate:project | Pass | 13 files |
| node --test tests/*.test.mjs | Pass | 최종 536/536, fail/skip/cancel 0 |
| pnpm exec tsc --noEmit | Pass | 타입 오류 없음 |
| 변경 코드/테스트 ESLint, git diff --check | Pass | 오류 없음 |
| pnpm build | Pass | 기존 vinext unknown/legacy manifest 경고 유지 |
| 실제 원문 파서 대조 | Pass | 위 3개 명시 ID, 비학습 구간 제외 |
| built Worker 복구 폼 | Pass | 합성 Gmail/OIDC·격리 D1/Chrome, 3개 명시 ID 저장 및 재시도 duplicate 3, list 호출/일정 변경 없음 |

전체 테스트/빌드는 최종 runtime 소스에서 수행했다. UI/메일 개인 원문을 합성 fixture로 위장하지 않았으며 운영 복구 성공과 별도로 기록한다.

## 라벨 적용과 생성·발송 자동화

- Gmail 연결 도구로 확인된 10/25·10/26 두 메시지에만 기존 **Daily** 라벨 추가, 동일 메시지 재조회로 확인. 10/24 라벨/메일 본문/읽음/보관 상태는 변경하지 않음.
- Gmail Settings > Filters에 기존 수신 필터가 없음을 확인했다. 본인 From + 본인 To + subject Daily 브리핑 조건으로 기존 Daily 라벨만 붙이는 필터 생성. 과거 일치 메일 일괄 적용은 선택하지 않았으며 archive/read/star/delete/forward 없음.
- ChatGPT Scheduled의 실제 기존 **Daily 브리핑** `6ab2ae6d06b0819180913a6a3db5e928`(Cloud, 매일 07:00 Asia/Seoul)을 확인. 기존 prompt는 발송 후 message ID/SENT/To 검증은 있지만 Daily 라벨 단계가 없었다.
- 같은 예약 prompt에 발송 성공 ID 한 건의 Daily 적용·동일 ID 재조회·라벨 실패 시 재발송 금지·h2 학습 경계만 추가하고 Save 후 닫기/재열기로 저장 확인. 기존 이름/시간/주기/수신인/내용·다른 예약 보존, Run now/시험 발송 없음.
- OpenAI Docs skill 사용, 공식 예약 관리 근거: https://learn.chatgpt.com/docs/automations . 기존 예약 지침 편집은 실제 설정 저장이며 미래 실행 성공 증거가 아니다.

## 배포 및 운영 복구

### Backend 배포·복구 (실제 운영)

- source `4e34ce50c4173c05833b67b0b0020959b7fcfcf3`, [Actions 40315056642](https://github.com/yjhong33/yongju-os-control-center/actions/runs/40315056642) success, Worker `81060d65-9ef2-4e3b-9ac2-13f273a335bd`, 2026-10-26 11:30 UTC. CI536/536 및 인증 smoke Pass, no pending migration/SQL 미실행. 증거 `deployment.json`.
- 배포 후 기존 전경 갱신 경로가 11:36:05–11:36:10 UTC에 3개 원장을 먼저 추가했다. 앱 sync control은 attempt 11:35:49.880 / success 11:36:42.908 UTC이며 Daily/Study scheduledSync는 여전히 null. **전경 수집 성공**이며 Cron 성공 증거가 아니다.
- 이 후 명시 3개 ID 수동 재처리와 동일 재시도 모두 **추가 0·중복 3**, 같은 library ID 유지. `manual_recovery_completed`, `source=google_remote`, `scheduledRun=false`. 수동 신규 추가 3건으로 주장하지 않는다.
- 운영 원장·UI는 **19→22 lessons**, 기존 19 ID 및 모든 기존 metadata 동일, records **0→0**. 수동 재처리 직전 22개 자료 metadata도 이후 동일 hash. 배포 이전 본문 전체 hash를 미리 확보한 것은 아니며, 기존 원문 불변성은 append-only 코드/회귀와 metadata 비교로 검증했다.

| 학습일 | Day | 저장 library ID | 저장 본문 |
|---|---:|---|---:|
| 2026-10-24 | 29 | 816934e0-757b-4aa1-86c0-71f07caf4aba | 1589자 |
| 2026-10-25 | 30 | fafe2c78-56f5-4436-b0c1-f5d9e1a71b96 | 1290자 |
| 2026-10-26 | 31 | fc9623fe-e361-43cc-b707-b8c4ccf609c2 | 1857자 |

- 각 `/api/library/:id` 본문 SHA-256이 실제 Gmail에서 추출한 학습 구간과 정확히 일치. source_ref도 해당 Gmail ID와 일치. 원문→저장원장(`/api/gmail/lessons`, `/api/lam-journal`)→운영 22건 목록→세 상세를 직접 열어 확인. 모든 복구자료 completed=false이며 학습 완료를 만들지 않았다.

### Claude 최종 통합

- 작업 중 뒤늦게 도착한 로컬 완료 브랜치 `claude/UX-24-lam-mail-coverage`의 TASK·계약·인계·검증을 직접 읽었다. 원본 화면을 다시 작성하지 않고 지정 2커밋을 적용. 상태 패널이 기존 coverage/status/bindings 사실만 표시한다. 기존 API 필드 변화 없음.
- 최종 통합 소스536/536, docs/types/changed ESLint/build/UX24/UX03 Pass. 이전 Claude 보고의 'backend 없음/Day29–31 미복구'는 과거 기록이며 이 결과가 우선한다.
- 최종 통합 release **8f7586249f7ee06a0b1e0b7f53693794e0f37409**, [Actions 40320784631](https://github.com/yjhong33/yongju-os-control-center/actions/runs/40320784631) success, Worker **19029d9c-f68e-48c7-a84e-d85846a1238e**, 2026-10-26 12:16 UTC. CI exact-source536/536·types/docs/build·private gate Pass, no pending migrations/SQL 미실행. 원래 trigger 두 개 유지. `integrated-deployment.json`.
- 최종 운영 UI에서 **22 saved lessons · 22 from Gmail · Latest saved Day31 (10/26)**, Daily/Study daily import **not run yet**를 직접 확인. Day29–31 세 상세를 최종 빌드에서 다시 열어 본문·정확한 source link·Not yet 상태 확인(`final-details.json`, `final-day-*-detail.jpg`).
- 성공 구분: **코드 배포 성공 / 기존 전경 수집으로 3건 복구 성공 / 제한 수동 재처리 두 차례 성공(0추가·3중복) / 실제 자연 Cron 및 수정한 생성 예약의 다음 실행 효과 미확인**.
- 원본 사용자 홈 편집 탭을 새로고침/종료/로그아웃하지 않았으며, 복구용 탭의 만료된15분 세션만 같은 계정 기존 로그인 절차로 갱신했다. 복구된 LAM 목록 탭을 결과로 남겼다.
- 이 배포 후의 상태·증거 갱신 커밋은 문서/캡처만이며 추가 배포를 유발하지 않는다. 배포 runtime source는 위 8f75862다.

## 완료조건 판정

- [x] 실제 메일·최신 코드·운영 목록 비교 및 파서 원인 확정
- [x] Daily 라벨 2건 보정 및 기존 발송 예약/수신 필터 경로 보강
- [x] 제한적 재처리·message/section dedupe·기존 원장 보존·별도 수정본
- [x] Claude 미커밋 UI 보존 후 최종 인계 직접 확인·원본 그대로 통합, 데이터 계약 문서화
- [x] 동일 Worker backend 코드 배포 및 운영 원문→저장→목록→상세 검증
- [x] 코드 배포/전경 수집/수동 재처리/실제 정기 실행을 분리 보고 — 정기 실행은 미확인

## 가정

- 새 수집 권한이 아니라 기존 readonly token/연결된 Daily·Study binding을 사용한다. 앱 라벨 할당 권한은 확대하지 않는다.
- 생성/발송과 학습 완료·답변·실제 업무처리는 별개다. 기존 사용자 기록을 완료로 추정하지 않는다.

## 잔여 위험

- 현재 운영 bindings의 Daily/Study `scheduledSync=null`을 확인: 기존 trigger 설정만으로 정기 수집 성공을 주장할 수 없다. 이번 수동 복구 후에도 실제 자연 trigger 관찰은 별도다.
- 기존 답안·메모·완료·원본 내용은 update/delete하지 않는다. Worker rollback 시 복구 자료를 삭제하지 않는다.

## 외부 영향과 승인

- 사용자 이번 요청: 본인 Daily 라벨 보정, 동일 비공개 앱 누락 학습 추가 및 기존 승인된 Worker 배포를 명시 승인.
- 외부 발송/제3자 공유/새 비용/새 권한/영구 삭제/AI API: 없음. 비밀값 표시·저장 없음. 스키마/마이그레이션 없음.
- 원격 브랜치 배포는 기존 mobile-deploy free-only CI 게이트를 유지한다. 다른 대화에 메시지 전송 없음.

## 후속 작업

- 실제 자연 trigger의 첫 성공 확인은 남아 있다. 기존 Worker는 00:00 KST, 생성 예약은 07:00 KST를 유지하며 이번에 즉시 실행/시험 메일을 만들지 않았다.
- Claude 표시 보완: 실제 Day29/31 본문에 복습 질문이 있지만 기존 Quiz 섹션은 "No quiz section found"로, Day30의 inline 질문/답은 별도 Answers가 "not in the mail"로 표시된다. 저장 본문에는 모두 있으며 유실이 아니다. 별도 Quiz/Answers 분류는 Claude 학습 화면 후속 범위로 계약에 기록했고 이번에 재작성하지 않았다.
- coverage.throughDay는 기존27 기준을 그대로 유지(Claude UI가 범위를 표시). Day31 저장 성공을 Day1–31 전체가 있음으로 해석하지 않는다.

## 운영 화면과 증거

실제 브라우저에서 확인·저장: `docs/evidence/lam-mail-recovery/`의 before/after-lessons.jpg, final-day-29/30/31-detail.jpg, daily-filter.jpg, manual-reprocess.jpg. JSON 원장·hash·동일 ID·자동화/배포 증거도 같은 폴더. 합성 검사는 checks/ 로그로 별도 구분. 실기기 검증 주장은 없다.
