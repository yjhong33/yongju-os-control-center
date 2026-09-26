# TASK — Mission Control Notion 읽기 연결

## 목표

현재 정적 Mission Control이 Notion의 실제 프로젝트·퀘스트·승인 큐 상태를 안전하게 읽어 최신 정보로 표시한다.

## 사용자 변화

- 사이트를 열면 YQ-20과 핵심 운영 트랙의 실제 상태를 본다.
- 승인 대기 건수와 제목을 본다.
- 데이터 갱신 시각과 연결 오류를 구분한다.

## 범위

- 서버에서 Notion 읽기
- 화면용 정규화 모델
- 로딩·빈 상태·권한 오류·오래된 데이터 표시
- 기존 정적 데이터는 연결 실패 시 명시된 fallback으로만 사용

## 범위 밖

- Notion 쓰기
- 메일 발송
- 사용자별 다중 계정
- 자연어 명령 실행

## 데이터

- ProjectHealth: name, status, progress, evidence, nextAction, updatedAt
- ApprovalSummary: id, title, risk, state, requestedAt
- ConnectionState: source, status, checkedAt, error

## 보안

- Notion 비밀값은 서버에만 저장
- 최소 읽기 권한
- 원문 기밀을 클라이언트 로그에 노출하지 않음
- 쓰기 도구는 이번 TASK에서 제공하지 않음

## 오류 처리

- 연결 실패: 마지막 성공 데이터와 실패 시각 표시
- 데이터 없음: 빈 상태와 다음 확인 행동 표시
- 스키마 변화: 오류를 기록하고 정적 성공으로 위장하지 않음
- 중복 요청: 짧은 캐시 또는 단일 요청으로 통합

## 구현 순서

1. Notion adapter 인터페이스
2. 환경 설정과 서버 전용 client
3. 데이터 정규화
4. Mission Control 연결
5. 오류·빈 상태
6. 빌드·테스트

## 완료조건

- 실제 YQ-20 상태와 승인 대기 건수가 화면에 표시
- 연결 실패가 성공처럼 보이지 않음
- 비밀값이 브라우저 번들에 없음
- 빌드 통과
- 읽기 외 외부 변경이 발생하지 않음

## 중단 조건

Notion 읽기 권한 또는 대상 데이터 식별자가 없으면 adapter와 mock 검증까지 완료하고 연결 요청을 승인 큐에 둔다.

## 설계 검토 결과

- 판정: **조건부 통과**
- 읽기 전용 수직 기능으로 범위가 충분히 작고 보안 경계가 명확하다.
- 연결 전 데이터를 실시간처럼 표시할 위험을 막기 위해 source=prepared_snapshot과 status=setup_required를 명시한다.
- 실제 권한 전 완료 범위는 모델·서버 전용 adapter 경계·fallback·UI 연결 상태·빌드 검증이다.
