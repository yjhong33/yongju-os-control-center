# Task 26 — OpenAI Runtime Vertical Slice

- 상태: Partial (구현 완료, 키 연결 및 live 실행 Blocked)
- 선행: Task 25 내부 Run·Review

## 목표와 범위

기존 요청 → 서버 전용 Responses API → D1 결과 → 검토 흐름을 연결한다. 기존 내부 계획은 그대로 보존한다. 사용자 실행 버튼에서만 호출하고 입력과 수정 의견 합계 15,000자, 출력 2,000토큰, 사용자별 UTC 일일 10회, 요청당 동시 실행 1회로 제한한다. 자동 재시도는 없다. 수정 요청은 새 Run에 반영한다.

## 범위 밖과 승인 경계

외부 도구, 웹 검색, 메일·일정·Notion 쓰기, 자동 실행, 데이터 삭제는 제외한다. 사용자 요청은 모델 연결 작업을 승인했다. 키 생성은 trusted OpenAI Developers 스킬에서만 수행한다. 스킬이 제공되지 않으면 키 발급과 실제 호출은 Blocked로 기록한다. 키 원문은 표시하거나 저장소에 기록하지 않는다.

## 설계 검토

- 판정: Pass
- 검토자와 날짜: Codex, 2026-10-02
- 사용자 가치: 형식적인 실행 계획을 실제 초안으로 전환한다.
- 재사용: 인증, AI requests/runs/reviews, 기존 D1 schema, 모바일 카드.
- 최소 권한: 서버 secret, 도구 없음, store=false, 민감한 원본 오류 로깅 없음.
- 실패: 설정 부재, 소유권, 중복, 일일 제한, timeout, provider 오류, 결과 저장 장애를 구분한다.
- 원장: 원자적 INSERT SELECT로 실행을 선점한다. 실패도 하루 한도에 포함한다. 5분 이상 중단된 실행은 사용자의 재시도 시 실패로 전환한다.
- 롤백: 이전 Worker 재배포, 테이블·사용자 데이터 유지.
- 잔여 위험: 키 연결 전 mock 검증만 가능. 토큰/횟수 제한은 달러 단위 예산 한도가 아니다.

## 완료조건

- [ ] 모델 호출 성공 결과가 D1에 저장되고 기존 검토 흐름에서 표시된다.
- [x] 소유권, 동시 실행, 횟수 제한, 실패, 수정 반영 테스트 통과.
- [x] validate:project 및 build 통과.
- [ ] owner-only 배포 성공.
- [ ] 실제 모델 실행 1회 및 저장 확인 (키 연결 필요).

## 검증 결과

- 전체 테스트 86/86, build, project validation 통과.
- 실제 모델 결과 및 D1 저장은 mock으로만 검증했다. live 호출은 0회.
- OpenAI Developers 설치 확인, required 키 생성 스킬 미제공. 키 생성/연결을 우회하지 않았다.
- 추가 typecheck는 기존 Life/Lam/Mission Control 오류로 실패, 이번 Workroom 변경의 오류는 수정.
- GitHub main Task 21과 Sites Task 25 사이의 기존 변경을 동기화 PR에 함께 보존한다.
