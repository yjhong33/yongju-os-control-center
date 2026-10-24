# UX-18 지원사업 통합 계약

설계 검토: Pass. 기존 project_programs 원장, grant-notion owner 캐시, GRANT_PROGRAMS 참고 snapshot을 읽기 전용으로 통합한다. schema·Notion 쓰기 변경 없음.

## API
GET `/api/project-programs/unified?projectId=<owned active patent project>`
인증 필수. 401 unauthenticated, 404 project_not_found, 503 storage_unavailable. Cache-Control private,no-store.
응답 `{ok:true,items,tracking}`. 각 item은 기존 Program 필드와 `sources`, `manualRecordId`, `manualVersion`, `identityKeys`, `category`(tracking/reference), `displayStatus`, `sourceLabel`을 가진다. sources는 `{kind,id,url,lastSuccessAt,state,record}` 배열이며 record에 원래 자료 전체를 보존한다. manualRecordId가 있으면 기존 PATCH /api/project-programs/:manualRecordId 및 해당 manualVersion(=sources manual record.version)을 사용한다. 대표 item.version으로 다른 source를 수정하지 않는다.

공식 상세 URL의 공고 고유ID+연도가 같은 항목만 연결한다. K-Startup pbancSn, MSS bcIdx, Bizinfo pblancId만 지원. 제목 유사성·기관 홈·목록 URL로 연결하지 않는다. snapshot에 명시된 복수 수정 공고 링크는 그 snapshot 자체가 연결 근거이며 원본 links를 모두 보존한다. 우선 표시: 사용자 확정 날짜가 있는 수동 원장 > Notion > 미확정 수동 > snapshot. 모든 원본을 sources.record에 보존하므로 메모·자료 링크를 버리지 않는다. 별도 migration이나 원본 업데이트 없음.

`tracking`은 기존 Notion cache state/시각/errorCode/sourceErrors를 유지한다. expired/error/미연결은 사업 없음이 아니다. unified GET은 원격 API 호출·수집을 수행하지 않는다. 기존 `/notion` GET/POST 경로가 갱신 담당이며 이 UI에서는 상태/갱신 동작만 제공하고 별도 목록을 중복 렌더하지 않는다. 스냅샷은 항상 과거 참고 자료이며 자동 추적이라고 표시하지 않는다.

Notion upstream status is stored as a safe diagnostic without provider body: HTTP 401 → `notion_auth_expired`, 403 → `notion_permission_required`, 404 → `notion_source_missing`, 429 → `notion_rate_limited`. The grant UI keeps the last successful cache and distinguishes reauthentication, sharing the existing app integration to the `공고·기회` data source, and a missing/moved target. The registered data source is `b392145a-b62f-4149-9177-065f881365a0`; its application identity is `공고 키` + `App project ID`. No source title similarity is used for joins.

앱 생성 한국어는 displayStatus/sourceLabel/categoryLabel, `grantStatusLabel`, `grantTrackingLabel` helper로 제공. enum과 원문 title/summary/기관명/URL은 유지한다.

검증: 공고 ID/연도 연결, generic URL·유사 제목 미병합, 수정본 원본 보존, 사용자 확정 우선, owner/project 격리, cache 실패·만료 표시. 담당 Codex backend → Claude frontend → Codex 최종 통합.

## 구현 검증
2026-10-23 `node --test tests/ux18-grants.test.mjs tests/ux04-project-programs.test.mjs tests/grant-notion-sync.test.mjs`: 21 pass. 합성 D1 및 provider fixture만 사용. 실제 운영 목록·Notion 원격 읽기는 이 하위 작업에서 수행하지 않았다.

## 기존 참고 등록 관계 보완
기존 register-references가 복사하는 GRANT_PROGRAMS의 정확한 `(name/title, targetYear, first sourceUrl)` tuple과 일치하는 수동 원장만 해당 snapshot과 `linked_reference:<snapshot key>`로 연결한다. 이는 확인된 등록 코드와 원본 tuple에 근거한 참고자료 관계이며, generic URL 자체를 공고 고유ID로 승격하지 않는다. 제목·연도·URL 중 하나라도 다르면 연결하지 않는다. Notion 또는 임의 수동 항목끼리 이 규칙으로 연결하지 않는다. sources.record에 양쪽 원본·메모·자료를 모두 보존한다.
