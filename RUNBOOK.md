# Runbook

## 변경 전

- TASK 완료조건 확인
- TASK 상태가 Ready인지 확인
- `DESIGN_REVIEW_CHECKLIST.md` 판정 확인
- 현재 배포와 데이터 영향 확인
- 비밀값과 외부 쓰기 여부 확인

## 검증

- 의존성 설치
- `pnpm validate:project`
- TASK 지정 테스트
- `pnpm build`
- 핵심 화면 smoke test
- 모바일·데스크톱 확인
- 승인 경계 확인

## 배포

- 검증된 커밋과 빌드만 저장
- 비공개 배포
- 배포 상태와 URL 확인
- PROJECT_STATE와 증거 갱신

상세 차단 조건은 `QUALITY_GATES.md`, 브랜치와 병합은 `DEVELOPMENT_POLICY.md`를 따른다.

## 실패

- 이전 성공 버전 유지
- 실패 단계·원인·영향 기록
- 같은 오류는 두 번까지만 자동 재시도
- 이후 작업을 축소하거나 우회안을 작성

## Notion snapshot 관측·복구

- Mission Control의 Notion live 상태와 D1 persistence 상태를 별도로 확인한다.
- persistence `schema_mismatch`는 Worker expected schema와 저장 row version 불일치다. 배포를 중단하고 기존 migration journal과 마지막 성공 Sites 버전을 확인한다.
- persistence `migration_missing`은 알려진 table/column 부재를 안전하게 축약한 상태다. 기존 migration journal과 Sites database overview를 확인하되 자동 적용하지 않는다.
- persistence `unavailable`은 binding 부재 또는 기타 D1 장애를 안전하게 축약한 상태다. 원본 오류를 UI나 로그에 복사하지 않는다.
- persistence 실패는 요청 안에서 재시도하지 않는다. Notion live가 성공하면 사용자 응답을 유지하고 다음 정상 요청에서 다시 관측한다.
- snapshot 복구는 credential-free 임시 SQLite에서 기존 migration → 저장 계약 → 새 store load 순서로 먼저 drill한다.
- Worker rollback은 직전 성공 Sites 버전을 배포한다. schema가 바뀌지 않은 변경만 자동 rollback 후보로 본다.
- `db/rollback/*.sql`은 destructive 절차다. production table/row 삭제 영향과 복구 가능성을 확인하고 명시적 승인을 받은 뒤에만 적용한다.
- migration 적용 경계가 불명확하면 같은 archive를 재배포하거나 migration history를 수정하지 않는다.
- Mission Control의 Recovery Check는 점검 결과와 권장 조치일 뿐 복구 실행 증거가 아니다. `자동 실행 없음`과 승인 필요 여부를 확인한다.
- `schema_mismatch`의 이전 Worker 재배포와 `migration_missing`의 production migration 적용은 대상·영향·복구 가능성을 한 건의 승인 요청으로 제시한 뒤에만 실행한다.
