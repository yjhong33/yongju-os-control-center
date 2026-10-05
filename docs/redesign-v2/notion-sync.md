# Notion Sync · 읽기 확대와 제한된 쓰기 (BE-8 설계)

> 상태: **설계(Proposed)**. 결정 D-7(2026-10-05 수정)에 따른 백엔드 TASK 설계다. 이 문서 작성 중 Notion 권한 변경, 실제 쓰기, 운영 DB 변경, 구현은 하지 않았다.
> 확인하지 못한 외부 사양은 **확인 필요**로 표시했다. 착수 전에 현재 Notion API 문서로 다시 확인한다.

## 1. 범위

| 포함 | 제외 |
|---|---|
| 사용자가 고른 여러 Notion DB·페이지를 앱의 프로젝트·학습·지원 이력에 연결 | 사용자가 고르지 않은 항목 자동 수집 |
| 대상별 권한: 읽기 전용 / 읽기·쓰기 | 페이지·DB 삭제, 휴지통 이동(보관), 복원 |
| 쓰기는 사용자가 허용한 대상 × 속성에만. 첫 범위: **상태 · 실행 예정일 · 다음 행동** | 본문(블록) 쓰기·전체 덮어쓰기, 제목·외부 마감 쓰기 |
| 속성 매핑, 동기화 방향, 기준 원장 지정 | 새 DB·페이지 생성, DB 스키마(속성) 변경 |
| 양쪽 변경 시 충돌 표시와 사용자 선택 | 충돌 자동 해결(마지막 쓰기 우선 등) |
| 쓰기 전 미리보기, 적용 결과, 재시도 | Notion 공유·권한 설정 변경(사용자가 Notion에서 직접) |
| 기존 Quest DB 읽기(D-010) 유지 | 사이트 내 생성형 AI 호출 |

## 2. 착수 조건 (모두 충족해야 TASK를 Ready로 바꾼다)

1. **실제 연결 대상 목록**: 사용자가 DB·페이지 URL(또는 ID), 종류, 연결 위치(프로젝트/학습/지원 이력과 대상 앱 프로젝트), 요청 권한(읽기 전용/읽기·쓰기)을 정한다.
2. **쓰기 허용 속성 목록**: 읽기·쓰기 대상마다 Notion 속성 이름·형식과 앱 필드 대응을 정한다. 첫 범위 밖 속성은 넣지 않는다.
3. **Notion 쪽 준비(사용자가 직접)**: 각 대상의 연결(Connections)에 통합을 추가하고, 통합 기능에서 내용 읽기·내용 수정을 켠다. 앱·에이전트는 이 설정을 바꾸지 않는다.
4. **쓰기 검증용 테스트 대상**: 실제 데이터가 아닌, 사용자가 지정한 테스트 페이지 또는 테스트 DB 1개.
5. **반영 방식 결정**: 기본은 "보낼 변경"에서 미리보기 후 수동 적용. 자동 반영 여부는 미해결(N-1).
6. **마이그레이션 번호**: 착수 시 기준 브랜치에서 확정(0005 자료함 → 0006 메모 보관 이후).

## 3. 필요한 권한

| 항목 | 필요 | 비고 |
|---|---|---|
| 통합 유형 | 현재 내부 통합(D-010) 유지 | 공개 OAuth 전환은 범위 밖. **확인 필요**: 현재 토큰의 통합 기능 설정 |
| 통합 기능 | 내용 읽기(Read content), 내용 수정(Update content) | 내용 삽입(Insert content)은 쓰지 않음. 이름·구성 **확인 필요** |
| 대상 공유 | 대상별로 사용자가 Notion에서 통합 연결 | 통합 기능은 통합 전체에 적용되므로 **대상·속성 제한은 앱 서버에서 강제**한다 |
| 앱 권한 | 로그인 사용자 본인 데이터만(`user_id` 범위) | 기존 인증(ChatGPT 헤더) 그대로 |
| 비밀값 | Notion 토큰은 서버 secret. 화면·로그에 노출 금지 | 기존 방식 유지 |

## 4. 데이터 모델 (append-only migration, 모두 `user_id` 범위)

