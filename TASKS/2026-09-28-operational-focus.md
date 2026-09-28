# Task 15 — 지금 판단·최우선 행동

## 상태

Completed

## 목적

Mission Control 첫 화면에서 시스템 상태와 사용자 개입 경계를 합쳐 지금 가장 먼저 필요한 행동 한 건을 즉시 판단한다.

## 최소 수직 범위

- Recovery 승인 경계, 막힘, Notion live 오류, persistence 오류, 관찰 필요, 용주 확인, AI 진행, 정상 상태를 한 우선순위 계약으로 정규화한다.
- 첫 화면에는 상태 한 줄과 최우선 행동 한 건만 표시한다.
- 정상 상태에서는 경고나 할 일을 임의로 만들지 않는다.
- 기존 실행 보드, 기능 상태, Notion live·persistence·Recovery Check를 유지한다.

## Design Review

- 판정: Pass
- 사용자 가치: 여러 카드의 의미를 다시 해석하지 않고 지금 개입 여부와 다음 행동을 즉시 확인
- 최소성: 기존 runtime 상태와 intervention 요약을 조합하는 순수 함수와 첫 화면 요약만 추가
- 실패 안전: production 승인 경계와 runtime 장애가 일반 사용자 행동보다 항상 먼저 표시됨
- 제외: 실행 버튼, 새 저장소·D1 schema, Notion 쓰기, 외부 발송, 공개, 비용

## 완료 조건

- 승인 경계, live 오류, persistence 오류, 사용자 확인, 정상 상태 테스트가 통과한다.
- 오래된 실행 상태를 현재로 표시하지 않는다.
- 전체 테스트·문서 검증·build·lint·diff 검사가 통과한다.
- owner-only와 외부 방문자 0명을 유지한다.

## 완료 증거

- GitHub PR: `#28`
- GitHub merge: `3795e72bca617b40e98c7c6047cbfcba2d0e152e`
- Sites v20 source: `174dbce4d5a7883555ae64ad14f3785c1272bc41`
- Sites v20 archive: `sha256:90b05df40d7f94336cd234df9048c2df595198b6a62076d45b9ede73e321c381`
- Sites v20 deployment: `appgdep_6aba042cb5dc8191813b2a6d9f1d2b36`
- 검증: 관련 테스트 61/61, 문서 검증, build, lint, diff check 통과
- 운영 확인: Worker 오류 0건, owner 1명, 외부 방문자 0명, D1 table 2개 유지
