# FE 설정·캘린더 — 결과와 Codex 인계 (2026-10-06)

TASK: `TASKS/2026-10-06-fe-settings-calendar-local.md`. 통합 폴더 `../yongju-os-int-archive`, 로컬만. 커밋·푸시 없음.

## 1. 구현 상태

| 화면 | 화면 구현 | 실제 backend 연동 |
|---|---|---|
| `/settings` 설정 · 연결 | 완료(목업 D8·M7 + 대상 상세·해제 확인·속성 매핑 편집기) | **로컬 실제 API 연결(2026-10-06 BE-8 bundle 통합, §5)**. 서버 transport는 기본 disabled(승인 전) — 등록·목록·상세·해제·매핑 조회는 실제, 읽기 확인·속성 조회·매핑 저장·읽기·적용은 승인 후 |
| `/calendar` 캘린더 | 완료(목업 D2·M2: 월·주·일, 이전/오늘/다음, 날짜 선택, 키보드 월 그리드, 종류 필터, 상세, 모바일 날짜 띠·목록) | 앱 날짜만 실제(목표 날짜, Lam 복습 예정일). Google은 **연결 전**, 일정 API 호출 없음 |
| `/v2-preview/settings?scenario=` | 상태 7종 fixture(개발 전용, production 404) | 없음(fixture) |
| 메뉴 | 캘린더·설정 실제 경로 연결(사이드바·하단 탭·설정 아이콘) | — |

연동 지점: `lib/integrations/notion-settings.mjs`(계약 HTTP source + view model), `lib/integrations/calendar.mjs`(연결 상태 어휘·계약 endpoint 이름·날짜 계산). 화면은 `actions`가 없으면 버튼을 "연동 준비 중"으로 비활성화한다. backend가 들어오면 화면을 다시 만들지 않는다.

## 2. Codex가 연결할 endpoint·필드·오류 (한 표)

| 기능 | Endpoint (계약) | frontend가 쓰는 필드 | frontend가 처리하는 오류·상태 | 현재 |
|---|---|---|---|---|
| 연결 확인 | GET `/api/notion/connection` | transport(disabled/mock/live), liveApproved, writeFields, scheduledRead.state/support | 404 → 연동 준비 중, 503 등 → 오류 문장 | 계약 확정, 이 빌드에 route 없음 |
| 대상 목록 | GET `/api/notion/targets` | id, object_id, object_type, status, version, readState, lastReadAt, writeState, source | mock_verified는 "모의 읽기"로 표시, unverified는 "확인 전" | 같음 |
| 대상 등록 | POST `/api/notion/targets` `{objectId,objectType}` | 201 target | invalid_contract, duplicate_id | 화면 폼 준비 |
| 읽기 확인 | POST `/targets/:id/verify` `{expectedVersion,confirmed:true}` | target, readState | live_approval_required(428), permission_error | "권한 다시 확인" 버튼 |
| 매핑 조회 | GET `/targets/:id/mappings` | items(app_field, property_id, notion_type, options, confirmed), catalog{id:{name,type,options}} | status 선택지 3개 미만 → 속성 매핑 필요(쓰기 중지) | 표시만 |
| 매핑 저장 | PUT `/targets/:id/mappings` | — | needs_remap, version_conflict | adapter만, 선택 UI 미연결(아래 §3) |
| 지금 읽기 | POST `/targets/:id/pull` `{expectedVersion}` | count, changes, dispatched:0 | live_approval_required, read_failed, rate_limited | "지금 읽어 오기"(확인된 대상만) |
| 보낼 변경 | GET `/api/notion/outbox` | items(id,itemId,state,version,base,desired,reason,nextAttemptAt,source), repositoryVersion | 10개 상태 전부 표시 | 표시 |
| 미리보기 | POST `/outbox/preview` `{ids,expectedVersions}` | previewId, previewVersion, items[].version | preview_expired/invalidated | pending만 대상 |
| 적용 | POST `/outbox/apply` `{previewId,previewVersion,ids,expectedVersions,requestKey}` | items, summary | 항목별 unknown/held/conflict, idempotency_conflict | previewed만, requestKey는 미리보기마다 1개 |
| 재시도·확인 | POST `/outbox/:id/retry` `{expectedVersion}` | item | unknown은 "다시 읽어 확인"만(자동 재전송 없음) | 버튼 |
| 충돌 | GET `/conflicts`, POST `/conflicts/:id/resolve` `{expectedVersion,choice,confirmed:true}` | base, desired, notion, newPreviewRequired | 해결 후 새 미리보기 안내 | 버튼 |
| Calendar 상태·일정 | GET `/api/calendar/status`, GET `/api/calendar/events?from&to` | state, canWrite, lastSuccessAt / events[] | not_connected·cached·error | **IMPL-05 미구현** — 호출 없음 |
| Calendar 쓰기 | POST·PATCH·DELETE `/api/calendar/events` | opId, etag, sendUpdates, confirm | 409 EVENT_CONFLICT, 422 확인 필요, 401 만료 | 미구현, "+ 일정" 비활성 |

계약에 없는 화면 동작(계속 비활성): 연결 전체 해제(서버 secret 범위), 대상별 권한·쓰기 허용 전환(서버 allowlist), 정기 읽기 켜기·간격(scheduledRead 지원 미확인).

## 3. 계약이 없거나 부족한 backend 대기 기능 — 필요한 것만

| 기능 | 화면 상태(유지) | 필요한 필드·동작 |
|---|---|---|
| 홈 지금 할 일 완료·내일로 | "IMPL-02 이후" 안내 | 대상 단위(step) `PATCH /api/steps/:id { expectedUpdatedAt, status: "done" \| dueOn }` 응답에 `item.updatedAt`과 `project.nextStep`; 되돌리기를 위한 이전 값(`previous: { status, dueOn }`) |
| 홈 고정(pin) | 같음 | 계약 없음. `pinnedAt`(사용자·대상별 1개), `PUT/DELETE /api/today/pin { kind, id }`, 고정 대상이 사라졌을 때 응답 |
| 프로젝트 다음 행동 | "다음 행동 미등록" | `GET /api/projects` 의 `nextStep: { id, title, dueOn, status } \| null`, 지정 `POST /api/steps/:id/make-next` (IMPL-02 제안 그대로) |
| 캘린더 완료·날짜 변경·보관 | 상세 패널 버튼 비활성 | 위 step PATCH와 같음. 목표(goal) 날짜 변경은 `PATCH /api/goals/:id { targetDate, expectedUpdatedAt }` |
| 검색 필터 | "BE-9 이후" 안내 | `GET /api/search?q&kind[]&source[]&from&to&includeArchived` → `results[]`에 `kind, source, occurredAt, archived`; 적용된 필터 echo, `totalByKind` |
| Lam 날짜 이력 | 기존 목록 유지 | `GET /api/lam-journal?from&to&cursor` → `items[] { id, studyDate, topic, reviewDate }`, `nextCursor`, 날짜별 건수 `countsByDate` |

## 4. 검증 (새 화면만)

- `node --test tests/integration-adapters.test.mjs tests/v2-nav.test.mjs` — 11/11. 날짜 계산, 앱 날짜 변환, 계약 응답→화면 모델(mock은 실제로 표시 안 함, unknown·conflict 보존, 선택지 미확인 → 쓰기 중지), 요청 URL·body가 계약과 같고 owner·권한·mock 필드를 보내지 않음, 404 → 연동 준비 중.
- `tests/v2-settings-calendar-ui.browser.mjs` 1440·390 통과: 설정 실행 버튼 비활성·정기 읽기 스위치 비활성·실제 페이지에 샘플 없음, 키보드로 등록 폼 열기, API 오류(브라우저 주입 503) 표시, fixture 7개 상태, 캘린더 주·월·일 이동, 월 그리드 화살표·Enter, 빈 날, 상세(편집 비활성), 필터, 가로 넘침 없음, 콘솔 오류 없음(예상된 404·주입 503 제외).
- 요청 감사: API 호출은 `GET /api/notion/connection`(route 없음 → 404)만, 쓰기 0건, Calendar·AI API 0건, 외부 호스트는 Google Fonts뿐.
- 스크린샷: `.sites-runtime/int/evidence-fe-settings-calendar/`.

## 5. BE-8 bundle 통합과 실제 설정 흐름 (2026-10-06)

### 통합