| 테이블 | 핵심 열 | 용도 |
|---|---|---|
| `notion_targets` | `notion_object_id`(사용자별 UNIQUE), `object_type`(database·page), `title`, `url`, `link_kind`(project·learning·application_history), `project_id`, `access_requested`(read·read_write), `read_state`(unverified·ok·forbidden·error), `write_state`(unverified·ok·forbidden·error), `last_read_ok_at`, `last_write_ok_at`, `last_error`, `status`(active·paused·removed) | 연결 대상. 해제는 `removed`(소프트), Notion은 건드리지 않음 |
| `notion_property_maps` | `target_id`, `app_field`, `notion_property_id`, `notion_property_name`, `notion_type`, `direction`(notion_to_app·app_to_notion·both), `ledger`(notion·app), `write_allowed`, `schema_checked_at` | 속성 매핑. `write_allowed`는 대상이 read_write이고 `app_field` ∈ {status, planned_on, next_action}일 때만 true 가능 |
| `notion_item_links` | `target_id`, `notion_page_id`, `app_entity_type`, `app_entity_id`, UNIQUE(`user_id`, `notion_page_id`, `app_entity_type`) | DB 행·페이지 ↔ 앱 항목 연결. 같은 Notion 항목 중복 저장 방지 |
| `notion_sync_base` | `item_link_id`, `app_field`, `base_value`(JSON), `notion_last_edited_time`, `app_updated_at`, `synced_at` | 3자 비교용 기준 값. **읽기·쓰기가 확인된 뒤에만** 갱신 |
| `notion_outbox` | `item_link_id`, `app_field`, `from_value`, `to_value`, `origin`, `status`(pending·previewed·applied·failed·conflict·cancelled), `attempts`, `last_error`, `preview_id`, `applied_at` | 보낼 변경. 실패해도 값 보존 |
| `notion_conflicts` | `item_link_id`, `app_field`, `base_value`, `app_value`, `notion_value`, `detected_at`, `resolution`(app·notion·deferred), `resolved_at` | 충돌 기록 |
| `notion_write_log` | `notion_page_id`, `property_id`, `before_value`, `after_value`, `request_id`, `result`, `at` | 쓰기 감사·복구용. 수정·삭제 없음(append-only) |

기존 Quest DB 저장본(D-010)은 그대로 두고, 첫 연결 때 `notion_targets`에 Quest DB 행을 만들어 이어 쓴다. 기존 행 수 변화 없음을 전후로 확인한다.

## 5. 앱 API 계약 (신규 제안)

| 메서드·경로 | 요청 | 응답·동작 |
|---|---|---|
| `GET /api/notion/connection` | — | `{ integration: connected·not_connected·error, capabilities: { read, update }, lastReadOkAt, lastWriteOkAt }`. 확인 전 값은 `unverified` |
| `GET /api/notion/candidates?q=` | 검색어 | 통합에 공유된 DB·페이지 목록(Notion 검색). **저장하지 않음** |
| `POST /api/notion/targets` | `{ notionObjectId, linkKind, projectId?, accessRequested }` | 대상 생성, `read_state=unverified`. 이어서 읽기 확인 1회 |
| `PATCH /api/notion/targets/:id` | `{ accessRequested?, linkKind?, projectId?, status? }` | 권한 낮추기는 즉시, 높이기는 `write_state=unverified`로 되돌림 |
| `DELETE /api/notion/targets/:id` | — | 앱 쪽 연결 해제(`removed`). Notion 변경 없음 |
| `POST /api/notion/targets/:id/verify` | — | 읽기 확인(스키마·첫 페이지 조회). 쓰기는 실제 쓰기 성공 전까지 `unverified` |
| `GET/PUT /api/notion/targets/:id/mappings` | 매핑 목록 | 서버가 허용 속성·형식 검증. 허용 밖 `write_allowed:true`는 400 |
| `POST /api/notion/targets/:id/pull` | — | Notion → 앱 읽기. 결과 `{ updated, conflicts, skipped }` |
| `GET /api/notion/outbox?status=` | — | 보낼 변경 목록 |
| `POST /api/notion/outbox/preview` | `{ ids }` | 대상 페이지를 **다시 읽어** 항목별 `{ notionNow, base, toValue, verdict: applicable·conflict·forbidden·schema_changed }`와 `previewId`(10분 유효) |
| `POST /api/notion/outbox/apply` | `{ previewId, ids }` | `applicable`만 쓰기. 쓰기 직전 한 번 더 읽어 기준과 다르면 `conflict`로 전환. 성공 후 다시 읽어 값 확인 → `applied`, 기준 값·`last_write_ok_at` 갱신 |
| `POST /api/notion/outbox/:id/retry` | — | `failed` 항목 재시도(같은 검사 반복) |
| `POST /api/notion/outbox/:id/cancel` | — | 보내지 않음. 앱 값은 유지 |
| `GET /api/notion/conflicts` · `POST /api/notion/conflicts/:id/resolve` | `{ choice: app·notion·deferred }` | `app`: 보낼 변경에 다시 넣음(미리보기 거침). `notion`: 앱 값을 Notion 값으로. `deferred`: 양쪽 유지 |

