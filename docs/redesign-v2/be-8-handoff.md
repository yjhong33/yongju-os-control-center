# BE-8 인계 · Notion 연결 확대·제한된 쓰기·정기 읽기 (Codex)

> 작성: Claude(설계), 2026-10-05. 근거 설계: [notion-sync.md](./notion-sync.md). 화면: D8·M7 설정, Notion 상태 보드(D8S·M7S).
> 역할: Codex가 API·DB·권한 검사·동기화·예약 실행을 구현한다. Claude는 FE-8(화면)을 이 계약에 맞춘다.
> 이 문서는 TASK 분해 초안이다. 각 작업은 `TASKS/`의 개별 문서로 옮길 때 상태를 다시 판정한다. **BE-8 전체를 Ready로 표시하지 않는다.**

## 0. 공통 규칙 (모든 하위 작업)

| 항목 | 규칙 |
|---|---|
| 보존 | Task 29(로컬 `7ea7370`, 0005)와 IMPL-01(Codex 미커밋, 0005·0006)을 재작성·유실하지 않는다. BE-8 마이그레이션은 그 다음 번호로, 착수 시 기준 브랜치에서 확정 |
| 마이그레이션 | append-only. 기존 `notion_snapshot`·`notion_read_state` 유지. 로컬 D1에서 적용·전후 행 수 확인. 운영 적용은 사용자 승인 후 |
| 비밀값 | Notion 토큰은 서버 secret(`NOTION_API_TOKEN`)만. data source ID는 서버 설정 또는 D1(사용자 범위). 클라이언트·로그·문서·Git에 비밀값과 원본 Notion 오류 금지(D-012) |
| Notion 클라이언트 | 래퍼 하나로 모든 호출. 허용 메서드: data source 조회·스키마, 페이지 조회, 검색, 페이지 `properties` 수정만. `in_trash`·`erase_content`·`template`·`icon`·`cover`·`is_locked`·블록·DB 생성·스키마 수정은 래퍼에 두지 않는다. `Notion-Version: 2026-03-11`, `archived` 대신 `in_trash` |
| 재시도 | 429·529: `Retry-After` 존중 + 지수 백오프·지터, 최대 3회 후 수동. `public_api_request_blocked` 재시도 금지. 5xx는 읽기만 재시도. 쓰기 503은 `retry_guidance` 확인 후 다시 읽기(반복 쓰기 금지) |
| 멱등성 | 쓰기는 `outbox_id` + 변경 값 해시를 멱등 키로. 적용 전 Notion 현재 값이 이미 변경 값이면 쓰지 않고 `applied`. 같은 apply 두 번 → 쓰기 1회 |
| 중복 실행 방지 | 대상별·작업별 D1 임대(lease) 행. 만료 전 다른 실행은 건너뜀 |
| 커서 | 서버(D1)에 대상별 `last_edited_time` 커서와 진행 중 `next_cursor` 저장. 실패 시 마지막 확정 커서에서 재개 |
| 부분 실패 | 항목 단위로 상태 저장. 성공한 항목은 확정, 실패 항목만 재시도. 실행 결과에 성공·실패 수 |
| 상태 정직성 | 실제 조회·쓰기 성공 전 `unverified`. "connected"·"synced"는 성공 기록이 있을 때만 |
| 생성형 AI | 호출 없음(D-016) |
| 사용자 범위 | 모든 테이블 `user_id`, 모든 쿼리 사용자 범위 |

## 1. 데이터 모델 요구사항 (제안 — 이름·열은 Codex가 확정)