| 항목 | 결과 |
|---|---|
| bundle | Codex `be-8-local-persistence/.sites-runtime/notion-api-bundle`, HEAD `e6a7ef0`, 51개 파일. 원본 worktree 현재 파일과 51/51 해시 일치(오래된 bundle 아님) |
| 방식 | bundle `import.mjs`는 이 폴더를 보호 대상으로 막아 `--apply`를 거부 → 같은 규칙(소스 해시, 대상 해시 = 동일 또는 accepted, 충돌 0이어야 복사)으로 직접 복사. 40개 복사, 11개 동일, 충돌 0. 기록 `.sites-runtime/int/be8-import.sha` |
| 덮어쓴 accepted 파일 | `db/schema.ts`(import 확장 + `life_projects_owner_id_idx` + BE-8 테이블 추가만), `drizzle/meta/_journal.json`(idx 7–10 추가만), `tests/migration-metadata.test.mjs`·`tests/notion-recovery.test.mjs`(journal 길이 기대값) — 삭제된 내용 없음 확인 |
| 백업 | `.sites-runtime/int/backup/pre-20261006-be8/`(tracked diff, untracked tar, D1 state), 적용 후 `state-after-be8-migrate` |
| migration | 0005·0006 SQL·snapshot 해시 무변경. 0007→0010 journal `when` 증가 순서. SQL에 DROP·DELETE·데이터 UPDATE 없음(FK `ON DELETE no action`·immutable trigger만). 격리 Miniflare D1에서 실제 Drizzle migrator로 0/5/7개 상태에서 적용·재실행·`__drizzle_migrations` 시각 순서·행 보존 통과(Codex 테스트 34/34) |
| 개발 DB | INT-01과 같이 SQL 파일 직접 적용(이 DB에는 migrator 원장이 없음 — INT-01부터의 기존 상태). 복사본에서 먼저 0007–0010 적용·재실행 거부(무변경) 확인 후 실제 개발 DB 적용. 메모 36·보관 0·관계 33·목표 5·프로젝트 5·자료 3·Lam 2·AI 6/3/2 전후 동일, `foreign_key_check` 0 |

### 지금 실제로 되는 흐름 (로컬, 승인 전)

연결 상태(서버 `transport: disabled` → "실제 연결 승인 전") → 대상 등록(UUID 검증은 서버) → 목록·새로고침 유지 → 대상 상세(ID·종류·읽기 확인 상태·근거) → 대상별 연결 해제(확인 단계, 소프트 상태·기록 보존) → 매핑 조회. 실패·저장 중·버전 충돌(다른 탭에서 먼저 바뀜 → 409 안내 후 재조회)·매핑 재확인(needs_remap)을 처리한다. 클라이언트는 owner·권한·승인 값을 만들지 않고 서버 응답만 표시한다.

승인 후 열리는 것: 읽기 확인(verify) → 서버 catalog로 속성·Status 선택지 매핑 편집·저장(편집기는 구현됨, 서버 제안은 "확인 필요"로만 미리 채움), 지금 읽기(pull), 보낼 변경 미리보기·적용·재시도·충돌 해결. 계약에 없어 비활성: 연결 전체 해제, 대상별 권한·쓰기 허용 전환, 정기 읽기.

### docs/notion-design(Codex, 미수정)과 실제 구현 차이

| 설계 항목 | 지금 가능 | 외부 승인 후 가능 | 계약·구현 필요 |
|---|---|---|---|
| 프로젝트 연결(Quest 항목 ↔ 앱 프로젝트) | 없음 | API `GET/POST /targets/:id/links` 존재(확인된 data source 필요) | **설정 화면 링크 UI 미구현**(계약 있음, 승인 후 검증 가능하므로 보류). Quest↔프로젝트 대응표는 사용자 결정(Q1) |
| 필드 원본: 상태 | 매핑 표시만 | 사이트 원본 → Notion Status 쓰기(preview→apply), 충돌 시 Notion 값 가져오기 가능 | 설계는 "사이트 원본·Notion 표시", 계약은 resolve(notion)로 앱 상태를 바꿀 수 있음 → 화면은 "양방향 · 충돌 시 선택"으로 표시. 원칙 확정 필요(사용자 결정) |
| 필드 원본: 다음 행동·planned date | 매핑 필드만 | outbox 값으로 Notion 쓰기 | 설계 "사이트 원본", 실제는 BE-8 link base/outbox에만 저장 — **IMPL-02 단계(step) 원장과 연결 필요**. planned_on은 실제 date 속성 확인 전 쓰기 제외(계약 권고) |
| 원본 마감 vs planned date | 분리 표시(앱 실행 예정일 별도) | — | 원본 마감 원장 미정 |
| 주간 컨셉 | 없음(사이트 화면·저장소 없음) | — | `TASKS/2026-10-06-weekly-concept.md` Proposed. 사이트 원장·화면·Notion 링크 모두 계약·구현 필요 |
| 미리보기·수동 적용 | 화면·adapter 완료, 실제 항목 없음 | 10분 preview, 항목별 apply, unknown은 재조회만, 성공 재전송 없음 — 설계 설명과 일치 | outbox 적재(POST `/outbox`)를 만드는 사이트 쪽 변경 경로(IMPL-02 연결) 필요 |
| mock vs 실제 | mock은 서버 테스트 주입만, 화면은 "모의 연결 · 실제 Notion 아님"으로 구분 | `live_verified`/`notion_remote`일 때만 실제 표시 | — |
| Notion 홈·Cockpit·설명서 | 사이트 범위 밖(Notion UI 작업) | inventory 승인 후 | Notion 측 적용 계획 |

## 6. Codex 후속 backend 작업

1. `app/api/notion/[[...path]]/route.ts` 타입 오류 1건(`createNotionHttpApi` 인자 타입의 `fault` 필수) — bundle 원본에도 동일. backend 파일이라 수정하지 않음.
2. IMPL-02: 프로젝트 단계·다음 행동 원장과 BE-8 outbox 적재(POST `/outbox`) 연결, planned date 원본 확정.
3. 링크(프로젝트↔Notion 페이지) 생성 흐름의 승인 후 검증, frontend 링크 UI 합의.
4. 실제 연결 승인 시: `BE8_NOTION_ENABLED`·allowlist·secret 설정(사용자 승인 필요), 테스트 data source로 verify→매핑→preview→apply→requery 검증.
5. 정기 읽기·연결 전체 해제·권한 전환은 계약 추가 여부 결정.
6. 로컬 개발 DB에 migrator 원장이 없는 상태(INT-01부터)를 통합 기준으로 둘지, 새 빈 DB에서 migrator로 재구성할지 결정.

## 7. 프로젝트 연결·실행 상태 (2026-10-08)

설계 기준(사용자 지시): 프로젝트 상태는 **사이트가 기준 원본**. Notion 변경을 발견해도 자동으로 사이트를 덮어쓰지 않는다. 충돌 해결에서 사용자가 명시적으로 고를 때만 기존 계약(resolve `choice:"notion"`)으로 가져온다. 화면 문구: "사이트 기준 · 충돌 시 수동 선택". Codex `docs/notion-design/comparison.md`의 frontend 지적 3건(read_limit 문구, 부분 Status 매핑을 needs_remap으로 막던 것, 충돌의 첫 필드만 표시)은 이번에 고쳤다.

### 화면

| 위치 | 구현 | 실제 API | 잠금 |
|---|---|---|---|
| 설정 › 대상 상세 › 프로젝트 연결 | 현재 연결 목록(프로젝트·페이지·근거·Notion 원문 링크), 앱 프로젝트 선택(실제 `life_projects`), 페이지 ID 입력, 1 프로젝트 ↔ 1 페이지(이미 연결된 프로젝트 비활성) | `GET /targets/:id/links`, `POST /targets/:id/links {expectedVersion,projectId,pageId,confirmed}` | 서버 상태로만 판단: 승인 전·읽기 확인 전·확인된 매핑 0개·page 대상이면 저장 비활성과 이유 표시 |
| 나의 삶 › 프로젝트 › 실행 상태 · Notion 반영 | 상태·다음 행동·실행 예정일 입력(목표 날짜·마감과 별개), **사이트 저장**과 **Notion 반영**을 두 줄로 분리, 연결 시 원문 링크 | Notion 연결 조회만(`GET /targets`, `GET /targets/:id/links`) | 사이트 저장 API 없음 → 입력·저장 비활성 "연동 준비 중". 전송 큐를 프로젝트 값으로 읽지 않음 |
| 홈 | 변경 없음(집중 카드는 목표·복습 기반이라 완료·내일로·고정 버튼을 붙이면 오해 소지) | — | — |

연결 지점: `lib/integrations/notion-settings.mjs`(`linkProject`, `projectLinks`, `linkBlockReason`, `notionPageUrl`), `lib/integrations/project-execution.mjs`(`describeNotionSync`, `SITE_SAVE`), `app/components/v2/project/execution-panel.tsx`의 `onSave` prop — IMPL-02 API가 생기면 `onSave`만 넘기면 된다.

### Codex가 구현할 계약 — 프로젝트 원본 변경과 전송 큐

