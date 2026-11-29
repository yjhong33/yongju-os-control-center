# VALUE-PREVIEW-03 — 습관 강도 예상 곡선

- 상태: Completed (frontend, 로컬 검증). 배포·병합 없음.
- 담당: Claude Code. 백엔드 변경 없음, Codex 인계 없음.
- 기준: VALUE-PREVIEW-02 위 (`claude/stoic-hopper-5olx2y`). 설계: 디자인 캔버스 "기록 기대감 미리보기" ② Day 0, ④ Day 7.

## 1. 목표

새 습관에서도 습관 강도 카드가 비어 보이지 않고, 앞으로 계속 지키면 성공 단계까지 얼마나 남았는지 곡선으로 보인다.

## 2. 구현 (`thirty-days-item-insights.tsx` `StrengthCurve`)

- 성공(80) 미만이면 오늘 점에서 점선이 이어진다. 기존 `habitStrength`와 같은 식(반감기 `STRENGTH_HALF_LIFE` 13회)으로 "오늘부터 세는 날을 모두 지킨 경우"를 80에 닿을 때까지(최대 60회) 계산한다.
- 기록 3회 미만: 이전에는 곡선이 없었다. 이제 오늘 점과 점선만 그린다.
- 축: 시작일 · 오늘(실제 위치) · `+N번`(예상 끝). 서로 겹칠 위치면 바깥 라벨을 숨긴다. 캡션은 `5 → 50 → 80`.
- 접근성: figure `aria-label`에 "계속 지키면 N번 뒤 성공 단계". 모션 줄이기에서 점선이 바로 보인다.
- 성공 이상이면 기존 곡선 그대로다.
- 단계 이름 (사용자 요청 2026-11-29): 마지막 단계 "자동화"를 "성공"으로 바꿨다 (씨앗 → 새싹 → 뿌리 → 성공. 중간에 "나무"를 시도한 뒤 사용자가 "성공"으로 확정). 내부 키 `auto`와 기준 80은 그대로다.
- "번"은 그 습관을 세는 날(요일 설정 기준) 횟수라서 달력 일수와 다를 수 있다.

## 3. 검증

- `tests/value-preview.browser.mjs`: 2회 기록 습관 → 실선 없음·점선 있음·"오늘 10, 28번 뒤 성공". 20일 중 15회 기록 습관 → 실선과 점선, 축 라벨 겹침 없음, "5에서 오늘 50, 17번 뒤". 캡처 `docs/evidence/value-preview/04-*`, `05-*` (로컬 fixture, 운영 아님).
- 전체 Node 820/820, typecheck, build, `validate:project`, ui-spacing-audit·design-audit 13화면 × Light/Dark Pass.
