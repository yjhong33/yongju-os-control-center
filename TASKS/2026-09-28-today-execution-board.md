# Task 11 — 오늘의 실행 보드

## 목적

Mission Control 첫 화면에서 오늘의 다음 행동, 진행, 검증된 완료와 실제 승인 대기를 하나의 흐름으로 확인한다.

## 최소 수직 범위

- 실행 항목 상태를 `next`, `in_progress`, `completed`, `approval_required`, `blocked`로 정규화한다.
- 각 항목에는 제목, 담당 주체, 다음 행동과 검증 여부만 표시한다.
- 실제 승인 원장이 없는 placeholder는 승인 필요 항목으로 표시하지 않는다.
- 기존 Notion live, persistence, Recovery Check와 기능 상태 UI는 유지한다.

## 제외

- 실행 버튼, Notion 쓰기, 외부 발송, 새 D1 schema·서비스·비용
- credential, Evidence URL, 원본 응답, 내부 오류와 긴 provenance의 첫 화면 노출

## Design Review

- 판정: Pass
- 사용자 가치: 오늘 할 일과 AI 진행 상황, 사용자 개입 여부를 첫 화면에서 즉시 확인
- 최소성: 기존 정적 검증 원장을 확장하며 backend와 production 데이터는 변경하지 않음
- 실패 안전: 미검증 완료는 제외하고, live 근거 없는 승인 항목은 `next`로 낮춤
- 잔여 위험: 실행 보드는 아직 코드 기반 원장이며 실데이터 연결이 아님을 화면에 명시
- 검토일: 2026-09-28

## 완료 조건

- 모바일·데스크톱에서 현재 진행, 다음, 완료와 승인 상태를 구분한다.
- 빈 상태, 미검증 완료, 승인 근거, 최신순 정렬 테스트가 통과한다.
- 기존 전체 테스트·build·lint·문서 검증·diff 검사가 통과한다.

## 완료 증거

- GitHub PR: `#20`
- GitHub merge: `a72af281f8f1d34344513ee12bb73ff2117d122d`
- Sites source: `502fde0ffd6b5c366ea4a84c7369bcc9aabef17b`
- Archive SHA-256: `0c57ccf4b6036bb34f769ad5537dd98e027abc09cebb52dba41ae8a34af2f132`
- Deployment: `appgdep_6ab9850bd33c8191b872f0112e2df004`
- 검증: 50 tests, project validation, build, lint, diff check 통과
