# VALUE-PREVIEW-02 — 잠긴 인사이트의 진행도와 예시 보기

- 상태: Completed (frontend, 로컬 검증). 배포·병합 없음.
- 담당: Claude Code. 백엔드 변경 없음, Codex 인계 없음.
- 기준: `claude/friends-edition` `0f847ec` (VALUE-FIRST-ONBOARDING, GUEST-ONBOARDING-ALIGN 이후).
- 사용자 결정 (2026-11-29): 모든 기능 무료. 첫 화면·로그인 화면의 누적 기록 미리보기는 GUEST-ONBOARDING-ALIGN대로 제거 상태를 유지하고, 예시는 **잠긴 인사이트 카드 안에서만** 연다.
- 설계 산출물: 디자인 캔버스 "기록 기대감 미리보기" (Day 0 · Day 7 · Day 14 · Day 30 흐름, 샘플 모드 규칙).

## 1. 목표

기록이 아직 부족한 사용자가 인사이트 화면에서 "며칠 더 쌓이면 무엇이 열리는지"를 보고, 그 자리에서 가상의 30일 예시를 열어 볼 수 있다.

## 2. 구현

| 위치 | 이전 | 이후 |
|---|---|---|
| 달성률 추이 · 날짜별 | "기록이 4일 이상 쌓이면 보여요." | 잠금 + `n / 4일` 진행 막대 + 예시 보기 |
| 달성률 추이 · 요일별 | "2주 기록 후 표시 (n / 14일)" | 잠금 + `n / 14일` 진행 막대 + 예시 보기 |
| 회복력 (기록 없음) | "아직 기록이 없어요." | 같은 문장 + 같은 줄의 예시 보기 |
| 연속 기록 (없음) | "2일 이상 이어진 기록이 아직 없어요." | 같은 문장 + 같은 줄의 예시 보기 |

- 예시 보기 → 바텀시트 "예시 · 가상의 30일". 내용은 같은 `ThirtyDaysInsightPanels`를 `lib/guest/demo.mjs`의 동결된 가상 기록으로 그린 것(`thirty-days-example.tsx`, 요청 시 lazy load). 누른 카드의 섹션으로 스크롤하고, 요일별에서 열면 요일별 보기로 연다.
- 예시 안에는 예시 보기 버튼이 없고, 섹션 id는 `ex-` 접두어로 실제 화면과 겹치지 않는다. 예시는 읽기 전용이며 기기 기록(IndexedDB)이나 계정 데이터를 만들거나 바꾸지 않는다.
- 계정 화면과 게스트 로컬 화면이 같은 컴포넌트를 쓰므로 둘 다 적용된다. `/guest?demo=1` 예시 모드는 기록이 충분해 잠금이 나타나지 않는다.
- `Sheet`에 선택적 `closeLabel`(기본 `Cancel`)을 추가했다. 기존 사용처는 그대로다.

## 3. 검증

- `tests/value-preview.browser.mjs` (신규): 2일 기록 계정에서 `2 / 4일` 진행도, 요일별에서 연 예시가 요일별 패턴을 보여 줌, 예시 안에 버튼 없음, id 중복 없음, 다시 연 시트가 해당 섹션으로 스크롤, 예시가 demo 데이터를 요청하거나 기기 기록을 만들지 않음, 가로 스크롤 없음. Light/Dark 390px 캡처: `docs/evidence/value-preview/` (로컬 fixture 화면, 운영 아님).
- 전체 Node 820/820, typecheck, build, `validate:project`, ui-spacing-audit·design-audit 13화면 × Light/Dark Pass.

## 4. 후속 (범위 밖)

- Day 0 예상 곡선: 습관 강도 산식(`lib/personal-os/item-insights.mjs`) 기준으로 "매일 지켰을 때" 곡선. 별도 TASK.
- 해금 순간 "새로 열림" 표시와 요일별 패턴 신뢰도 표시.
- Day 30 리포트 화면: 계산 API는 `docs/contracts/thirty-days-results-and-report.md`에 있음. UI 별도 TASK.
- 가상 기록(`lib/guest/demo.mjs`)의 회복력이 100%다. 실패가 섞인 예시가 더 믿을 만하므로 fixture 조정을 Codex에 제안한다.
- 기존 동작: 로컬 모드에서 날씨별 탭이 숨겨져도 세그먼트에 빈 세 번째 칸이 남는다 (이번 변경 이전부터).
