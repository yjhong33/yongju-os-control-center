# Task 13 — 상태 최신성 및 검증 증거 요약

## 상태

Done

## 목적

Mission Control의 실행·기능 상태가 언제 마지막으로 검증됐고 지금 믿을 수 있는지 첫 화면에서 즉시 판단한다.

## 최소 수직 범위

- 하나의 정규화 함수로 검증 시각을 `fresh`, `attention`, `stale`로 판정한다.
- 기능과 실행 원장에 마지막 검증 시각과 검증 상태를 적용한다.
- 오래된 항목은 현재 진행 또는 검증 완료로 표시하지 않는다.
- 첫 화면에는 긴 provenance 대신 `검증됨`과 최신성만 표시한다.
- 사용자 행동은 기존 우선순위와 최대 2개 제한을 유지한다.

## 제외

- 새 D1 schema, 외부 서비스, 명령 실행, Notion 쓰기, 외부 발송
- production 데이터 변경·migration·rollback
- credential, Evidence URL, 원본 응답, 긴 SHA·deployment ID의 첫 화면 노출

## Design Review

- 판정: Pass
- 사용자 가치: 오래된 상태를 현재 사실로 오인하지 않고 다음 행동을 결정할 수 있음
- 최소성: 기존 코드 원장에 시간 판정 계약과 요약 UI만 추가
- 실패 안전: 시각이 없거나 잘못되면 stale로 처리하며 완료·진행 상태에서 제외
- 잔여 위험: 코드 기반 원장은 새 배포 때 명시적으로 검증 시각을 갱신해야 함
- 검토일: 2026-09-28

## 완료 조건

- fresh·attention·stale 경계와 invalid timestamp 테스트가 통과한다.
- 오래된 완료·진행 항목이 현재 상태처럼 표시되지 않는다.
- 모바일·데스크톱 첫 화면에서 검증 여부와 최신성을 확인한다.
- 기존 전체 테스트·build·lint·문서 검증·diff 검사가 통과한다.

## 승인·중단 경계

- 외부 발송·공개·비용·삭제·Notion 쓰기·production 변경은 실행하지 않는다.
- 테스트 실패 변경은 병합하거나 배포하지 않는다.
- owner-only와 외부 방문자 0명을 유지한다.

## 완료 증거

- GitHub PR: `yjhong33/yongju-os-control-center#25`
- GitHub squash merge: `f192271c1d5e0d80a477bf6beb1eb75e0e2b9e6a`
- Sites v18 source: `5632efe2a39b1dcaf953d3e3151fe4c706a35125`
- Sites v18 archive: `sha256:bd792c08dfd1be93ffe6a1f2fa8ee29b1f822b86e314c90ab0ba5b9be8705351`
- Sites v18 deployment: `appgdep_6ab9ca0dbaf8819197de7e0a52fbb4ce`
- 검증: 관련 테스트 55/55, build, lint, 문서 검증, diff 검사 통과
- 운영 확인: Worker 오류 0건, owner 1명, 외부 방문자 0명, D1 기존 2개 테이블 유지
