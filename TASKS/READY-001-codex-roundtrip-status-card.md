# TASK — READY-001 Codex 첫 왕복 상태 카드

## 상태

- 상태: Completed
- 담당: Codex Cloud
- 목표 완료일: GitHub/Codex 연결 직후
- 관련 이슈/실행 ID: `task_e_6ab7d85c974883328e32d1a47060bce6`, PR #1

## 1. 목표

Mission Control의 메인 프로젝트 영역에 개발 시스템 상태를 보여주는 작은 카드를 추가하여 Codex Cloud의 설계→구현→검증→보고 왕복을 증명한다.

## 2. 배경과 현재 상태

현재 화면은 Notion이 연결 전임을 명시한다. Phase 0 문서 체계는 준비됐지만 Codex Cloud의 실제 실행 증거는 없다.

## 3. 입력 자료와 기준 문서

- `AGENTS.md`, `PRODUCT.md`, `ARCHITECTURE.md`, `PROJECT_STATE.md`
- `DESIGN_REVIEW_CHECKLIST.md`, `QUALITY_GATES.md`
- `app/page.tsx`

## 4. 사용자 흐름

1. 사용자가 Mission Control을 연다.
2. 메인 프로젝트 카드에서 `개발 시스템 · 연결 준비 완료`를 본다.
3. 보조 문구에서 실제 Codex 연결 전이며 첫 왕복 시험이 다음임을 확인한다.

## 5. 기능 요구사항

- 기존 메인 프로젝트 영역에 작은 상태 요소를 추가한다.
- 문구는 `연결 준비 완료`와 `첫 Codex 왕복 대기`를 포함한다.
- GitHub/Codex를 연결됨 또는 실행 중으로 표시하지 않는다.
- 모바일과 데스크톱 레이아웃을 깨뜨리지 않는다.

## 6. 데이터 모델과 상태 변화

정적 UI 변경만 한다. DB, Notion, 외부 API, 상태 전이는 없다.

## 7. API·도구·외부 연결

없음. 네트워크와 비밀값 없이 구현한다.

## 8. 인증·권한·기밀·승인 경계

외부 발송, 공개, 비용, 데이터 쓰기와 비밀값 사용을 금지한다.

## 9. 오류·빈 상태·중복 실행·재시도

정적 카드이므로 외부 오류가 없다. 기존 동일 문구가 이미 있으면 중복 추가하지 않고 결과 보고에 기록한다.

## 10. 구현 순서

1. 기존 메인 프로젝트 UI 확인
2. 최소 JSX/CSS 변경
3. 문서 검증과 빌드
4. 결과 보고

## 11. 테스트 시나리오

- 상태 문구가 정확히 렌더링된다.
- `연결됨`, `실행 중` 같은 허위 문구가 없다.
- 기존 Notion 연결 전 배지와 승인 경계가 유지된다.
- `pnpm validate:project`와 `pnpm build`가 통과한다.

## 12. 완료조건

- [x] 사용자에게 상태 카드가 보인다.
- [x] 실제 연결 및 첫 왕복 상태가 정확하다.
- [x] 필수 검증과 빌드가 통과한다.
- [x] `CODEX_RESULT_TEMPLATE.md` 형식의 결과가 있다.

## 13. 범위 밖 항목

- 실제 GitHub/Codex/Notion 연결
- 데이터 모델 또는 API 추가
- 배포와 외부 행동

## 14. 결과 보고 형식

`CODEX_RESULT_TEMPLATE.md`를 사용한다.

## 15. 중단·에스컬레이션 조건

기존 기능 변경, 데이터 연결, 외부 권한 또는 범위 확대가 필요하면 중단하고 PMO에 인계한다.

## 설계 검토

- 판정: Pass
- 근거: 작고 가역적인 사용자 가시 변경이며 외부 연결 없이 테스트 가능하다.
- 잔여 위험: 실제 Codex 실행 여부는 run ID와 PR로 별도 증명해야 한다.

## 실행 결과 — 2026-09-26

- Codex task/run ID: `task_e_6ab7d85c974883328e32d1a47060bce6`
- 브랜치: `codex/-task` (Codex 작업 보고: `codex/ready-001-phase-status-card`)
- 변경: `app/page.tsx` +7/-0
- 검증: `pnpm validate:project`, `pnpm build`, `pnpm lint`, `git diff --check` Pass
- PR: `https://github.com/yjhong33/yongju-os-control-center/pull/1`
- squash merge: `a7db845d6968018009f18f209d9a8e44428489b6`
- owner-only 배포: `appgdep_6ab7dc1dcefc8191b9a697823dfa951f` — Succeeded
