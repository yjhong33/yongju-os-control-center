# TASK — UX-18 Gmail·LAM backend

## 상태
- 상태: Review — 구현·영향 검증 완료, 상위 UX-18 통합 검증 대기
- 담당: Codex Gmail backend 하위작업. 기준/독립 통합 worktree: `codex/ux-18-home-mail-learning`.

## 목적·범위
기존 Gmail 읽기 전용 label binding·cursor·library·project_mail_actions를 재사용해 분류 상태와 동기화 근거를 보강한다. 기존 독립 LAM 메일 및 실제 익명화된 아침 다이어리 LAM 섹션을 idempotent 학습 자료로 연결한다. 명확한 마감만 프로젝트 내부 step에 자동 추가하고 불확실·수정/취소는 후보로 보존한다.

## 완료조건·검사
- label ID/CAS·해제 보존·pagination·상태 계약 회귀 통과.
- 날짜 추론 없는 섹션 추출·재수집·원본 연결·기존 학습 기록 보존 검사.
- 규칙 일정 추출 및 중복/수정 보존 검사.
- 영향 테스트: `node --test tests/ux04-gmail-workspaces.test.mjs tests/ux03-gmail-project-modules.test.mjs tests/ux18-gmail-learning.test.mjs`.
- 최종 통합 검사·build·built Worker는 상위 UX-18 담당이 수행.

## 승인 경계·중단
새 AI·원격 migration·외부 Calendar/Notion 쓰기·Gmail 변경·삭제 없음. 기존 user/message 단일 프로젝트 계약 유지, 다른 프로젝트 충돌은 이동 없이 명시한다. 실제 메일 인증/조회는 상위 담당 증거와 별도이며 fixture 성공을 실반영으로 보고하지 않는다.

## 설계 검토
Pass — Codex 2026-10-23. 기존 원장 및 FK·unique 제약 검토, schema 추가 없이 library_items summary의 versioned source metadata 재사용. 원문/답변/완료 기록 갱신 없음. 새 parser는 엄격한 섹션 경계와 명시 날짜/Day만 사용한다. 일정 자동 생성은 증거가 있는 명시 ISO 마감과 thread 기준 중복 억제, 후속 수정·취소는 검토 후보로 제한한다. 재시도는 기존 동기화 backoff와 cursor 재사용. 실제 익명화 자료 미확보 시 그 부분 검증은 미확인으로 남긴다.

## 결과
영향 28/28 pass (Gmail 연결·binding·본문·추출·LAM index·기존 날짜/답변 계약), 변경 파일 lint 및 diff check pass. 원문 private /tmp 19건에 parser 직접 실행: inline 10개 회차(9,10,20–27), Day21/22 소개/교안 중복 제거 확인. 첨부 실제 반영 및 DB/앱 동기화는 상위 담당 증거로 별도 기록하며 이 하위 결과가 운영 반영 증거는 아니다. 실제 원문/비밀값은 저장소에 추가하지 않음.
