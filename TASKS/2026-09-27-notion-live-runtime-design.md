# TASK — Notion 실시간 읽기 런타임 경로

## 상태

- 상태: Completed (credential 연결 대기)
- Phase: 2
- 담당: ChatGPT Work PMO
- 승인 필요: 실제 Notion credential 생성·Sites secret 등록

## 1. 목표

현재 `notion_cache/cached`를 안전한 `notion_live/connected`로 전환할 수 있도록 읽기 전용 adapter 계약, 오류 상태와 테스트를 먼저 완성한다.

## 2. 공식 지원 범위

- Sites는 설정 화면에서 hosted environment variables와 secrets를 관리한다.
- 비밀값은 prompt, 첨부파일, Site 콘텐츠, `.openai/hosting.json`, Git에 저장하지 않는다.
- ChatGPT Notion OAuth를 Sites 런타임이 재사용하는 공식 경로는 확인되지 않았다.
- Notion internal connection은 정적 API token을 사용하며 대상 페이지·데이터베이스를 명시적으로 공유해야 한다.
- Notion connection은 Read content capability만 부여할 수 있다.

## 3. 대안 비교

| 경로 | 보안 | 비용 | 운영 복잡도 | 판정 |
| --- | --- | --- | --- | --- |
| 읽기 전용 internal connection + Sites secret | 최소 권한 가능 | 추가 서비스 비용 없음 | 낮음 | 선택 |
| 승인된 중계 API | 중앙 통제 가능 | 운영 비용 가능 | 높음 | 보류 |
| 주기적 읽기 전용 동기화 | 런타임 토큰 노출 감소 | 스케줄 운영 필요 | 중간 | fallback |
| 배포 시점 캐시 유지 | 가장 단순 | 없음 | 낮음 | 현재 안전 상태 |

## 4. 데이터·상태 계약

- source: `notion_live | notion_cache | prepared_snapshot`
- status: `connected | cached | stale | empty | permission_error | schema_error | timeout | setup_required | error`
- 마지막 성공 데이터가 있고 live 읽기가 실패하면 `stale`과 실패 원인을 함께 표시한다.
- 마지막 성공 데이터가 없으면 구체적인 실패 상태를 표시한다.

## 5. 보안 경계

- `NOTION_API_TOKEN`은 Sites secret으로만 저장한다.
- `NOTION_DATA_SOURCE_ID`는 hosted environment value로만 저장한다.
- 요청은 Notion data source query 읽기 endpoint만 사용한다.
- Notion 쓰기 endpoint, 메일 발송, 외부 공개를 구현하지 않는다.
- 토큰, Authorization header, 원본 응답을 로그에 남기지 않는다.

## 6. 구현 범위

1. fetcher 주입이 가능한 읽기 adapter
2. 필수 필드 정규화와 스키마 검증
3. timeout과 HTTP 오류 분류
4. 마지막 성공 cache fallback
5. UI 상태 구분
6. credential 없이 실행되는 unit tests

## 7. 테스트

- 정상 응답 → `notion_live/connected`
- 빈 응답 → `empty`
- 401/403 → `permission_error`
- 필수 속성 누락 → `schema_error`
- Abort/timeout → `timeout`
- 마지막 성공 데이터가 있는 실패 → `stale` + 실패 원인
- 비밀값·Authorization 값이 결과와 오류 메시지에 없음

## 8. 완료조건

- [x] 공식 런타임 경로와 최소 권한이 문서화된다.
- [x] live/cached/stale/empty/error 상태가 코드에서 구분된다.
- [x] 오류 테스트가 통과한다.
- [x] 비밀값 없이 build가 통과한다.
- [x] 실제 credential 입력 전에는 live 연결 완료로 표시하지 않는다.
- [x] 검토된 변경만 GitHub PR에 병합된다.
- [x] owner-only 배포와 provenance가 기록된다.

## 9. 중단 조건

- 읽기 전용보다 넓은 권한만 선택 가능하다.
- 비밀값을 코드·Git·로그에 저장해야만 동작한다.
- 공식 Sites secret 경로를 사용할 수 없다.

## 설계 검토

- 판정: Pass
- 범위: adapter 계약·상태·테스트까지만 구현하며 credential 생성은 제외
- 보안: read-only endpoint, secret injection, 최소 데이터 반환
- 실패 처리: stale과 원인 상태를 분리해 cached 성공으로 위장하지 않음
- 잔여 위험: 실제 Notion integration 생성과 Quest Database 공유는 사용자 행동이 필요

## 구현·검증 결과

- `readNotionSnapshot` adapter와 read-only query 경로 구현
- credential 미설정 시 기존 `notion_cache/cached` 유지
- live 성공·empty·permission_error·schema_error·timeout·stale 테스트 6건 통과
- 토큰·Authorization header·원문 URL·증거 URL이 결과에 포함되지 않음을 테스트
- `pnpm test:notion`, `pnpm validate:project`, `pnpm build`, `pnpm lint`, `git diff --check` 통과
- GitHub PR #5 squash merge: `3024efa7baabfda6d64cd8214546a2800d5e9ae2`
- Sites v8 source: `99b267042ffbc6205f4aa6bdd97f117dfe67bbf8`
- Archive: `sha256:955985b7299f59f99c7cffe71047f57f118c9a120e6fe7a6aad0d6b32cf3af82`
- Deployment: `appgdep_6ab89ad77c74819194927cf8ad897c3e` — Succeeded, owner-only, external visitors 0
- 공식 참고:
  - https://learn.chatgpt.com/docs/sites
  - https://developers.notion.com/reference/capabilities
  - https://developers.notion.com/guides/get-started/authorization