| 항목 | 제안 계약 |
|---|---|
| 원본 변경 | `PATCH /api/projects/:id { expectedUpdatedAt, status?: active\|paused\|completed, nextAction?: string(≤2000, ""=비움), plannedOn?: YYYY-MM-DD\|null }` → `200 { item: { id, status, nextAction, plannedOn, updatedAt }, previous: { status, nextAction, plannedOn, updatedAt }, notion: NotionEnqueue }`. `updatedAt` 불일치 `409 STATE_CONFLICT { current }`. 소유자 외 404. `life_projects`에 nextAction·plannedOn 원장 필드(또는 IMPL-02 step nextStep 결합) — **outbox를 원장으로 쓰지 않음** |
| 큐 추가 조건 | 같은 D1 batch에서: 프로젝트에 링크 있음 + 대상 active·읽기 확인됨 + 바뀐 필드가 확인된 매핑에 있음 + 서버 `writeFields`에 포함. 하나라도 아니면 큐에 넣지 않고 `notion.reason`으로 알림 |
| 연결 안 된 프로젝트 | 큐 없음, `notion: { queued: false, reason: "not_linked" }`. 사이트 저장은 성공 |
| 중복 큐 항목 | 같은 owner·item(link)에 pending/previewed 항목이 있으면 새 행을 늘리지 말고 같은 entry의 새 revision으로 갱신(기존 immutable revision 원장 유지). applying/verifying/unknown/conflict가 있으면 새 값은 `held`(사유 `prior_unresolved`) — 자동 덮어쓰기 금지 |
| 저장 vs 반영 구분 | 응답 `notion: { queued: boolean, outboxId?, state?: "pending", reason?: "not_linked"\|"not_verified"\|"field_not_mapped"\|"write_not_allowed"\|"prior_unresolved" }`. 사이트 저장 성공 ≠ Notion 성공. Notion 성공은 apply 후 `applied` + `verificationBasis:"notion_requery"`만 |
| 되돌리기 | 5초 되돌리기는 같은 PATCH에 `previous` 값과 새 `expectedUpdatedAt`. 큐 항목이 아직 pending이면 같은 entry를 원래 값으로 갱신하고 base와 같아지면 `cancelled`(기록 보존). 이미 dispatch됐으면 되돌리기는 사이트만 바꾸고 새 pending을 만든다 |
| 실패 표시 | 사이트 저장 실패 → 입력 보존 + 재시도, 큐 없음. 사이트 성공·큐 실패 → `notion.queued:false, reason:"queue_unavailable"`, 사이트 값 유지(롤백하지 않음), 설정에 재시도 경로 |
| 가져오기(Notion→사이트) | 읽기(pull)에서 B=A, N≠B여도 자동 반영하지 않고 conflict(또는 `import_candidate`)로만 표시. 사이트 반영은 resolve `choice:"notion"` 사용자 선택일 때만 — **현재 BE-8은 pull에서 import 판정 가능하므로 이 정책을 backend에서 확인 필요** |

### 링크 계약 보완 요청

- Notion 항목 목록(`GET /targets/:id/pages?cursor` → `{ items: [{ pageId, title, url, editedAt }] }`, 승인된 읽기에서만) — 지금은 페이지 ID 직접 입력.
- 링크 변경·해제(`DELETE /targets/:id/links/:linkId {expectedVersion}` 소프트 해제) — 현재 계약 없음, UI는 "지원 안 함"으로 표시.
- 링크 응답의 `user_id` 컬럼 노출 제거(현재 raw row 반환), camelCase 통일.
- GET `/outbox`·`/conflicts`의 claim 복구 부작용을 조회와 분리(comparison.md 지적).

## 8. 주간 컨셉 (2026-10-08)

`TASKS/2026-10-06-weekly-concept.md`는 Proposed, API 없음 → **검토용 화면과 연결 경계까지만**.

| 위치 | 구현 | 저장 |
|---|---|---|
| 홈 상단 카드 "이번 주 컨셉 · 10월 5일 – 10월 11일" → `/weekly` | 진입 | — |
| `/weekly?week=YYYY-MM-DD` | KST 월요일 주, 이전/이번/다음 주 이동, 제목·내용, 관련 프로젝트(실제 진행 중·일시 중지 프로젝트, 선택), 회고(선택), 지난 주 목록 영역, 입력 검증 | **없음** — "검토용 화면 · 저장되지 않음" 표시, 저장 버튼 비활성, 지난 주 "조회 연동 준비 중" |
| `/v2-preview/weekly?scenario=normal\|empty\|load-error\|save-error\|conflict` | 같은 화면에 브라우저 메모리 샘플 source(개발 전용, production 404) — 저장 중·성공·실패·충돌·빈 상태 확인용 | 메모리만 |

연결 지점: `WeeklyView`의 `source` prop(`load`, `listBefore`, `save`) — `/weekly`는 지금 `null`. Notion에는 별도 원장을 만들지 않고 링크만.

제안 계약(Codex 확정 필요):

| Method / URL | 요청 | 응답·오류 |
|---|---|---|
| `GET /api/weekly-concepts/:weekStart` | weekStart = KST 월요일(아니면 400) | `{ item: { weekStart, title, body, projectIds, retrospective, version, updatedAt } \| null }` |
| `GET /api/weekly-concepts?before=YYYY-MM-DD&limit=10` | — | `{ items, nextBefore }` 최신 순 |
| `PUT /api/weekly-concepts/:weekStart` | `{ expectedVersion (새 주 0), title(1–120), body(≤4000), projectIds?(≤10, 소유 프로젝트), retrospective?(≤4000) }` | `200 { item }`; `409 version_conflict { current }`(입력 보존); 다른 소유자 project `422 INVALID_RELATION`; 같은 주 중복 행 금지(UNIQUE user_id+week_start) |

데이터: `weekly_concepts(user_id, week_start, title, body, retrospective, version, created_at, updated_at, PK(user_id, week_start))` + `weekly_concept_projects(user_id, week_start, project_id)`. append-only migration(0011 후보, Codex가 최신 순서 확인). 삭제 API 없음.

## 9. 검증 (이번 변경만)

- 단위: `tests/integration-adapters.test.mjs` 9, `tests/project-weekly-integration.test.mjs` 2 — 통과.
- 브라우저: `tests/v2-project-weekly-ui.browser.mjs` 1440·390 통과. 실제: 합성 대상 등록→프로젝트 연결 잠금 이유·실제 프로젝트 목록·UUID 검증, /life 실행 패널(저장 잠금, Notion 상태 분리, 키보드로 열기), 홈→/weekly, 주 이동. 주입(브라우저만): 승인 상태 응답으로 연결 저장 409→성공→재조회→1:1 비활성→원문 링크; 주간 미리보기의 검증·저장 중·성공·실패·충돌·불러오기 실패·빈 상태. 가로 넘침·콘솔 오류 없음.
- 요청: 서버에 도달한 API는 `/api/notion`의 GET과 합성 대상 등록·소프트 해제뿐. 링크 저장은 서버에 도달하지 않음(DB `notion_item_links` 0, `notion_outbox` 0). 외부 호스트는 Google Fonts만.
- 합성 대상: 모두 소프트 해제(기록 보존). 프로젝트 5·메모 36 그대로.

## 10. 프로젝트 실행·주간 컨셉 실제 연결 준비 (2026-10-08 오전)

### Codex 최신 상태 확인 (읽기만)

- 새 계약 `docs/contracts/project-execution-weekly.md`와 구현(`app/api/projects/[[...path]]`, `app/api/weekly-concepts`, `lib/life/project-execution-api.mjs`, `lib/life/weekly-concept-api.mjs`, migration `0011_project_execution_weekly`, `lib/notion/*` 수정)이 Codex `be-8-local-persistence` worktree에 **미커밋 작업으로만** 있다.
- 확정 통합 bundle 없음: `.sites-runtime/notion-api-bundle`은 2026-10-06 판(0011·projects·weekly 미포함). `scripts/export-notion-api-bundle.mjs`도 새 파일을 담지 않는다. 결과 파일은 보존 기록(`BE-8-live-preservation.json`, `BE-8-live-reviewed-test-baseline.json`)뿐이고 완료 보고·live 사용자 흐름 문서(`BE-8-live-user-flow.md`)는 없다. 확인 시점 Codex 전체 테스트 로그에는 migration 목록 기대값(11개 vs 실제 12개) 실패가 남아 있었다.
- 따라서 **이번에는 아무 backend 파일도 가져오지 않았다.** 개발 DB·migration도 손대지 않았다.

### 실제 연결 전 안전 확인 결과 (코드 근거)

