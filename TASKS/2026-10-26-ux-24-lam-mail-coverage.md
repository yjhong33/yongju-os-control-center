# TASK — UX-24 LAM 학습 메일 누락: frontend 점검·최소 수정

## 상태

- 상태: Done(frontend 구현·로컬 검증). 전체 복구는 미완료 — backend(Codex) 복구 미배포.
- Ready 근거: 사용자 요청(2026-10-26)이 범위·금지 범위를 명시, 내부 설계 검토 Pass(아래).
- 담당: Claude Code(frontend). Gmail 파서·수집·라벨·DB·자동화는 Codex.
- 기준: `origin/codex/mobile-deploy` `288799a` (배포 run 40294472535 성공).
- 브랜치/worktree: `claude/UX-24-lam-mail-coverage`, `../yongju-os-claude-ux24`
- 결과: `docs/results/UX-24-lam-mail-coverage.md`, 계약·인계: `docs/contracts/ux-24-lam-mail-coverage-handoff.md`

## 1. 목표

LAM 학습 탭이 API가 주는 저장 범위·수집 상태를 그대로 보여 주고, "연결됨"만으로 모든 학습이 반영된 것처럼 보이지 않게 한다.

## 2. 배경과 현재 상태

- 증상: 10/26 사이트 19건·최신 10/23 Day 28, Gmail의 Day 29–31 누락. 원인 조사: 제목 형식 인식·Daily 라벨 누락(backend).
- 점검 결과(frontend):
  - 목록·상세·날짜별/주제별은 API의 `lessons`+`unlinked`를 모두 표시한다. 날짜 없는 자료도 "Class date not linked"와 주제별 보기에 남는다. 화면에서 숨겨지는 자료 없음.
  - 상세는 Day·수업일·수신일·학습 여부·본문(표·목록)·퀴즈·접힌 정답·Gmail 원문을 표시한다.
  - 문제: "Where lessons come from"이 `state`만 보고 초록 "Gmail connected"를 표시. `coverage`, `syncFailure`, `lastAttemptAt`, `moreAvailable`, Daily/Study 예약 상태를 무시. 목록 맨 아래에 있어 문제가 묻힘. "from Gmail" 수는 `/api/lam-journal`에 `sourceService`가 없어 항상 빠짐.

## 3. 입력 자료와 기준 문서

- `docs/contracts/ux-18-gmail-learning.md`, `docs/contracts/ux-12-backend.md`(coverage), `lib/gmail/api.mjs`(status), `lib/gmail/workspaces-api.mjs`(bindings), `lib/gmail/learning-coverage.mjs`.

## 4. 사용자 흐름

1. LAM 프로젝트 › 학습 탭을 연다.
2. 목록 위 "Where lessons come from" 배지가 실패/라벨 없음/더 확인할 메일/읽음 시각을 표시하고, 문제가 있으면 펼쳐진다.
3. 최신 저장 Day, 저장 자료에 없는 Day, Day 없는 자료, 마지막 읽음·실패, Daily/Study 예약 수집을 확인한다.

## 5. 기능 요구사항

- MUST: 모든 문장은 API 필드에서만. 근거 없는 누락 수·상태 금지. "모두 반영됨" 류 표현 금지.
- MUST: 수신·저장·학습·답안 구분 유지.
- MUST: 기존 목록·상세·답안·메모·완료 상태와 디자인 보존. 긴 제목·표 모바일/데스크톱 가독성.
- MUST NOT: Gmail 파서·수집·라벨·DB·자동화 수정.

## 6–9. 데이터·API·권한·오류

- 읽기 전용. 쓰기 없음. 새 API 없음.
- Gmail 상태 읽기 실패 시 "Gmail status unavailable", 저장 자료는 그대로 표시.

## 10. 구현 순서

1. API·화면 대조 → 2. `LessonSource` 재작성·위치 이동 → 3. 로컬 브라우저 검증 → 4. 회귀·필수 검사 → 5. 인계 문서.

## 11. 테스트 시나리오

- `tests/ux24-lam-mail-coverage.browser.mjs`(신규), 회귀 `ux03-lam-polish`, 단위 테스트 전체.

## 12. 완료조건

- [x] 수집 상태가 API 사실만 표시, 완료 주장 없음
- [x] 숨김 자료 없음 확인, 상세 표시 확인
- [x] `pnpm validate:project`, `pnpm build`, 지정 테스트 통과
- [ ] 실데이터 대조 — 로그인 세션 필요(미수행)
- [ ] backend 복구 후 Day 29–31 표시 확인 — Codex 복구·배포 후

## 13. 범위 밖 항목

- 파서·라벨·재처리·원장 복구·배포.

## 14. 결과 보고 형식

`CODEX_RESULT_TEMPLATE.md`

## 15. 중단·에스컬레이션 조건

- API 계약 변경이 필요한 경우 문서 인계로 대신한다.

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: Pass — 읽기 전용 UI, 데이터·권한 영향 없음, 롤백 = 커밋 revert.
- 발견 결함과 수정: 테스트 중 앱의 자동 Gmail 확인이 시드 상태를 바꿈 → 시드에 서버 backoff 설정(앱 동작 변경 없음). "Daily daily import" 문구 정리.

## Codex 통합 운영 확인 — 2026-10-26

위 미배포/Day29–31 미복구 표시는 Claude 작성 당시 기록이다. backend4e34ce5와 frontend809ff54/1f64e2e를 통합한8f75862가 동일 비공개 Worker에 배포됐다(Actions40320784631 success). 운영22건/Latest saved31/Daily·Study not run yet/세 상세 확인. 사용자 기록·원장 보존. 실제 자연 Cron 미관찰과 Quiz/Answers 표시분류 제한은 docs/results/LAM-MAIL-RECOVERY.md에 기록했다.
