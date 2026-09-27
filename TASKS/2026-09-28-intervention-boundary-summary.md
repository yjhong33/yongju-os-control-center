# Task 12 — 사용자 개입 및 승인 경계 요약

## 목적

Mission Control 첫 화면에서 AI가 계속 진행할 일과 용주 확인·명시적 승인·막힘을 즉시 구분한다.

## 최소 수직 범위

- `ai_continue`, `user_check`, `approval_required`, `blocked` 네 경계를 요약한다.
- 사용자 행동은 우선순위 기준 최대 2개만 표시한다.
- live 근거가 없는 approval placeholder는 승인 건수에 포함하지 않는다.
- 기존 실행 보드와 Notion live·persistence·Recovery Check UI는 유지한다.

## 제외

- 실행 버튼, Notion 쓰기, 외부 발송, 새 D1 schema·서비스·비용
- credential, 원본 응답, Evidence URL, 내부 오류와 긴 provenance의 첫 화면 노출

## Design Review

- 판정: Pass
- 사용자 가치: 지금 개입할 필요가 있는지 첫 화면에서 즉시 판단
- 최소성: 기존 검증 원장에 경계 요약 계약과 표시만 추가
- 실패 안전: 승인 원장이 live가 아니면 승인 0건으로 유지, 사용자 행동은 최대 2개
- 잔여 위험: 코드 기반 원장이므로 실제 승인 큐 연결 전에는 그 한계를 화면에 명시
- 검토일: 2026-09-28

## 완료 조건

- 네 경계와 승인 필요 0건을 첫 화면에서 구분한다.
- 빈 상태, 가짜 승인 방지, 사용자 행동 상한과 우선순위 테스트가 통과한다.
- 기존 전체 테스트·build·lint·문서 검증·diff 검사가 통과한다.

## 완료 증거

- GitHub PR: `#22`
- GitHub merge: `43611e61e224c9f7d8ca6d2caddf25badcee6ac3`
- Sites source: `85a01a46eb8d0e8c0bbab32378d2d2be553204a6`
- Archive SHA-256: `653a92d103c62de94140b3f1aa88b84b01edef7c8843c0aff721af39bb39e519`
- Deployment: `appgdep_6ab993856be881919dd0bbb7ccf0fd93`
- 검증: 53 tests, project validation, build, lint, diff check 통과
