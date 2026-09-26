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