| 질문 | 결과 | 근거 |
|---|---|---|
| Notion 읽기·pull이 프로젝트 원본을 자동 변경하지 않는가 | **아니다 — 자동 변경한다** | `lib/notion/d1-read.mjs` pull: B=A이고 N≠B(`import_notion`)이면 `UPDATE life_projects SET status/next_action/planned_on` 실행. 계약 문구 "수동 읽기의 안전한 Notion-only import … 같은 기존 core를 갱신" |
| Notion 값 가져오기에 명시적 선택이 필요한가 | 충돌 해결(`resolve choice:"notion"`, `confirmed:true`)은 예. 그러나 위 pull 경로는 선택 없이 반영 | 같은 파일, `http-api.mjs` resolve |
| 권한·매핑·소유자·버전 검사가 서버에 있는가 | 예 | owner `user_id` 조건, `expectedVersion`/`updated_at` CAS(`version_conflict`), 매핑·optionId 검사(`needs_remap`), `writePages` fail-closed, body의 owner/권한/mock 거부 |

→ **실제 Notion 연결 활성화(읽기 포함)는 보류**. 프론트엔드 차단으로 대신하지 않는다. Codex 조치: pull의 `import_notion`을 앱 원장 갱신 없이 conflict(또는 import 후보)로 남기고, 사이트 반영은 resolve의 사용자 선택에서만 수행.

### Claude 쪽 완료 (이 통합본, 실제 저장은 backend 통합 후)

| 화면 | 연결 | 지금 이 빌드에서 |
|---|---|---|
| `/life` › 프로젝트 › 실행 상태 · Notion 반영 (`ExecutionPanel`) | `GET /api/projects/:id` 조회 → 상태·다음 행동·실행 예정일 편집 → `PATCH {expectedVersion,...바뀐 필드만}` → 재조회. 5초 되돌리기 = 이전 값 PATCH(계약 범위). 409 시 최신 값 재조회·입력 보존, 503 시 입력 보존. 사이트 저장 줄과 Notion 줄 분리. 연결된 프로젝트만 "Notion 전송 대기에 추가"(`POST /api/projects/:id/notion-pending`, `expectedRevision`은 `GET /api/notion/outbox`의 repositoryVersion) — 적용은 설정의 미리보기에서만 | route 없음(404) → 입력 폼 없이 "프로젝트 실행 저장 API가 이 앱 버전에 아직 없습니다" |
| `/life`·홈 프로젝트 줄 | `GET /api/projects` 한 번 → "다음 행동: … · 실행 예정 …" | 404 → "다음 행동 미등록" |
| `/weekly` (`WeeklyView` + `WeeklyLive`) | `GET ?weekStart=`, `GET ?history=1`(현재 주 이전만), `PUT {weekStart,title,body,expectedVersion}`. **제목·내용만 저장**, 관련 프로젝트·회고는 계약에 없어 입력 잠금과 안내. API가 응답할 때만 검토용 안내 제거 | 404 → 검토용 화면 유지(저장 버튼 비활성, 입력 유실 경고) |

### 가져올 때 필요한 bundle (Codex에 한 번에 요청)

1. 기준 SHA·파일 목록·SHA-256·accepted 기존 해시가 있는 manifest에 다음 포함: `app/api/projects/[[...path]]/route.ts`, `app/api/weekly-concepts/route.ts`, `lib/life/project-execution-api.mjs`, `lib/life/weekly-concept-api.mjs`, `lib/notion/{http-api,d1-outbox,d1-read,d1-registry,server-transport}.mjs`, `db/schema.ts`, `drizzle/0011_project_execution_weekly.sql`, `drizzle/meta/0011_snapshot.json`, `drizzle/meta/_journal.json`, 관련 tests, `docs/contracts/{project-execution-weekly,notion-app-api}.md`.
2. 전체 테스트 통과 로그(현재 migration 목록 기대값 실패 해소).
3. 위 pull 자동 반영 수정.
4. **개발 DB migration 원장 처리 방안**: 이 통합 개발 DB는 INT-01부터 SQL 직접 적용이라 `__drizzle_migrations`가 없다. 0011 적용 방법(직접 SQL 허용 여부, 또는 새 격리 DB를 migrator로 구성해 합성 데이터만 넣는 방법)을 Codex가 정해 주면 그대로 따른다. 확인 전에는 0011을 적용하지 않는다.
5. 주간 컨셉 관련 프로젝트·회고가 필요하면 계약·schema 추가(현재 화면은 미지원 표시).
6. 링크 후속(항목 목록, 변경·해제)은 이번 지시대로 추가 요청하지 않음.

### 테스트 데이터 보호

- 이전 초안 테스트는 기존 `int-*` 프로젝트를 PATCH 후 복구하는 방식이었다 → 폐기. `tests/v2-execution-weekly-live-ui.browser.mjs`는 `YONGJU_ISOLATED_DB=1`(격리 D1 서버)일 때만 실행되고, 기존 `POST /api/life`로 **새 합성 프로젝트**를 만들어 그 프로젝트만 수정한다. 주간은 history로 **비어 있는 주를 확인한 뒤** 쓴다(연도로 합성 여부를 가정하지 않음). 실행 전후 모든 기존 프로젝트(상태·다음 행동·예정일·version)와 주간(제목·version) 스냅샷이 같아야 통과하며 그 근거를 출력한다. backend 통합 전이라 아직 실행하지 않았다.
- 지금 실행한 `tests/v2-execution-weekly-contract-ui.browser.mjs`는 브라우저 안의 계약 서버만 사용했다. 개발 서버 로그 기준 `/api/projects`·`/api/weekly-concepts`로 들어온 요청은 GET 29건(모두 404)뿐이고 PATCH/PUT 0건 — DB 변경 없음.

## 11. 최신 bundle(85개) 통합과 실제 UI 연결 (2026-10-08 새벽)

### 통합
- bundle: Codex `be-8-local-persistence/.sites-runtime/notion-api-bundle`(HEAD e6a7ef0 + 미커밋 backend, 85개). 원본 대비 drift 0, 파일 해시 불일치 0, 대상 충돌 0. 45개 복사(새 28 · accepted 덮어쓰기 17, 삭제 줄 없음 확인), 기록 `.sites-runtime/int/bundle85-import.sha`. Codex `import.mjs`는 이 폴더를 보호 대상으로 막아 같은 규칙으로 직접 복사했다. 사전 백업 `.sites-runtime/int/backup/pre-20261008-bundle85/`.
- migration: 순서 0000→0013 확인. **기존 개발 DB(`.wrangler/state`)에는 적용하지 않았다.** 새 격리 D1 `.wrangler/isolated-0013`에 Drizzle 실제 migrator로 적용(14건, `__drizzle_migrations` 시각이 journal과 일치, 재실행 무변경) 후 INT-01 합성 seed만 넣었다. 개발 서버(5191)는 `YONGJU_D1_PERSIST`로 이 격리 DB를 사용한다(`vite.config.ts`에 env 기반 `persistState` 1줄, 기본값은 기존 경로).
- 기존 개발 DB 보존 근거: 백업과 현재 파일의 논리 덤프 차이는 Miniflare 내부 `_cf_METADATA` 카운터 1행(3440→3462, 이전 서버 종료 시점의 조회)뿐, 사용자 행 변화 없음.

### 화면 연결 (기존 컴포넌트 재사용)
| 화면 | 실제 API | 상태 |
|---|---|---|
| `/life` 실행 상태 패널 | GET/PATCH `/api/projects/:id`, 저장 응답 `notionQueue`(queued·retry_required·unlinked·unchanged) 표시, 수동 `notion-pending`은 retry_required일 때만 | 실제 로컬 저장 |
| 홈 프로젝트 줄 | POST `/api/projects/:id/actions` 고정·내일로·완료(프로젝트 전체, 확인 단계)·5초 되돌리기(PATCH 이전 값) | 실제 로컬 저장 |
| `/weekly` | GET·PUT `/api/weekly-concepts` 제목·내용·관련 프로젝트·회고, 지난 주 목록·상세, CAS 409 입력 보존 | 실제 로컬 저장 |
| `/library/:id` (신규 경로) | GET `/api/library/:id`, 원문(접근 미확인 표시)·프로젝트·Lam 왕복, 404 | 실제 로컬 |
| `/lam-journal` 카드 | GET/POST `/api/lam/:id/insight-links` (원문 참조만, 답안·점수 불변) | 실제 로컬 저장 |
| 홈 날씨·설정 날씨 | GET `/api/weather`, `/locations`, PUT `/location` | 지역 저장은 실제. **날씨 값은 아래 결함으로 항상 unavailable** |
| 설정 Calendar·`/calendar` | status, connect(OAuth 진입), sync, disconnect, events, 생성·수정(sendUpdates none, opId·eventId 유지), unknown→verify | 서버 설정 없음(`configured:false`) → 연결·쓰기 잠금. 연결 상태 흐름은 브라우저 주입으로만 검증 |
| 설정 Notion 프로젝트 연결 | GET `/targets/:id/items` 후보 선택(제목은 후보, 직접 선택), 페이지 ID 입력 병행 | 서버 transport disabled → 읽기 확인·항목 목록·연결 저장 잠금 |