| 테이블 | 핵심 열 |
|---|---|
| `notion_targets` | `id`, `user_id`, `notion_object_id`(사용자별 UNIQUE), `object_type`(data_source·page), `title`, `link_kind`(project·learning·application_history), `project_id`, `access_requested`(read·read_write), `read_state`·`write_state`(unverified·ok·forbidden·error·needs_remap), `last_read_attempt_at`, `last_read_ok_at`, `last_write_attempt_at`, `last_write_ok_at`, `last_error_code`, `status`(active·paused·removed) |
| `notion_property_maps` | `target_id`, `app_field`, `notion_property_id`, `notion_property_name`, `notion_type`, `direction`(notion_to_app·app_to_notion·both), `ledger`(notion·app), `write_allowed`, `user_confirmed_at`, `schema_checked_at`, `state`(ok·needs_remap) |
| `notion_option_maps` | `property_map_id`, `app_value`, `notion_option_id`, `notion_option_name`, `user_confirmed_at` |
| `notion_item_links` | `target_id`, `notion_page_id`, `app_entity_type`, `app_entity_id`, UNIQUE(`user_id`, `notion_page_id`, `app_entity_type`) |
| `notion_sync_base` | `item_link_id`, `app_field`, `base_value`, `notion_last_edited_time`, `app_updated_at`, `confirmed_at` |
| `notion_outbox` | `id`, `item_link_id`, `app_field`, `from_value`, `to_value`, `idempotency_key`, `status`(pending·previewed·applying·applied·failed·conflict·held·cancelled), `attempts`, `next_attempt_at`, `last_error_code`, `preview_id`, `applied_at` |
| `notion_conflicts` | `item_link_id`, `app_field`, `base_value`, `app_value`, `notion_value`, `detected_at`, `resolution`(app·notion·deferred), `resolved_at` |
| `notion_write_log` | append-only: `notion_page_id`, `property_id`, `before_value`, `after_value`, `request_id`, `result`, `at` |
| `notion_sync_cursors` | `target_id`, `edited_since`, `page_cursor`, `updated_at` |
| `notion_sync_runs` | `id`, `kind`(manual_read·scheduled_read·apply), `lease_until`, `started_at`, `finished_at`, `targets_done`, `items_ok`, `items_failed`, `result` |
| `notion_sync_settings` | `user_id`, `scheduled_enabled`, `interval_minutes`, `paused_reason`(none·free_quota·user·disconnected), `resume_after` |
| `notion_sync_usage` | `day_utc`, `notion_requests`, `d1_rows_written`, `cpu_limit_errors`, `runs` |
| `learning_record_links` | `app_record_id`, `notion_page_id`, `linked_at`, `unlinked_at`, `linked_by`(user) |

## 2. 하위 작업

준비도 표기: **Ready 후보**(설계 PR 승인 후 바로 착수 가능, 외부 접근 없음) · **조건부**(외부 읽기·승인 필요) · **보류**(사용자 답·권한 필요).

### BE-8.0 계약·스키마·클라이언트 래퍼·모의 테스트 — Ready 후보

| 항목 | 내용 |
|---|---|
| 범위 | §1 테이블 마이그레이션(로컬), Notion 클라이언트 래퍼(허용 메서드만), 재시도·멱등·lease·커서 유틸, 상태 모델(`unverified`→`ok` 전이), API 라우트 골격과 응답 스키마, 모의 Notion 서버 |
| 의존성 | 설계 PR #45 승인. Task 29·IMPL-01의 마이그레이션 순서 확인 |
| API 계약 | §3 전 엔드포인트의 요청·응답 타입과 오류 코드(`permission_error`·`schema_error`·`needs_remap`·`rate_limited`·`conflict`·`quota_paused`·`error`) |
| 승인 경계 | 외부 Notion 호출 없음, 운영 D1 없음 |
| 테스트 | 래퍼가 금지 필드·엔드포인트를 만들 수 없음(정적·단위), 재시도 정책(429 Retry-After, 529, 쓰기 503 retry_guidance, request_blocked), 멱등 키, lease 경합, 커서 재개, 기존 Quest 읽기 회귀, 로컬 마이그레이션 전후 행 수 |
| 완료조건 | 위 테스트 통과, `pnpm validate:project`·`pnpm build` 통과, 기존 notion 테스트 전부 통과 |

### BE-8.1 대상 등록·읽기 확인 — 조건부 (Quest DB 먼저)

| 항목 | 내용 |
|---|---|
| 범위 | 대상 후보 검색(저장 안 함), 대상 등록·권한 요청 저장, 읽기 확인(스키마 + 첫 페이지), 수동 읽기, 증분 읽기 커서, 항목 링크, 연결 해제(소프트, 예약 읽기·대기 쓰기 중단) |
| 의존성 | BE-8.0. Quest DB는 기존 공유·토큰 사용. 다른 대상은 사용자 공유(Q2) |
| API | `GET /api/notion/connection`, `GET /api/notion/candidates?q=`, `POST/PATCH/DELETE /api/notion/targets[/:id]`, `POST /api/notion/targets/:id/verify`, `POST /api/notion/targets/:id/pull` |
| 승인 경계 | 운영에서의 첫 읽기 확인은 배포 후 사용자 확인. Quest 항목 ↔ 앱 프로젝트 연결은 Q1 답 전까지 비워 둠 |
| 테스트 | 모의: 미공유 404, 권한 403, 워크스페이스 블록 한도 403 메시지 분기, 스키마 누락 → `schema_error`, 페이지네이션(`has_more`) 이어 읽기, `in_trash` 항목 처리, 중복 링크 UNIQUE, 해제 후 예약·대기 쓰기 중단 |
| 완료조건 | 모의 테스트 통과. 배포 후 Quest DB `read_state=ok`와 마지막 성공 시각이 실제 조회로 기록(사용자 확인). 다른 대상은 공유된 것만 |

