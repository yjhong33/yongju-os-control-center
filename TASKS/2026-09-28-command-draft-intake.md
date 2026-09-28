# Task 18 — 명령 초안 수신 계약

## 상태

Ready

## 목적

owner-only Command Center에서 사용자의 자연어 명령을 실제 실행하지 않고 검증된 초안으로 안전하게 수신한다.

## 최소 수직 범위

- 비활성 명령 입력을 활성화하고 1~1,000자 명령만 허용한다.
- 서버에서 입력을 다시 검증하고 idempotency key로 중복 생성을 막는다.
- Sites D1의 additive `command_drafts` 원장에 `draft` 상태로만 저장한다.
- 성공·검증 실패·저장 실패·중복 요청을 구분해 화면에 표시한다.
- 생성된 초안은 실행·Notion 쓰기·외부 발송으로 이어지지 않는다.

## Design Review

- 판정: Pass
- 사용자 가치: Mission Control에서 처음으로 실제 명령을 안전하게 접수할 수 있음
- 최소성: 명령 저장까지만 구현하고 실행기·승인 처리·외부 connector를 분리함
- 데이터 안전: additive migration, bounded text, idempotency, 비밀값 미저장, 명시적 rollback drill
- 실패 안전: 저장 실패 시 실행된 것으로 표시하지 않고 입력을 보존해 재시도 가능
- 제외: 명령 실행, 에이전트 호출, Notion 쓰기, 외부 발송·공개·비용·삭제

## 완료 조건

- owner-only 화면에서 명령 초안 한 건을 생성하고 식별자를 확인할 수 있다.
- 빈 입력·1,000자 초과·중복·저장 실패 테스트가 통과한다.
- D1 migration·rollback과 기존 Notion snapshot 회귀 검증이 통과한다.
- 외부 행동과 명령 실행이 발생하지 않는다.