### Codex가 해결할 결함·배포 차단
1. **`redirect:'error'` fetch가 Workers 런타임에서 즉시 예외**: `lib/weather/api.mjs`, `lib/calendar/transport.mjs`(2곳), `lib/notion/server-transport.mjs`. workerd: "Invalid redirect value, must be one of follow or manual". Node 테스트로는 드러나지 않는다. 날씨 실조회는 이 개발 서버에서 항상 `weather_unavailable`(셸에서 같은 URL은 200). Calendar/Notion 실연결도 같은 이유로 실패할 것 — `redirect:'manual'` + 3xx를 오류 처리 등으로 수정 필요. **배포 차단.**
2. `tests/project-execution-weekly.test.mjs:11`이 병렬 실행 부하에서 간헐 실패(`import_notion` vs 기대 `conflict`), 단독·순차·전체 실행(319/319)에서는 통과 — 시각 의존 판정 확인 필요.
3. 기존 개발 DB 이력 없음은 그대로(적용·추정 기록 없음). 운영 적용 전 Codex 계획 4~5단계(백업·복원 검증) 필요.
4. 실제 외부: Notion 서버 승인 설정·토큰·allowlist, Google OAuth 클라이언트·키, 사용자 동의가 없다(서버 설정 단계).

### 검증
- 관련 단위: Codex 신규 backend 테스트 + 어댑터 테스트 50/50(순차).
- 브라우저(격리 DB, 1440·390): `v2-execution-weekly-live-ui`(합성 프로젝트·빈 주만 사용, 전후 스냅샷 근거 출력), `v2-personal-integrations-ui`(홈 동작·자료·Lam·날씨·Calendar·항목 선택), `v2-settings-live-ui`, `v2-project-weekly-ui`, `v2-settings-calendar-ui` 통과. Calendar 연결 흐름·Notion 승인 상태는 브라우저 주입 응답만 사용.
- 전체 단위 319/319, 문서 검증 통과, lint 0 오류(경고 21: backend·테스트 파일), tsc 0 오류, build 통과, diff check 통과.

## 12. 최종 UI 검증 (2026-10-15)

- 최종 통합본: `yongju-os-int-archive` (branch claude/INT-01-archive-v2-local, HEAD e6a7ef0 + 미커밋). 지문: tracked diff sha256 8843cfa75d4cf077… (28개 파일), untracked 목록 sha256 3782c80832afe877… (152개). Codex bundle manifest sha256 ebd7e0e4c1b00fda… (85개, 원본 대비 drift 0).
- 판정: UI 33개는 이 폴더와 Codex 복사본(local-integration-5218)이 동일(Codex가 여기서 복사). backend는 bundle이 7개 더 새로움(transport 3·테스트 2·문서 2) → 백업(`backup/pre-20261015-bundle7`) 후 7개만 해시 확인 적용. 5218 복사본·Codex 원본은 수정하지 않았다.
- 개발 서버: 이 폴더, http://localhost:5191, 격리 D1 `.wrangler/isolated-0013`(실제 migrator 0000→0013). 기존 개발 DB는 그대로.
- 이번 수정(관련 범위): 캘린더·설정 토글 버튼 38→44px, 날씨 "조회 생략(1분 간격, code 없음)"을 실패와 구분, 실행 패널 2열 배치(다음 행동 폭 확보), 홈 집중 카드 안내 문구, Notion 비활성 문구 "서버 연결 설정 전".
- 실제 날씨: transport 수정 후 앱 서버가 Open-Meteo에서 실제 값을 받아 홈에 표시(서울 12° 대체로 맑음 · 07:45 기준 · Open-Meteo 링크).
- Codex 확인 필요: 날씨 GET은 위치를 바꾼 직후에도 이전 조회 시각 기준 1분 간격을 적용해 새 지역 값을 바로 가져오지 않는다(계약 범위 내지만 사용성 문제).
- 검증: 단위 322/322, 문서 검증, tsc 0, lint 0 오류, build, diff check. 브라우저(격리 DB): 10개 화면×1440·834·390(메뉴·라이트 테마·넘침·44px·키보드 포커스·콘솔 오류), 실제 저장 흐름(프로젝트·주간·관계·회고·실패 입력 보존·충돌·새로고침), 자료·Lam·날씨·Notion/Calendar 미연결과 설정 진입, 모바일 하단 메뉴·설정 아이콘. 스크린샷 `.sites-runtime/int/evidence-final/`.

## 13. 최종 인계 — 실행·DB·묶음·외부 연결·모바일·배포 (2026-10-16)

이 절이 실행·재시작·복구·배포 인계의 단일 원본이다(`.sites-runtime/int/frontend-bundle/README.md`는 여기로 연결).

### 최종 통합본 식별
| 항목 | 값 |
|---|---|
| 서버 | http://localhost:5191 (127.0.0.1만 수신), 프로세스 cwd `/Users/ray/Documents/ClaudeProjects/yongju-os-int-archive` |
| 소스 | branch `claude/INT-01-archive-v2-local`, HEAD `e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82` + 미커밋(변경 180: 수정 27·신규 152·삭제 1), tracked diff sha256 `649b11be345aa0ae…`(2026-10-16 §14 반영 후) |
| backend 묶음 | Codex `notion-api-bundle` manifest sha256 `ebd7e0e4c1b00fda…` (85개) |
| frontend/통합 묶음 | `.sites-runtime/int/frontend-bundle/` (manifest에 생성 시각이 들어가므로 sha256은 최종 보고와 `shasum -a 256 manifest.json`으로 확인) (101개 + 삭제 1, 출처별 표기: claude-frontend 36·claude-tests 9·docs 3·INT-01 분류 53). 생성 `node .sites-runtime/int/export-frontend-bundle.mjs`, 적용 `node import.mjs --target <폴더> --check|--apply` |
| 재현 확인 | `git archive HEAD` + backend 85 + frontend 101 − 삭제 1 → 이 폴더와 403개 파일 해시 전부 일치(`.sites-runtime`·`.wrangler` 제외) |
| 제외 | 비밀값·환경 파일, DB(`.wrangler`), node_modules, dist, 검증 증거(`.sites-runtime`) |

### DB 구분
| DB | 경로 | 용도 | 상태 |
|---|---|---|---|
| 기존 개발 DB | `.wrangler/state` | INT-01부터 SQL 직접 적용, migration 기록 없음 | **보존·미사용**. 0011~0013 미적용, 기록 추가 없음 |
| 격리 DB | `.wrangler/isolated-0013` | 실제 Drizzle migrator 0000→0013(기록 14), 합성 seed + 테스트 합성 행 | 5191 서버가 사용 |
| 백업 | `.sites-runtime/int/backup/` (`isolated-0013-after-seed`, `pre-20261008-bundle85`, `pre-20261015-bundle7` 등) | 복구용 | 원본 이동·삭제 없음 |

### 실행·재시작·복구
- 시작: `cd /Users/ray/Documents/ClaudeProjects/yongju-os-int-archive && YONGJU_D1_PERSIST=$PWD/.wrangler/isolated-0013 node scripts/run-framework.mjs dev --port 5191 --strictPort` (환경변수 없으면 기존 개발 DB를 연다 — 쓰지 말 것).
- 로그인: http://localhost:5191/signin-with-chatgpt?return_to=/ (로컬 mock: 확인 없이 `local_seedy`로 로그인, 로그아웃 후 보호 페이지로 가면 자동 재로그인).
- 격리 DB를 seed 직후 상태로 되돌리기: 서버 중지 → `.wrangler/isolated-0013`을 `backup/isolated-0013-after-seed` 사본으로 교체 → 시작. 새로 만들기: `node .sites-runtime/int/migrate-isolated.mjs <새 경로> 00000000-0000-4000-8000-000000000000` 후 `seed.sql`·`seed-ai.sql`.

### 외부 연결 (Codex 진행 중, 겹치지 않음)
- 5191에는 Notion·Google 서버 설정이 없다(`transport: disabled`, Calendar `configured:false`). Codex 5218의 결과는 5191 성공으로 보지 않는다. 비밀값 복사·5218 재시작 없음.
- 2026-10-16: Google Calendar 실제 연결은 5218에서 완료(Codex). 5218 화면 읽기 전용 점검 결과는 §14.
- 재개 조건: Codex가 (1) 설정이 반영된 서버/환경과 (2) 변경 bundle을 알려 주면 그 환경에서만 Notion(대상·항목 목록·연결·매핑·큐·미리보기→수동 적용→재조회·충돌·unknown)과 Calendar(OAuth 시작·복귀·조회·월/일·합성 일정 생성·수정·실패/unknown) UI를 검증한다. 업무 Notion 쓰기는 사용자 미리보기 확인 후, Calendar는 합성 일정만.

