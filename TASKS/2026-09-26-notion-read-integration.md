# TASK — Mission Control Notion 읽기 연결

## 목표

현재 정적 Mission Control이 Notion의 실제 프로젝트·퀘스트·승인 큐 상태를 안전하게 읽어 최신 정보로 표시한다.

## 상태

- 상태: Completed
- Phase: 2
- 재검토일: 2026-09-27
- 데이터 소스: 연결된 Notion Quest Database

## 사용자 변화

- 사이트를 열면 YQ-20과 핵심 운영 트랙의 실제 상태를 본다.
- 승인 대기 건수와 제목을 본다.
- 데이터 갱신 시각과 연결 오류를 구분한다.

## 범위

- ChatGPT Notion 연결을 통한 실제 Quest Database 읽기
- 읽은 값을 서버 전용 캐시로 정규화
- 화면용 정규화 모델
- 로딩·빈 상태·권한 오류·오래된 데이터 표시
- 기존 prepared snapshot은 실제 데이터 캐시도 없을 때만 명시된 fallback으로 사용

## 범위 밖

- Notion 쓰기
- 메일 발송
- 사용자별 다중 계정
- 자연어 명령 실행

## 데이터

- ProjectHealth: questId, quest, status, priority, owner, nextQuest, evidence, updatedAt
- ApprovalSummary: id, title, risk, state, requestedAt
- ConnectionState: source, status, checkedAt, error

## 보안

- Notion 비밀값은 서버에만 저장
- 최소 읽기 권한
- 원문 기밀을 클라이언트 로그에 노출하지 않음
- 쓰기 도구는 이번 TASK에서 제공하지 않음

## 오류 처리

- 런타임 연결 미제공: 마지막 성공 Notion 데이터와 조회 시각을 `cached`로 표시
- 연결 실패: 마지막 성공 데이터와 실패 시각 표시
- 데이터 없음: 빈 상태와 다음 확인 행동 표시
- 스키마 변화: 오류를 기록하고 정적 성공으로 위장하지 않음
- 중복 요청: 짧은 캐시 또는 단일 요청으로 통합

## 구현 순서

1. 실제 Quest Database 스키마와 YQ-20 조회
2. Notion adapter 인터페이스와 서버 전용 캐시
3. 필수 속성 정규화
4. Mission Control 연결
5. live/cached/prepared/error/empty 상태
6. 빌드·테스트

## 완료조건

- 실제 YQ-20과 핵심 진행 퀘스트 상태가 화면에 표시
- Quest ID, Quest, Status, Priority, Owner, Next Quest, Evidence, Updated가 정규화됨
- 연결 실패가 성공처럼 보이지 않음
- 비밀값이 브라우저 번들에 없음
- 빌드 통과
- 읽기 외 외부 변경이 발생하지 않음

## 중단 조건

Notion 읽기 권한 또는 대상 데이터 식별자가 없으면 adapter와 mock 검증까지 완료하고 연결 요청을 승인 큐에 둔다.

## 구현·검증 결과

- 실제 Quest Database 스키마 조회 완료
- YQ-20, YQ-14, YQ-8의 필수 속성을 서버 전용 캐시로 정규화
- UI에서 `Notion 캐시`와 조회 시각을 표시하고 live 연결로 표현하지 않음
- 승인 큐와 Notion 쓰기는 미연결·비활성 상태 유지
- `pnpm validate:project`, `pnpm build`, `pnpm lint`, `git diff --check` 통과
- GitHub PR #3 squash merge: `d0615e2e1bab74b0ac4ffa9fe0c22932e3915a0f`
- Sites v7 source: `aa7d499c21c96985ad52225be496db36dc8c8f08`
- Archive: `sha256:54e60d1eb1c741e14b5d3cd2857429fc964d8a9002b8ea198fd7f8a157d95e61`
- Deployment: `appgdep_6ab87d9078a48191b07f2ce9384b1823` — Succeeded, owner-only, external visitors 0

## 설계 검토 결과

- 판정: **조건부 통과**
- 실제 Quest Database 스키마와 YQ-20 포함 진행 퀘스트 5건 조회를 확인했다.
- ChatGPT의 Notion OAuth를 배포 런타임이 직접 재사용할 수 없으므로 이번 버전은 실제 조회 결과를 서버 전용 캐시로 저장한다.
- 화면은 `source=notion_cache`, `status=cached`, 조회 시각을 반드시 표시하고 실시간 연결로 표현하지 않는다.
- 비밀값·원본 응답·Notion 토큰은 코드, Git, 빌드 산출물에 저장하지 않는다.
- 런타임 읽기 credential이 제공되면 adapter 구현만 교체하고 정규화 모델과 UI는 유지한다.
- 승인 큐는 Quest Database 범위가 아니므로 기존 준비 데이터와 혼합하지 않고 별도 미연결 상태로 표시한다.
