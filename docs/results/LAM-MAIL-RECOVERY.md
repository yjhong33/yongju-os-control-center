# Codex Result Report — LAM-MAIL-RECOVERY

## Outcome

- 상태: Running — backend 수정·로컬 검증 완료, 동일 비공개 Worker 배포 및 운영 복구 진행.
- 기준: 실제 배포 소스 `288799a0393e2a1913cbf8c7b82d565c7a5e368a`, Actions `40294472535` success. 독립 `codex/lam-mail-recovery`, `.sites-runtime/lam-mail-recovery`에서 진행. 기존 원본 Codex dirty worktree 및 Claude UX-24의 미커밋 `lam-project.tsx`/`v2.css` 보존.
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

배포 source/Actions/Worker version, 복구 전후 원장 및 목록/상세 검증은 실행 후 이 절에 기록한다. 수동 복구 endpoint는 source=google_remote라도 scheduledRun=false다.

## 완료조건 판정

- [x] 실제 메일·최신 코드·운영 목록 비교 및 파서 원인 확정
- [x] Daily 라벨 2건 보정 및 기존 발송 예약/수신 필터 경로 보강
- [x] 제한적 재처리·message/section dedupe·기존 원장 보존·별도 수정본
- [x] Claude 미커밋 UI 보존, 데이터 계약 문서화
- [ ] 동일 Worker 코드 배포 및 운영 원문→저장→목록→상세 검증
- [ ] 변경 이후 실제 자연 정기 실행 성공 관찰 — 현재 미확인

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

운영 복구 readback과 배포 증거를 아래에 추가한다. 자연 정기 실행 미관찰은 수동 성공과 분리 보고한다.