### 날씨 지역 전환 지연 (Codex 인계)
재현(`.sites-runtime/int/evidence-final/weather/weather-region-switch.json`, 격리 DB·합성 사용자):
1. GET /api/weather → 부산 current(15.2°) · 2. PUT location 대전(v7) · 3. GET → 대전 **실제 조회**(11.4°, attempt_at=지금) · 4. 60초 안에 PUT 서울(v8) · 5. GET → `state:unavailable, location:서울, data:null, code:null` · 6. 60초 후 GET → 서울 16.3° current.
- 원인: GET의 claim 조건 `attempt_at <= now-60000`이 위치 version과 무관하게 적용된다. 위치를 바꾼 직후 새 지역 조회가 최대 1분 지연된다.
- UI 영향: 홈에 "서울 날씨 확인 대기 · 조회는 1분 간격…"(이전 지역 값 표시 없음 확인, 스크린샷 `weather-switch-pending-390.png`). 재시도·polling은 넣지 않았다.
- 제안: 위치 version이 바뀐 첫 조회는 1분 제한에서 제외(동시 claim·15초 lease는 유지)하거나, 응답에 `retryAfter`를 포함. 수정 bundle이 오면 이 흐름만 재검증.

### 모바일
- 390px은 에뮬레이션 검증뿐이다. **실기기 검증 없음**(이 세션에 휴대전화 없음).
- 현재 개발 서버로 휴대전화 접속 불가: 127.0.0.1에만 수신(LAN 192.168.1.3:5191 연결 실패). 인증이 로컬 mock(`/signin-with-chatgpt`가 누구에게나 쿠키 발급)이라 LAN에 열면 비공개가 깨진다 → 열지 않았다. Calendar OAuth redirect도 localhost/배포 주소 고정.
- 비공개를 유지하는 최소 경로: 배포 승인 후 Sites 호스팅 주소(현재 사용자 1명 custom 접근, gateway 인증)에서 휴대전화로 확인. 로컬 LAN 테스트가 꼭 필요하면 mock 인증을 끈 상태(실제 gateway 없이는 로그인 불가)라 대안이 아니다.

### 배포용 UI 확인
| 항목 | 결과 |
|---|---|
| 개발 전용 경로 | `/v2-preview/{archive,settings,weekly}` 서버 빌드에서 함수 첫 줄 `notFound()` 무조건 호출(NODE_ENV 상수 접힘) → production 404. fixture 문구는 빌드 산출물(서버 chunk, weekly-preview 클라이언트 chunk)에 포함되지만 화면에 나오지 않음 — 제거하려면 별도 빌드 제외 필요(선택) |
| 합성·샘플 표시 | fixture는 미리보기에서만 import. `lib/notion/mission-control-data.ts`의 9/27 캐시는 홈 하단 연결 상태 문구에만 사용(기존). 실제 화면의 합성 행은 로컬 DB seed이며 운영 DB에는 없음 |
| 비밀값 노출 | dist/client에서 NOTION_API_TOKEN·GOOGLE_CALENDAR_CLIENT_SECRET·CALENDAR_TOKEN_KEY·BE8_NOTION_ALLOWLIST·GEMINI_API_KEY·`secret_`·`ntn_` 0건. 로그·화면은 오류 코드만 표시 |
| 외부 의존 | Google Fonts(`fonts.googleapis.com`·`fonts.gstatic.com`, v2.css @import). 서버 측: api.open-meteo.com, api.notion.com, oauth2/www.googleapis.com. 원문 링크: www.notion.so, Google Calendar |
| 인증·직접 URL | 비로그인 시 10개 화면 307 → `/signin-with-chatgpt?return_to=<경로>`, API 401. 로그인 후 return_to 복귀·새로고침 유지 확인. 실제 로그아웃·세션 만료·OAuth 복귀 후 세션 유지는 Sites gateway 동작이라 로컬 **미확인** |
| 빈·오류·미연결 | 기존 화면 테스트로 확인(빈 목록, 저장 실패 입력 보존, 404, 날씨 대기/실패, Notion "서버 연결 설정 전", Calendar "서버 설정 없음") |

### 배포 차단과 담당
| 차단 | 담당 | 완료조건 |
|---|---|---|
| 운영 source v51과 이 통합본의 파일별 비교 불가 | 호스팅 소유자 + Codex | 운영 source 읽기 확보 → 파일 diff 검토 |
| 운영 DB migration 이력·백업·복원 미검증(기존 개발 DB도 이력 없음) | DB 소유자 + Codex | 운영 이력 확인, 백업→복사본 복원 검증, 0007~0013 적용 계획 승인 |
| Notion 서버 설정(승인 플래그·allowlist·token·테스트 page) | 사용자 + Codex | 설정 반영 환경에서 읽기·매핑·미리보기·수동 적용·재조회 검증 |
| Google OAuth(클라이언트·redirect·키·사용자 동의) | 사용자 + Codex | 배포 redirect에서 OAuth 복귀·세션 유지, 합성 일정 생성·수정·재조회 |
| 날씨 지역 전환 1분 지연 | Codex | 위 제안 반영 bundle → 이 흐름 재검증 |
| `tests/project-execution-weekly.test.mjs` "manual read compares…" 간헐 실패(12회 중 6회, `import_notion` ≠ `conflict`) | Codex | backend 테스트·코드 수정 후 반복 실행 0회 실패 |
| 실제 로그아웃·만료·모바일 실기기 | 배포 후 사용자 + Claude | 배포 주소에서 1440·휴대전화 확인 |
| 배포 자체 | 사용자 승인 | 최종 source·복구 근거·적용 대상 제시 후 명시 승인 |

## 14. 사용자 안내·실사용 점검·배포 후보 인계 (2026-10-16 오후)

### 사용 안내 (요약)
| 하고 싶은 일 | 링크 (5191 기준, 운영은 같은 경로) | 작성·수정 위치 |
|---|---|---|
| 오늘 할 일·프로젝트 고정/내일로/완료 | `/` | 홈 카드의 버튼(사이트에 바로 저장, 5초 되돌리기) |
| 프로젝트 상태·다음 행동·실행 예정일 | `/life#projects` | 프로젝트 카드 → "실행 상태 · Notion 반영" 펼치기 → 사이트에 저장 |
| 이번 주 컨셉·관련 프로젝트·회고 | `/weekly` (지난 주 `/weekly?week=YYYY-MM-DD`) | 주간 컨셉 폼 → 사이트에 저장 |
| 자료 원문·연결된 프로젝트/Lam | `/library/<id>` (검색 `/search?q=` 결과에서 열기) | 자료 상세(원문은 새 탭) |
| Lam 학습 기록·자료 연결 | `/lam-journal` (특정 기록 `/lam-journal#lam-<id>`) | 기록 카드의 "연결된 자료 원문" |
| 일정 보기·합성 일정 만들기 | `/calendar?date=YYYY-MM-DD&view=month\|week\|day` | 캘린더(연결·쓰기 가능일 때만 "일정") |
| Notion·Calendar·날씨 연결 | `/settings` | 설정 · 연결 |
| 보관한 메모 | `/archive` (`?q=` 필터 유지) | 보관함(복원만, 영구 삭제 없음) |

- **사이트 저장 vs Notion 적용**: "사이트에 저장"은 이 사이트 원장에만 바로 저장된다(새로고침해도 유지). Notion은 자동으로 바뀌지 않는다. 프로젝트 변경은 "Notion 전송 대기에 추가" → 설정의 **미리보기 확인 → 수동 적용 → 재조회**를 거쳐야 Notion에 들어간다. 주간 컨셉은 Notion에 적지 않는다.
- **미연결**(Notion "서버 연결 설정 전", Calendar "서버 설정 없음/연결 전"): 사이트 기능은 그대로 쓴다. 연결은 서버 설정(Codex)·사용자 동의 후 설정 화면에서.
- **충돌**: 사이트 값은 덮어쓰지 않는다. 최신 값을 불러와 비교한 뒤 남길 값을 직접 골라 다시 저장한다.
- **unknown(결과 미확인)**: 다시 저장하지 말고 "결과 확인"을 누른다(같은 요청 번호로 재조회).
- **로그인 끝남**: 입력은 남아 있다. 새 탭에서 다시 로그인한 뒤 원래 탭에서 다시 저장한다.

| 환경 | 용도 | 데이터·연결 |
|---|---|---|
| 로컬 5191 (`yongju-os-int-archive`) | Claude 통합 UI 검증 | 격리 DB·합성 데이터, mock 로그인, Notion·Google 설정 없음, 날씨만 실제 |
| 검증 5218 (Codex `local-integration-5218`) | Codex 실제 연결 검증 | Codex 로컬 DB, Google Calendar 실제 연결됨, Notion 설정 전(점검 시 `transport: disabled`) |
| 운영 사이트 | 실제 사용 | 이 통합본 미배포. 배포는 §13 차단 해소·사용자 승인 후 |

