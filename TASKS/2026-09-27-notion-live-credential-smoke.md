# TASK — Notion live credential 연결 및 smoke test

## 상태

- 상태: Completed
- Phase: 2
- 담당: ChatGPT Work PMO
- 승인: Quest Database 한 개의 읽기 접근만 사용자 확인 후 적용

## 1. 목표

Notion credential 값을 채팅, 코드, Git, 문서와 브라우저 번들에 저장하지 않고 Sites hosted environment에 연결해 Mission Control을 `notion_live/connected`로 전환한다.

## 2. 적용 범위

- `YONGJU OS Reader` content capability: Read content만 활성화
- content access: Quest Database 한 개를 수동 선택
- 런타임 endpoint: Notion data source query의 POST 읽기 요청만 사용
- Notion 생성·수정·삭제와 승인 큐 쓰기는 수행하지 않음
- owner-only Sites 접근 정책 유지

## 3. 상태 검증

- 권한 미설정 상태에서 live 요청 실패를 `notion_cache/stale` + `permission_error`로 정확히 표시
- Quest Database 접근 적용 후 `notion_live/connected` 확인
- YQ-20 제목, Status와 Updated 날짜가 Notion 원본 조회와 일치함을 비교 확인
- 원본 Notion 오류 메시지는 반환하거나 기록하지 않고 표준 상태로만 정규화

## 4. 품질 검증

- `pnpm test:notion`: 9/9 통과
- `pnpm validate:project`: 통과
- `pnpm build`: 통과, `/` dynamic route 확인
- `pnpm lint`: 통과
- `git diff --check`: 통과
- 오류 회귀: permission, inaccessible data source, validation/schema, rate limit/timeout, stale fallback 통과

## 5. 검토·배포

- GitHub PR #7: 런타임 동적 렌더링 검토·squash merge
- GitHub PR #8: 안전한 Notion 오류 정규화 검토·squash merge
- GitHub runtime merge SHA: `080933566308c7d6177079e37bb46222fb94e8e8`
- Sites source SHA: `d8c7998253dc12f27c476f20d647165d425c71e0`
- Sites archive SHA-256: `28907777abf974c2d0a73946bd0dde01dc8002bcc3ee864161cf3f26e39a85cf`
- Sites version: v10
- Deployment ID: `appgdep_6ab920482ec881918caad71926b6e4ee`
- 배포 결과: succeeded
- 접근 정책: owner-only
- 외부 방문자: 0명

## 6. 보안 확인

- credential 값은 본 문서와 저장소에 기록하지 않음
- Notion 원본 응답과 Authorization header를 UI·로그에 기록하지 않음
- evidence URL은 정규화 결과에 포함하지 않음
- 브라우저 번들에는 server-only adapter와 hosted secret이 포함되지 않음

## 7. 완료 판정

- [x] Site 런타임에서 `notion_live/connected` 확인
- [x] YQ-20 Status와 Updated가 live 조회와 일치
- [x] 오류 시 stale fallback 동작 확인
- [x] 최소 권한 적용
- [x] 필수 검증 통과
- [x] 검토된 변경만 main에 병합
- [x] owner-only 배포 성공
- [x] provenance 기록