### BE-8.2 스키마·속성 매핑·재매핑 — 조건부

| 항목 | 내용 |
|---|---|
| 범위 | data source 스키마 조회 → 매핑 후보, 사용자 확인 저장, 선택지 대응 저장, 스키마 변경 감지(삭제·형식 변경·선택지 불일치) → `needs_remap`·쓰기 중지 |
| 의존성 | BE-8.1. Status 선택지 대응은 Q4 |
| API | `GET/PUT /api/notion/targets/:id/mappings`, `PUT /api/notion/mappings/:id/options` |
| 승인 경계 | 쓰기 허용(`write_allowed`)은 사용자 확인(`user_confirmed_at`) 없이는 true 불가. 허용 앱 필드: status, next_action, (속성이 존재하고 사용자가 지정한 경우에만) planned_on. 원본 마감일·Google 일정 필드는 쓰기 대상 아님 |
| 테스트 | 허용 밖 필드 `write_allowed:true` → 400, 미확인 선택지 → 쓰기 거부, 속성 삭제·형식 변경 시뮬레이션 → `needs_remap`과 다른 속성 정상 |
| 완료조건 | 모의 테스트 통과. Quest DB 매핑은 notion-sync.md §5 초안을 사용자 확인으로 확정 |

### BE-8.3a 보낼 변경·미리보기·적용 (모의) — Ready 후보

| 항목 | 내용 |
|---|---|
| 범위 | outbox 적재(앱 변경 → pending), 미리보기(다시 읽기, 판정), 적용(직전 재확인, 충돌 보류, 멱등, 쓰기 후 재확인), 항목별 재시도·취소, 충돌 해결, `notion_write_log` |
| 의존성 | BE-8.0 |
| API | `GET /api/notion/outbox?status=`, `POST /api/notion/outbox/preview {ids}` → `{previewId, items:[{id, target, property, notionNow, base, toValue, verdict}]}`(10분 유효), `POST /api/notion/outbox/apply {previewId, ids}` → 항목별 `{id, status, attempts, nextAttemptAt?, errorCode?}`, `POST /api/notion/outbox/:id/retry`, `POST /api/notion/outbox/:id/cancel`, `GET /api/notion/conflicts`, `POST /api/notion/conflicts/:id/resolve {choice}` |
| 승인 경계 | 외부 쓰기 없음(모의만) |
| 테스트 | §6 3자 비교 전 경우, 미리보기 후 원본 변경 → 보류, 이미 같은 값 → 쓰기 0회, 503 retry_guidance → 재조회만, 429 백오프, 부분 실패(3개 중 1개 실패) 후 실패 항목만 재시도, 만료된 previewId 거부, 정기 읽기 중에도 outbox 미전송 |
| 완료조건 | 테스트 통과, 쓰기 요청 본문에 허용 속성 키만 포함함을 단언 |

### BE-8.3b 실제 제한 쓰기 검증 — 보류

| 항목 | 내용 |
|---|---|
| 범위 | 테스트 대상에서 실제 쓰기 1회 → 다시 읽어 확인 → `write_state=ok`. 이후 실제 대상은 사용자가 화면에서 적용 |
| 의존성 | BE-8.2, BE-8.3a, Q3(쓰기 허용), Q5(테스트 대상), 사용자의 Update content 활성화 |
| 승인 경계 | 실제 쓰기 직전 사용자 승인. 운영 마이그레이션 승인. 에이전트는 Notion 권한·공유를 바꾸지 않음 |
| 완료조건 | 테스트 대상 쓰기·재조회 일치, `notion_write_log` 기록, 실제 대상 쓰기는 사용자 적용으로만 |

### BE-8.4a 정기 읽기 실행 구성·무료 한도 검증 — Ready 후보 (조사·로컬만)

