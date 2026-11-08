# Personal OS v2 릴리스 준비 기록

상태: 코드 및 문서 검증 준비 완료, PR #57 미병합. 이 문서는 운영 배포를 수행하지 않으며 배포 승인 자료로 남긴다.

## Demo 노출과 데이터 경계

- 진입점은 기존 `/life` 화면의 Personal OS 링크 1개이며, 화면 경로는 `/life/experiment`다.
- 페이지는 기존 `requireChatGPTUser` 인증을 그대로 사용한다. 비공개 배포 사이트의 access mode를 변경하지 않는다.
- 기본 과제/습관 데이터와 편집 결과는 Demo adapter의 브라우저 메모리에 있다. 새로고침 또는 탭 종료 시 사라진다. 회고 초안만 동일 기기의 localStorage에 남는다. Demo 배너와 설정 시트에서 이 차이를 밝힌다.
- 사이트 대상/ID(배포 참고): YONGJU OS Control Center, `appgprj_6ab690a738508191acc4057e5a2daf51`, 현재 공개 범위는 기존 `custom` 설정. 현재 작업에서는 사이트 설정이나 배포를 건드리지 않는다.

## 배포 절차와 복구 준비

- PR #57 병합은 최신 `feature/personal-os-v2` 검증과 저장소 정책 확인 후 별도 승인이 필요하다. 이 작업에서는 merge하지 않는다.
- 배포는 기존 Sites 배포 파이프라인과 기존 비공개/custom access mode를 유지해야 한다. 저장소 설정 또는 secret을 새로 만들지 않는다.
- 배포 직전 현재 운영 버전/ID를 기록해 복구 기준으로 삼는다. 배포 후 인증 없는 요청 차단, `/life`, `/life/experiment` 5탭, Demo 표시, habit 체크/undo, Home/Projects 스모크를 확인한다.
- 문제가 있으면 기존 Sites 도구의 이전 버전 복구 기능으로 롤백한다. DB 변경은 없고 migration 실행도 없다.

## API·D1 영속화 설계 초안 (실행 금지)

v1.1 계약과 기존 인증 소유권 검증을 확정 기준으로 삼는다. 새 endpoint는 `/api/personal-os/experiments/:experimentId`, 날짜 조회 `/days/:date`, task collection/item, `/habits/:habitId/logs/:date`, `/reflections/:date`, 계획 단위 `/decisions/:decisionId`의 계약을 구체화한 뒤 구현한다. 모든 쿼리는 인증 세션의 `user_id`와 experiment 소유권으로 제한한다. 습관 로그는 `(user_id, habit_id, date)` unique upsert이며 `unknown`은 저장 행 제거로 표현한다. 쓰기에는 `clientMutationId` unique/idempotency 레코드를 사용한다. 서버가 `Asia/Seoul` 오늘 날짜와 Day N을 계산하고, 회고·결정의 원문은 그대로 저장한다. 향후 해석은 별도 레코드 및 근거 ID를 요구한다.

문서 검토용 SQL 모양만 기록한다. 이 SQL은 초안이며 저장소 migration에 추가하거나 실행하지 않는다.

```sql
-- DRAFT ONLY: do not execute or add to migrations
CREATE TABLE personal_os_habit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  experiment_id TEXT NOT NULL,
  habit_id TEXT NOT NULL,
  day TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('success','failure','not_applicable')),
  causes_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, habit_id, day)
);
CREATE TABLE personal_os_mutations (
  user_id TEXT NOT NULL,
  client_mutation_id TEXT NOT NULL,
  response_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, client_mutation_id)
);
```

실제 D1 설계에는 기존 테이블/foreign key, 개인정보 최소화, idempotency 응답 보존 기간, 버전 충돌, 반복 task 인스턴스 모델, 날짜 범위 및 cascading 정책 검토가 필요하다. 운영 D1 백업 검증과 별도 환경 migration 테스트 전에는 적용하지 않는다.

## 실제 기록용 전환 전 남은 일

1. API adapter와 소유권 검증을 구현하고 contract test로 다른 사용자 접근 차단을 확인한다.
2. D1의 additive migration을 별도 테스트 DB에 적용하고 기존 데이터 보존 및 복구 절차를 검증한다.
3. Demo 안내/오류 시뮬레이션을 실제 모드에서 제거하고 server save 상태·재시도를 표시한다.
4. 서버 KST 기준, 멱등성, 중복 탭/재시도, audit/log 개인정보 범위를 검증한다.
5. 별도 테스트 사용자에서 기록→새로고침→동일 값 재조회 및 회고 원문 보존을 확인한다.
6. 운영 백업, 롤백 기준, 승인된 배포 SHA를 기록한 뒤 별도 승인 절차를 밟는다.
