# TASK — Mission Control 실행 이력 및 기능 상태

## 상태

- 상태: Ready
- 담당: Codex
- 목표 완료일: 2026-09-28
- 관련 이슈/실행 ID: YONGJU OS 다음 작업 10

## 1. 가치 검토

- Task 05–09로 live 읽기, stale fallback, D1 snapshot과 Recovery Check가 검증됐지만 사용자는 첫 화면에서 무엇이 실제 사용 가능한지 한 번에 판단하기 어렵다.
- 이번 작업은 backend 기반을 더 만들지 않고 기존 검증 증거를 사용자 언어로 번역하므로 현재 이정표에 직접 기여한다.
- 이후 기반 확장보다 오늘 할 일, 실행 이력과 실제 행동처럼 화면에서 체감되는 수직 기능을 우선한다.

## 2. 목표

Mission Control 첫 화면에서 최근 완료, 현재 진행, 다음 예정과 실제 기능 상태를 증거 기반으로 구분한다.

## 3. 상태 계약

- 기능 상태는 `available`, `limited`, `planned`, `disabled`만 사용한다.
- `available`은 검증 시각과 증거가 모두 있고 stale하지 않은 기능만 허용한다.
- 완료 이력은 `completedAt`, 결과 요약과 검증 상태가 있는 항목만 노출하고 최신순으로 정렬한다.
- 긴 SHA, deployment ID, credential, Evidence URL, 원본 응답과 내부 오류는 첫 화면에 표시하지 않는다.

## 4. 사용자 화면

- 첫 viewport에 `최근 진행`과 `기능 상태`를 배치한다.
- 최근 완료, 현재 진행, 다음 예정은 각각 한 줄로 빠르게 읽을 수 있게 한다.
- Notion live 읽기, 핵심 Quest, stale fallback, D1 snapshot, Recovery Check, 명령 실행, Notion 쓰기, 승인 큐 실데이터를 구분한다.
- 기존 Notion live·persistence·Recovery Check 상태는 유지한다.

## 5. 구현 순서

1. 상태 정규화와 완료 이력 정렬 순수 함수를 작성한다.
2. stale·무증거·빈 상태의 과대 표시 방지 테스트를 추가한다.
3. Mission Control 첫 화면에 최근 진행과 기능 상태를 추가한다.
4. 모바일·데스크톱 build 결과와 기존 회귀 테스트를 검증한다.

## 6. 테스트

- 기능 상태 mapping은 허용된 네 상태만 반환한다.
- 증거 또는 검증 시각이 없으면 `available`이 되지 않는다.
- 오래된 검증은 `limited`로 내려간다.
- 완료 이력은 최신순이며 완료 증거 없는 항목을 제외한다.
- 빈 상태에서 완료 기능처럼 표시하지 않는다.

## 7. 승인 경계

- 자동 허용: 순수 상태 모델, UI, 테스트, 문서, private PR/merge, owner-only 배포.
- 금지: Notion 쓰기, production D1 변경·삭제·migration·rollback, 외부 발송, 공개, 비용, hosted secret 읽기·출력.

## 8. 완료조건

- [ ] 최근 완료·현재 진행·다음 작업이 첫 화면에서 보인다.
- [ ] 실제 사용 가능·제한·예정·비활성 기능이 구분된다.
- [ ] 잘못된 완료, stale와 빈 상태 방지 테스트가 통과한다.
- [ ] 기존 live·persistence·Recovery Check가 유지된다.
- [ ] 전체 검증 후 owner-only로 배포하고 provenance를 기록한다.

## 9. 범위 밖

- 새 D1 schema, 실행 이력 저장소, 명령 mutation, Notion 쓰기, 승인 큐 연결.
- 공개 endpoint, 외부 알림과 새 유료 서비스.

## 10. 중단 조건

- production 데이터나 schema 변경이 필요하다.
- 검증되지 않은 기능을 available 또는 완료로 표시해야 한다.
- 테스트 실패, 비밀 노출 또는 접근 범위 확대가 확인된다.

## 설계 검토

- 판정: Pass
- 발견 결함: 기존 UI의 고정 문구를 그대로 늘리면 현재 상태와 검증 증거가 분리되고 모바일 밀도가 과도해질 수 있다.
- 수정 내용: 작은 순수 상태 모델과 두 개의 압축 카드로 제한하고 첫 화면에는 사용자 언어만 노출한다.
- 잔여 위험: 이번 이력은 문서 기반 정적 운영 이력이며 실시간 run ledger는 아니다. 이를 `현재 진행`과 `예정`으로 명시한다.
- 검토자와 날짜: Codex, 2026-09-28