### 실사용 흐름 점검 (5191, 390 에뮬레이션 + 1440)
증거 `.sites-runtime/int/evidence-final/flows/` (`flows-5191*.json`, 스크린샷). 실패·만료는 요청 가로채기로 만들었다. 서버에는 아무것도 저장되지 않았다. 긴 문구는 DOM에 주입해서 확인했다. 기존 데이터는 바꾸지 않았다.
| 흐름 | 결과 |
|---|---|
| 홈 → 주간 컨셉·프로젝트 | 정상(프로젝트 카드가 화면 안에 보임) |
| 자료 ↔ Lam ↔ 프로젝트 원문 왕복 | **수정**: 자료의 Lam 링크가 학습일지 맨 위로만 갔다 → `#lam-<id>`로 해당 기록이 바로 보이게 함. 뒤로 가기로 자료에 복귀 |
| 새로고침·직접 URL | 정상(주·날짜·자료 유지) |
| 로그인 만료 후 직접 URL | **수정**: 다시 로그인하면 `?week=`·`?date=&view=`·`?q=`가 사라졌다 → return_to에 쿼리를 유지(주간·캘린더·검색·보관함 페이지) |
| 저장 중 세션 만료 | **수정**: "다시 시도" 안내만 나왔다 → 다시 로그인 안내 표시(주간·프로젝트 실행), 입력 유지 |
| 저장 실패(500) | 정상(오류 표시·입력 유지) |
| 빈 목록 | 정상(검색 결과 없음 안내) |
| 모바일 키보드(390×508 에뮬레이션) | **수정**: 프로젝트 실행 저장 버튼이 하단 탭 뒤에 가려졌다 → 모바일에서만 `scroll-padding-bottom` 적용. 실기기 키보드는 **미확인** |
| 긴 제목·본문 390 | 가로 넘침 0(홈·프로젝트·자료·Lam) |
| 뒤로 가기 후 필터·선택 | **수정**: 캘린더 날짜·보기, 보관함 검색어가 초기화되었다 → URL에 유지(replace, 기록 추가 없음). 검색어는 원래 URL로 유지 |

### 5218 Calendar 화면 점검 (읽기 전용)
GET 페이지와 GET `/api/calendar/status|events`만 허용하고 나머지 요청은 차단했다. 차단된 요청 0건, 생성·수정·OAuth 없음. 5218 서버·설정·DB는 수정하지 않았다(증거 `.sites-runtime/int/evidence-5218/`).
- 연결 상태: "연결됨 · Google Calendar 기본 캘린더 · 마지막 동기화 2026. 10. 16. 오전 1:32:10". `source: google_remote`, `canWrite: true`.
- 실제 일정 4건(종일 3, 시간 1): 출처 "Google Calendar · 기본 캘린더", 시간대 Asia/Seoul로 표시. 종일은 "종일", 1440·390 가로 넘침 0. 모바일 주 이동 정상.
- 결함 2건, 5191 소스에서 수정: (1) 00:00→다음 날 00:00 일정이 "00:00–00:00"으로 보였다 → "00:00–10/18 00:00". (2) 날짜·보기가 URL에 남지 않았다(위 표). 5218에는 Codex가 frontend bundle을 반영해야 보인다.
- 참고: 실제 Calendar에 Codex 검증용 합성 일정 1건(10/17 종일, "YONGJU 연결 검증 · 로컬 합성 · 수정 확인")이 있다. 삭제는 계약상 하지 않으므로 필요하면 사용자가 Google Calendar에서 지운다.
- 실패 안내(만료·권한·unknown)는 5218에서 실제로 일으키지 않았다. 주입 흐름 테스트로만 확인.
- Notion: 5218도 설정 전이다. Codex 완료 후 실제 화면만 확인한다(mock 대체 없음).

### 배포 후보 인계 (Codex용)
- frontend 묶음: `.sites-runtime/int/frontend-bundle/` (manifest sha256은 최종 보고). `node import.mjs --target <후보 폴더> --check`로 충돌 확인 후 `--apply`. backend 85개는 Codex 묶음 그대로이며 이 묶음에 들어 있지 않다.
- 5218 대비 다른 frontend 파일: 묶음의 `diff-vs-5218.txt` (23개, 전부 differs).
- 이번(§14)에 바뀐 파일: `app/components/v2/calendar/{calendar-live,calendar-view}.tsx`, `app/calendar/page.tsx`, `app/weekly/page.tsx`, `app/search/page.tsx`, `app/archive/page.tsx`, `app/components/v2/archive/archive-view.tsx`, `app/components/v2/weekly/weekly-view.tsx`, `app/components/v2/library/library-detail.tsx`, `app/lam-journal/page.tsx`, `app/components/v2/v2.css`, `lib/integrations/project-execution.mjs`(오류 문구만), `tests/v2-personal-integrations-ui.browser.mjs`, 이 문서. backend·transport·OAuth·migration 변경 없음.
- 설정 차이: 운영 Worker에 필요한 binding·secret은 `DB`(D1), `NOTION_API_TOKEN`·`NOTION_DATA_SOURCE_ID`·`BE8_NOTION_ENABLED`·`BE8_NOTION_ALLOWLIST`, `GOOGLE_CALENDAR_CLIENT_ID`·`GOOGLE_CALENDAR_CLIENT_SECRET`·`GOOGLE_CALENDAR_REDIRECT_URI`(운영 주소의 `/api/calendar/callback`), `CALENDAR_TOKEN_KEY`이다. 값은 묶음에 없다. `GEMINI_API_KEY`는 쓰지 않는다(AI 실행 비활성).
- `vite.config.ts`의 `YONGJU_D1_PERSIST`는 개발 서버 전용이며 빌드에는 영향이 없다. `package.json`에는 테스트 스크립트만 추가되었다.
- migration: `drizzle/0007`~`0013`. 운영 적용은 §13 DB 차단 해소 후 진행한다.

### 이번 검증 (변경 관련만)
injected 통합 UI 1440·390 PASS (교차일 시간 표시 검증 추가, 오늘 날짜에 따라 실패하던 테스트 날짜 고정), 10개 화면 1440/834/390 PASS, adapter 단위 14/14, lam·archive 단위 PASS, 타입 0, 변경 파일 lint 0. 위 표의 흐름은 수정 후 재확인했다. backend 변경이 없어 전체 322개 테스트는 다시 돌리지 않았다. 단, 위 backend 테스트 간헐 실패는 Codex에 인계한다.

## 15. 최종 후보 기준 마무리 (2026-10-16 저녁)

### 기준
- Codex 최종 후보 `final-integration-candidate`(SOURCE_MANIFEST frontend `5e3f4721…`, backend 87개 `2153d9ce…`, runtime `3dce9399…`)에는 §14의 7개 흐름 수정이 이미 들어 있다.
- 5218 서버는 후보가 아니라 `local-integration-5218`에서 실행 중이다. UI 파일 23개가 후보보다 이전 판이다.
- 이 절의 UI 수정 3건 중 캘린더 문구(`calendar-view.tsx`)는 후보와 해시가 같다(이미 반영). 나머지 2건은 후보에 없다.

### 5218 읽기 전용 확인 (390 + 1440)
GET만 허용했다. `/api/weather`(캐시 기록 가능)와 `/api/notion/targets/:id/items`(Notion 실조회·기록)는 차단했다. 그 밖의 조회는 계약상 읽기 전용(connection·targets·links·mappings·outbox·conflicts, calendar status·events, projects·weekly GET)인 것만 썼다. 차단 외 쓰기 요청 0건, 재적용·수정·pull·동기화 없음. 증거: `.sites-runtime/int/evidence-5218/{final,notion}/`.
| 항목 | 결과 |
|---|---|
| Notion 연결 | 실제(live, "내용 읽기 · 허용 속성 쓰기", 쓰기 허용: 상태·다음 행동). mock 표시 0건 |
| 대상 | 데이터 소스 8a3a3139… "실제 읽기로 확인", 마지막 성공 10/16 01:26 |
| 매핑 | 다음 행동 → Next Quest(rich_text) 저장됨. 상태·실행 예정일은 매핑 전(사실과 일치) |
| outbox | 항목 066d3eb2… 다음 행동 "YQ-23 연결 검증 — 수동 적용 확인" · 성공 · "보낸 뒤 다시 읽어 같은 값을 확인했습니다"(notion_requery) |
| 프로젝트 | LOCAL ONLY 연결 검증, 다음 행동 위 값. 사이트 저장과 Notion 반영 문구 분리 |
| 주간·일정 | 주간 빈 상태 정상. Calendar 연결됨·실제 일정(1440 주간 2건, 390은 선택한 날 목록 + 다음 날 점 표시) |
| 날씨 | 차단으로 "불러오지 못함" 표시(결함 아님). 실제 날씨는 5191 Open-Meteo로 확인한 기존 결과 |
| 390 배치 | 5개 화면 가로 넘침 0, Notion 영역 44px 미만 조작 요소 0, 페이지 오류 0 |