| 항목 | 내용 |
|---|---|
| 범위 | notion-sync.md §8 검증 항목 1~5. Sites 예약 실행 지원, 안 A/B/C 비교, 계정 한도(기존 앱 사용량 포함), 로컬에서 정기 읽기 1회의 CPU·하위 요청·D1 문 수 측정(모의 Notion) |
| 의존성 | BE-8.0 |
| 승인 경계 | Cron 등록·배포·요금제 변경·결제 등록 금지. 대시보드는 읽기만 |
| 산출물 | 판정표(무료 가능 / 무료 가능성 미확인 / 무료 불가)와 근거 링크·날짜, 권장안, 필요한 사용자 승인 항목 |
| 완료조건 | 판정표 PR. 무료 불가면 BE-8.4b를 "수동 읽기만"으로 축소 제안 |

### BE-8.4b 정기 읽기 구현·배포 후 검증 — 보류

| 항목 | 내용 |
|---|---|
| 범위 | 예약 핸들러(읽기만), lease, 예산 상한(대상 K개·Notion 20·D1 20), 커서 이어 읽기, `notion_sync_usage` 기록, 50/70/85% 단계(간격 2배 → 60분 → 일시 중지), UTC 자정 후 재개, 설정 on/off·간격, 연결 해제 시 중단 |
| 의존성 | BE-8.4a 판정 "무료 가능", Q6 승인, BE-8.1 |
| API | `GET/PUT /api/notion/schedule {enabled, intervalMinutes}` → `{enabled, intervalMinutes, state: off·waiting·reading·paused_quota·paused_user, lastAttemptAt, lastSuccessAt, resumeAfter, freeTier: verified·unverified}` |
| 승인 경계 | Cron 등록·배포는 사용자 승인. 유료 기능 사용 금지 |
| 테스트 | 정기 실행이 outbox를 보내지 않음, lease 겹침, 예산 초과 시 커서 저장 후 종료, 단계별 간격 확대·일시 중지·재개, 해제 시 중단 |
| 완료조건 | 배포 후 맥북·브라우저가 꺼진 상태에서 최소 3회 연속 정기 실행 성공 기록(시각)을 사용자와 확인. 무료 한도 사용량이 판정표 범위 안 |

### BE-8.5 학습 기록 연결·중복 후보 — 조건부

| 항목 | 내용 |
|---|---|
| 범위 | `learning_record_links`, 중복 후보 계산(같은 날짜 + 제목 유사, 연결 없음), 연결·해제 API, 집계 규칙(연결 쌍 1건) |
| 의존성 | BE-6(학습 이력), BE-8.1. 실제 데이터는 학습 기록 DB 공유(Q2) 후 |
| API | `GET /api/learning/duplicates?from&to`, `POST /api/learning/links {appRecordId, notionPageId}`, `DELETE /api/learning/links/:id`(소프트, `unlinked_at`) |
| 승인 경계 | 기록 삭제·덮어쓰기 없음 |
| 테스트 | 같은 날짜·제목만으로 자동 병합 안 함, 연결 시 1건 집계, 해제 시 2건, 기존 기록 행 수 불변 |
| 완료조건 | 테스트 통과, BE-6 집계 회귀 없음 |

## 3. 순서와 막힘

```
BE-8.0 ──┬─ BE-8.1 ── BE-8.2 ──┬─ BE-8.3b (Q3·Q5·Update content)
         ├─ BE-8.3a ───────────┘
         ├─ BE-8.4a ── BE-8.4b (판정·Q6)
         └─ (BE-6) ── BE-8.5 (Q2)
```

| 사용자 답이 없을 때 | 계속 가능한 것 | 멈추는 것 |
|---|---|---|
| Q1 | BE-8.0, 8.1 대상 등록·읽기 확인, 8.3a, 8.4a | Quest 항목 ↔ 앱 프로젝트 연결 |
| Q2 | 위 + Quest DB만으로 8.1·8.2 | 다른 대상 읽기, 8.5 실데이터 |
| Q3·Q5 | 8.3a(모의) | 8.3b 실제 쓰기 |
| Q4 | Next Quest 매핑 | Status 쓰기 |
| Q6 | 8.4a | 8.4b 배포·Cron |

## 4. FE-8과의 접점

화면은 위 API 응답의 상태 값만으로 그린다(목업의 미리보기 전환·강제 실패는 시연 전용). 필요한 필드: 대상별 `read_state`·`write_state`·마지막 시도·마지막 성공, 매핑 `state`·선택지 대응, outbox 항목 판정·상태·다음 시도 시각, 정기 읽기 `state`·`freeTier`·`resumeAfter`, 충돌 3값과 시각.
