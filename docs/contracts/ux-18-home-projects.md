# UX-18 홈·프로젝트 표시 계약

상태: Ready (2026-10-23), 내부 설계 검토 Pass. 사용자 요청 범위의 내부 표시 설정이며 외부 서비스 쓰기 없음.

## 조사와 저장소
기존 description PATCH와 journal archive/restore를 재사용한다. pinned는 프로젝트·Tasks 소비처가 있으므로 보존하되 새 홈 정렬에는 사용하지 않는다.
공통 계정 설정 테이블은 없다. weather_settings는 좌표 전용, project_workspace_profiles는 patent CHECK가 있어 재사용 불가.
신규 account_display_settings 단일 계정 JSON+version 테이블은 `db/pending/0024_account_display_settings.sql` 후보로만 제공하고 격리 SQLite에서 검증한다. 공식 drizzle/schema 체인과 배포 baseline은 변경하지 않는다. 원격 적용은 별도 승인 필요하며 미적용 API는 503 schema_required.

## API
`GET /api/display-settings` → `{ok:true,item:{version,sectionOrder,projectOrder,projectAppearance},defaultSectionOrder,iconPresets,colorPresets}`.
`PUT /api/display-settings` body `{expectedVersion,sectionOrder,projectOrder,projectAppearance}` 전체 교체. `reset:true`와 expectedVersion만 보내면 홈 섹션·프로젝트 순서만 기본값 복원(아이콘·색상 유지).
sectionOrder는 `today,next-actions,needs-attention`의 정확한 순열. projectOrder는 현재 접근 가능한 모든 비보관 프로젝트 ID의 정확한 순열(완료·보류 포함).
새 프로젝트는 created_at,id 기준 뒤에 추가. 보관 ID는 응답에서 제외하나 저장 원문에 유지하고 복원 시 기존 위치로 복귀. 저장 시 숨겨진 보관 ID는 서버가 보존.
projectAppearance는 `{[projectId]:{iconPreset,colorPreset}}`, 각 값 null 허용(기본값). icon은 folder,briefcase,book,flask,target. color는 blue,green,amber,violet,rose.
미지·다른 계정 ID, 중복, 누락, enum 오류는 400 invalid_contract. 보관 프로젝트 appearance도 유지. 새로 생성된 프로젝트와 저장이 충돌하면 409 version_conflict.
동일 계정 version CAS. 실패 시 저장된 설정은 변경되지 않음. UI는 편집 전 snapshot을 보관해 취소·실패 복구, 409는 다시 불러오기 안내. Undo는 이전 전체 설정을 최신 version으로 PUT.
서버 기본 appearance는 project ID hash에 따른 안정적 값. module 연결과 무관. 응답 projectAppearance는 현재 비보관 프로젝트 전체의 유효값.

## 기존 API 재사용
`PATCH /api/projects/:id` `{expectedVersion,description}` (null 또는 최대 1500자), title 등 기존 필드 유지.
메모 `PATCH /api/life/journal/:id` `{archived:true}` 보관, `{archived:false}` 복원. DELETE는 405. 사용자 격리 기존 구현 유지.
UI 문구는 "메모 삭제(보관)"와 복구 가능 안내; 성공 뒤 목록과 개수 재조회. 원본 Gmail·첨부·프로젝트는 변경하지 않음.

## 검증
정확 순열, 계정 격리, CAS 경쟁, 보관/복원/추가, 기본 복원, 안정적 preset, schema 미적용, 기존 description/메모 회귀.

## 미적용 schema 승인·적용 절차 (실행 금지 상태)
- 승인 요청은 기존 비공개 Worker의 DB binding `DB`가 가리키는 동일 D1 데이터베이스에 아래 단일 SQL 파일의 테이블 생성만 적용하는 범위로 묶는다. 비용·권한·외부 데이터 쓰기 확대는 없다. 정확한 DB 이름/ID는 운영 설정에서 확인해 승인 대상에 포함한다.
- 조건: 현재 정식 migration 완료 확인, `account_display_settings`가 아직 없음을 읽기 전용으로 확인, 기존 DB 백업 또는 export 완료, 신규 API와 Worker gate 검증 통과, 이 원격 schema 변경에 대한 사용자 명시 승인.
- 승인 후 실행할 단일 적용 명령(현재 실행하지 않음): `pnpm exec wrangler d1 execute <승인된-DB-이름-또는-ID> --remote --file=db/pending/0024_account_display_settings.sql`. 별도 inline SQL이나 다른 migration을 함께 실행하지 않는다.
- SQL 원문은 `CREATE TABLE account_display_settings (user_id TEXT PRIMARY KEY NOT NULL, payload TEXT NOT NULL, version INTEGER NOT NULL, updated_at TEXT NOT NULL);` 하나다. 기존 테이블·사용자 데이터 변경이나 삭제는 없다.
- 적용 후 읽기 전용 table_info 확인과 인증된 GET 응답 확인을 먼저 수행한다. 승인된 계정으로 순서 저장·재조회·동시 수정 409 검증을 진행한다. 테이블이 이미 있으면 재실행하지 않고 schema 비교 후 중단/조사한다. 복구를 위해 테이블을 DROP하거나 사용자 설정을 삭제하지 않는다.
- `reset:true`는 순서만 초기화한다. 아이콘·색상 개별 기본화는 projectAppearance의 각 preset을 null로 지정한다.

## 프로젝트 메모 범위 검증 보강
- 기존 archive/restore PATCH body에 선택 `projectId`를 지원한다. 프로젝트 메모 탭은 `{archived:true,projectId}` 및 Undo `{archived:false,projectId}`를 보낸다.
- user ID와 project ID 조건은 같은 UPDATE 문에서 검증한다. 다른 프로젝트/다른 사용자 메모는 404이며 상태를 변경하지 않는다.
- projectId 생략은 기존 일반 보관함 계약을 유지한다. 명시 null·빈 값·200자 초과·문자열 이외는 422다.
