# TASK — LAM-MAIL-RECOVERY

## 상태
Done — 2026-10-26 내부 설계 Pass/Ready 후 구현·운영 복구·최종 통합 배포 완료. 사용자 명시 승인으로 동일 비공개 Worker 배포, 본인 Daily 브리핑 라벨 보정과 누락 학습 복구 포함.

## 목표와 근거
최신 배포 288799a / Actions 40294472535 success. 운영 UI 19 lessons, latest 2026-10-23 Day28 재확인. 10/24 Day29 Daily 라벨 있음; 10/25 Day30·10/26 Day31 없음. 원문 h2 `D · Lam FPE 스터디 — Day 29`, `D · Lam FPE — Day 30` 변형을 기존 파서가 누락.

## 범위
backend parser, bounded reprocessing, dedupe preservation, synthetic tests, frontend data contract, existing-label delivery repair, private app recovery and same Worker deployment. Claude UX-24 worktree의 lam-project.tsx/v2.css 미커밋 변경 보존, UI 재작성 제외.

## 구현·검토 계획
1. 명시된 LAM Day heading만 허용하고 동급 다음 섹션/무관 plain 경계에서 종료. 접두어·FPE·스터디·공백/구분자 정규화, 기존 sectionKey 유지.
2. 기존 연결 Daily/Study 및 최대 3개 명시 message ID만 재처리할 수 있는 owner endpoint; readonly Gmail 권한, binding/label/계정 확인, 기존 메시지·원장·답안/완료 불변. missing-only 저장, 내용 변경 시 별도 수정본 보존.
3. 기존 Gmail 제공 도구로 확인된 2개 self-addressed 브리핑에 기존 Daily 라벨만 추가. 기존 발송 경로와 filter 확인; 새 메일 발송/AI 호출/권한 확장 금지.
4. 원문→저장 원장→목록→상세 및 재시도 idempotency 확인. 기존 Cron 실행은 수동 복구와 구분.

## 승인 경계
허용: 동일 소유자 비공개 원장에 누락 학습 추가, 기존 Daily 라벨 보정, 동일 Worker 기존 무료 CI 배포. 금지: inbox 전체 수집, 외부 발송·공개·비용·scope 확대·영구 삭제·원본/답안/메모 덮어쓰기·새 스키마.

## 필수 검사와 완료조건
- parser real heading shapes/section bounds/false positives, existing-message replay/duplicates/revisions/state-preservation tests
- node --test tests/*.test.mjs; pnpm validate:project; pnpm exec tsc --noEmit; pnpm build
- 운영 복구 전후 건수/날짜/Day, 원문/원장/목록/상세 readback, 변경 없는 재시도, 배포 source/version/Actions 증거.
- 정기 실행 성공은 실제 trigger evidence가 있을 때만 완료; 부재는 미확인으로 보고.

## 실패·중단과 결과
인증/관리형 승인 차단은 해당 단계만 보류하고 독립 검증 계속. mail parsing ambiguity는 원문 보존하고 추정 저장 금지. CODEX_RESULT_TEMPLATE.md, docs/results/LAM-MAIL-RECOVERY.md로 인계.

## 설계 검토
Pass: bounded owner recovery, existing labels only, no secret/schema/cost/new provider; UI contract only; immutable existing records with append-only revisions and per-section identity. 롤백은 Worker 이전 version, 복구 원장은 삭제하지 않음.

## 최종 결과

- backend4e34ce5 배포 후 기존 전경 수집이 Day29(10/24)·30(10/25)·31(10/26)을 저장, 19→22. 수동 명시 재처리/재시도는0추가3중복, 기존19 metadata/ID 및 사용자 기록0→0 보존. 실제 원문 학습구간 SHA-256과 저장본문3건 일치.
- Claude 최종809ff54/1f64e2e 그대로 통합. 최종8f75862 Actions40320784631 success / Worker19029d9c-f68e-48c7-a84e-d85846a1238e. 전체536/536·docs/types/lint/build·UX24/UX03 Pass. migration/new scope/cost/mail send 없음.
- 운영 최종 목록22건/Latest saved31/세 상세 직접 확인. 기존 생성예약 라벨단계와 Gmail본인브리핑필터 보강. 실제 미래 Cron/예약 실행 성공은 미확인으로 분리.
- 결과/원장/화면/잔여 Quiz표시 분류 인계: docs/results/LAM-MAIL-RECOVERY.md, docs/contracts/lam-mail-recovery.md.