Notion API 사용 범위(서버 내부): 검색, DB(또는 데이터 소스) 스키마·조회, 페이지 조회, **페이지 속성 수정만**. 페이지 보관·삭제, 블록 추가·수정·삭제, DB 생성·스키마 수정 호출은 클라이언트 래퍼에 두지 않는다. Notion API 버전별 DB/데이터 소스 경로 차이와 요청 한도는 **확인 필요**.

## 6. 동기화 방향과 기준 원장 (기본값)

| 앱 필드 | 방향 | 기준 원장 | 쓰기 |
|---|---|---|---|
| 제목 | Notion → 앱 | Notion | 안 함 |
| 상태 | 양방향 | 앱 | 허용 시 |
| 실행 예정일(`planned_on`) | 앱 → Notion | 앱 | 허용 시 |
| 다음 행동 | 양방향 | 앱 | 허용 시 |
| 외부 마감 | Notion → 앱 | Notion | 안 함 |
| 본문 | Notion → 앱(읽기·발췌) | Notion | 안 함 |

- 기준 원장은 "평소 어느 쪽 값을 정본으로 보는가"이다. 기준 원장이 앱이어도 Notion 쪽 변경을 조용히 덮어쓰지 않는다.
- 읽기 전용 대상은 모든 필드가 Notion → 앱, 기준 원장 Notion.
- 홈 "내일로"(D-9)는 앱의 `planned_on`만 바꾸고, 쓰기 허용 대상이면 보낼 변경에 추가한다. 즉시 Notion을 바꾸지 않는다.

## 7. 충돌 처리

3자 비교: 기준 값 B(마지막으로 양쪽이 같다고 확인한 값), 앱 값 A, Notion 값 N.

| 경우 | 처리 |
|---|---|
| A = B, N ≠ B | Notion 변경을 앱에 반영(읽기) |
| A ≠ B, N = B | 보낼 변경 대상(미리보기 후 적용) |
| A ≠ B, N ≠ B, A = N | 같은 값. 기준 값만 갱신 |
| A ≠ B, N ≠ B, A ≠ N | **충돌**. 자동 덮어쓰기 금지, 사용자 선택 |
| 속성 이름·형식 변경, 삭제 | `schema_changed`. 해당 매핑 쓰기 중지, 설정에 표시 |
| 대상 페이지가 휴지통·접근 불가 | `forbidden`/`error`. 앱 데이터 유지, 쓰기 중지 |

Notion에는 조건부 쓰기(버전 일치 검사)가 없어 "쓰기 직전 다시 읽기"와 "쓰기 후 다시 읽기"로 확인한다. 직전 읽기와 쓰기 사이의 짧은 경합은 남으며, 쓰기 후 읽은 값이 보낸 값과 다르면 충돌로 기록한다.

## 8. 실패·재시도

| 상황 | 표시 | 처리 |
|---|---|---|
| 권한 부족(Notion 권한 없음) | 대상 "권한 부족" | 해당 대상 쓰기 중지, 값 보존. 사용자가 Notion에서 권한 수정 후 "권한 다시 확인" 또는 읽기 전용으로 낮춤 |
| 요청 과다·일시 오류 | 항목 "저장 실패" + 다시 시도 | 자동 재시도는 지수 백오프로 최대 3회, 이후 수동. 요청 한도 수치는 **확인 필요** |
| 검증 오류(형식·선택지 없음) | 항목 "저장 실패 · 값 형식" | 재시도하지 않음. 매핑 확인 안내 |
| 읽기 실패 | 통합 "읽기 실패", 저장본과 시각 표시 | 보낼 변경은 보내지 않고 보관 |