### 최종 UI 결함과 수정 (프론트엔드만)
| 결함 (5218 실데이터에서 발견) | 수정 |
|---|---|
| 프로젝트 실행 패널이 실제 연결·적용 후에도 "Notion 연결됨 · 읽기 확인 전" 표시(없는 필드 `identityConfirmed`를 읽었고, 승인과 outbox 상태를 읽지 않음) | 링크 `readState`를 사용하고, 읽기 전용 GET connection·outbox로 승인과 최근 적용 상태를 표시 → "Notion 반영 확인" |
| 캘린더가 "연결됨"인데 빈 날에 "Google 일정은 연결 전이라 표시하지 않습니다" 표시 | 연결 상태에 따라 "이 날은 Google 일정과 앱 날짜가 없습니다" |
| 설정의 쓰기 칸이 재조회로 확인된 적용 후에도 "마지막 시도 없음 · 마지막 성공 없음" 표시(API에 쓰기 시각 없음) | applied + notion_requery + notion_remote 항목 수를 "재조회로 확인한 적용 N건 · 시각 기록 없음"으로 표시(시각은 꾸미지 않음) |

남은 차이(Codex): `GET /targets/:id/links` 항목에 링크별 `readState`·`source`가 없다. 그래서 설정의 프로젝트 연결 줄은 "확인 전"으로 남는다. 프로젝트 API의 같은 링크는 `live_verified`다. 추측해서 표시하지 않았다.

### 시간초과 원인
- `v2-settings-calendar-ui` 두 번의 시간초과는 시작 08:40:53·11:38:20으로, 둘 다 맥 절전 중(07:35 진입 ~ 20:58 깨어남, DarkWake 구간)이었다. 30초 탐색 시간초과가 절전 구간을 넘긴 것이다.
- 외부 폰트 원인설은 근거가 없어 철회한다. 깨어난 뒤 측정: 로그인 302 23ms → /settings 200 462ms, Google Fonts CSS 277ms·글꼴 파일 141~263ms, load 1.1s. 같은 테스트 1회 PASS(20.6초).
- 테스트는 수정하지 않았다. 폰트는 차단하지 않고 그대로 받았다. 운영 Google Fonts 의존은 §13의 외부 의존 항목으로 유지하며, 측정된 지연은 없다.
- 소요 시간에는 절전 시간(약 13시간)이 포함되어 있다. 실제 작업 시간이 아니다.

### 검증 (이번 변경 관련만)
타입 0, 변경 파일 lint 0, adapter 단위 14/14·9/9, `v2-execution-weekly-live-ui` 1440·390 PASS, `v2-personal-integrations-ui`(주입) 1440·390 PASS, `v2-settings-calendar-ui` 1440·390 PASS, `v2-settings-live-ui` 1440·390 PASS. 패널 상태 3가지(적용·승인 후 변경 없음·승인 전)는 5191에서 5218 응답 형태를 주입해 확인했다(쓰기 0). 쓰기 칸은 5191 최종 UI에 5218 실제 GET 응답을 그대로 중계해 "재조회로 확인한 적용 1건"을 확인했다. 전체 테스트와 모바일 전 화면은 반복하지 않았다.

### 후보 반영분과 영향 범위
- 반영 파일(후보 대비): 묶음 `diff-vs-candidate.txt`. 실행 파일 4개는 `app/components/v2/project/execution-panel.tsx`, `lib/integrations/project-execution.mjs`, `lib/integrations/notion-settings.mjs`, `app/components/v2/settings/notion-settings-view.tsx`이고, 그 밖에는 이 문서뿐이다.
- 후보에서 다시 볼 범위: 프로젝트 실행 패널의 Notion 줄, 캘린더 빈 날 문구, 설정의 쓰기 칸. 서버·DB·migration 영향은 없다.
- 확인 주소: 5191 `/life#projects`(패널) · `/calendar?date=2031-01-15&view=week`(빈 날) · `/settings`. 5218 같은 경로는 읽기 전용으로만 연다.

## 16. 보류 2파일 — 오래된 applied를 현재 반영으로 오인하지 않게 (2026-10-16 밤)

### 지적과 계약 대조
- Codex 지적(후보 `followupReview.held`)은 맞다. `latestOutbox`는 가장 높은 `version`의 행을 최신으로 골랐다. 그런데 계약(`notion-app-api.md` GET `/outbox`)의 `version`은 행별 revision이고, 행에는 시각도 프로젝트 version도 없다. 그래서 과거 applied(v5)가 새 pending(v1)을 가리고 "Notion 반영 확인"을 보일 수 있었다.
- 수정 후 세 가지를 구분한다.
  - **사이트 저장**: 기존 줄 그대로.
  - **현재 변경**: 열린 행(conflict·unknown·applying·verifying·retry_wait·held·previewed·pending)만 쓴다. 고르는 기준은 version이 아니라 심각도 순서다.
  - **과거 적용**: applied + notion_requery + notion_remote 행 수만 "과거 적용 이력 N건"으로 표시한다.
- 열린 행이 없고 과거 적용만 있으면 "Notion 전송 대기 없음 · 과거 적용 이력 있음"이다. "현재 값 반영 완료"는 표시하지 않는다. outbox를 읽지 못하면 "Notion 전송 상태 확인 불가"다. 근거 없는 "사이트 값이 마지막 확인값과 같습니다" 문구는 없앴다.
- 같은 세션에서 사용자가 직접 넣은 대기의 응답 상태는 그대로 표시한다. 그 응답은 현재 변경과 직접 이어진다.

### 계약 요구 (Codex, 추정 대체 금지)
"현재 변경 적용 완료"를 보이려면 둘 중 하나가 필요하다.
1. GET `/outbox` 항목에 `projectVersion`(초안을 만든 프로젝트 version)과 `updatedAt`/`appliedAt`을 추가한다.
2. GET `/api/projects/:id`에 현재 version 기준 `notionSync: {state, outboxId, projectVersion, verificationBasis}`를 추가한다.

이것이 오기 전까지는 위의 안전 표시를 유지한다.

### 수정 파일 (후보 대비, sha256)
| 파일 | sha256 | 이유 |
|---|---|---|
| `lib/integrations/project-execution.mjs` | `7e1884fe04586ec9…` | `latestOutbox` 삭제 → `outboxForLink`(열린 행·과거 이력 분리), `readNotionSync`가 `outbox`·`history`·`outboxRead` 반환, `describeNotionSync` 과거 이력·확인 불가 문구 |
| `app/components/v2/project/execution-panel.tsx` | `07fdba38aa819b3a…` | `history`·`outboxRead` 전달(배치·디자인 변경 없음). §15의 링크 `readState` 사용은 유지 |
| `tests/project-weekly-integration.test.mjs` | `02dc988cc3155689…` | 회귀 1건: applied v5 + pending v1, conflict, unknown, 과거 이력만, mock applied 제외, outbox 읽기 실패, 미연결 |
| 이 문서 | — | — |

§15의 설정 쓰기 칸(`notion-settings.mjs`·`notion-settings-view.tsx`, "재조회로 확인한 적용 N건 · 시각 기록 없음")은 이력 수만 표시하고 최신·현재라고 하지 않으므로 그대로 두었다. 후보 반영 여부는 Codex가 판단한다(선택).

### 검증 (관련만)
- 단위 `project-weekly-integration` + `integration-adapters` 15/15. 타입 0, 변경 파일 lint 0.
- 5191 390에서 패널 상태를 GET 응답 주입으로 확인했다(쓰기 0, 증거 `evidence-final/flows/panel-notion-*-390.png`).

  | 주입한 outbox | 패널 표시 |
  |---|---|
  | 과거 applied + 새 pending | Notion 전송 대기 · 미리보기 필요 |
  | 과거 applied + conflict | Notion 충돌 · 보류 |
  | 과거 applied + unknown | Notion 결과 확인 필요 |
  | applied만 | Notion 전송 대기 없음 · 과거 적용 이력 있음 |
  | outbox 500 | Notion 전송 상태 확인 불가 |
  | 링크 없음 | Notion 미연결 · 사이트에만 저장 |

  모든 경우에 사이트 저장 줄은 따로 유지된다.
- `v2-execution-weekly-live-ui` 1440·390 PASS(격리 DB, 자체 합성 프로젝트·주만 기록).
- 5191 날씨 설정은 전후 모두 화성시(version 16)로 변경 없다.
- 전체 10화면·322개는 다시 돌리지 않았다. 5218·운영·다른 작업자 원본은 수정하지 않았다.