## 9. 데이터 보존

- 새 테이블만 추가(append-only migration). 기존 Quest 저장본·앱 데이터 삭제·변환 없음. 마이그레이션 전후 행 수와 복구 가능한 백업 확인(IMPL 공통 규칙).
- 연결 해제·대상 제거는 소프트 상태 변경. 가져온 데이터는 보관함 규칙에 따라 보존.
- 모든 쓰기는 `notion_write_log`에 이전·이후 값을 남긴다. 되돌리기는 이전 값을 "보낼 변경"으로 다시 넣는 방식(미리보기 거침).
- 실패·충돌 시 앱 값과 보낼 변경을 지우지 않는다.

## 10. 테스트 (Notion은 모의 서버/클라이언트로)

1. 허용 밖 속성·읽기 전용 대상 쓰기 요청을 서버가 거부(매핑 PUT, apply 모두).
2. 쓰기 요청 본문에 허용 속성 키만 포함. 블록·보관·삭제·DB 생성 엔드포인트 호출이 0회임을 클라이언트 모의 객체로 단언.
3. 충돌 표(§7)의 모든 경우, 쓰기 직전 재조회에서 바뀐 경우, 쓰기 후 재조회 불일치.
4. 권한 없음, 검증 오류, 요청 과다(재시도·백오프), 서버 오류 응답별 상태 전이와 값 보존.
5. 미리보기 만료 후 apply 거부, 같은 apply 두 번(중복 쓰기 없음).
6. 실제 성공 전 상태가 `unverified`로 남는지(연결됨·동기화 완료로 바뀌지 않음).
7. 같은 Notion 항목 중복 연결 방지(UNIQUE), 대상 제거 후 재추가.
8. 기존 Quest DB 읽기 경로 회귀 테스트, 마이그레이션 로컬 D1 적용·전후 행 수.
9. 사이트 내 생성형 AI 호출 없음(기존 검사 유지).

## 11. 승인 경계

| 작업 | 누가·언제 |
|---|---|
| Notion 공유·통합 기능 변경 | 사용자만, Notion에서 직접. 에이전트 금지 |
| 실제 Notion 쓰기 | 구현·테스트 중 금지(모의만). 사용자가 지정한 테스트 대상에서 사용자 승인 후 1회 검증, 이후 실제 대상은 사용자가 화면에서 직접 적용 |
| 운영 D1 마이그레이션 | 사용자 승인 후. 백업·행 수 확인 |
| 쓰기 허용 속성 추가 | 설계 변경으로 취급, 이 문서와 결정 갱신 후 |
| 배포·병합 | 사용자 |

## 12. 화면 연결

D8·M7 설정 목업이 이 설계를 보여 준다: 연결 대상 선택, 대상별 권한과 실제 상태(읽기·쓰기 성공 시각), 속성 매핑·방향·기준 원장·쓰기 허용, 보낼 변경 미리보기·적용 결과, 권한 부족·저장 실패·충돌·재시도. 목업의 모든 대상·항목은 **샘플·실제 매핑 미확인**이다.

## 13. 미해결

| ID | 항목 |
|---|---|
| N-1 | 보낼 변경 반영 방식: 수동 적용만(기본) vs 대상별 자동 반영 허용 |
| N-2 | 실제 연결 대상 목록과 연결 위치, 대상별 권한 |
| N-3 | 대상별 쓰기 허용 속성과 Notion 속성 이름·형식(상태 선택지 대응 포함) |
| N-4 | Notion 읽기 주기(수동/정기)와 Sites 예약 실행 지원 여부 |
| N-5 | 학습 기록 DB를 연결하면 학습 결과를 "직접 기록"과 어떻게 합칠지(중복 기준) |
| N-6 | Notion API 버전(DB/데이터 소스 구분)·요청 한도·통합 기능 이름 재확인 |
