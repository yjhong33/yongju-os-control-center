# BE-8 앱 API 계약 — frontend 연결 기준

2026-10-06. 이 문서가 HTTP 계약의 단일 기준이다. 기존 local-contract/mock-outbox/local-persistence 문서는 내부 정책과 이전 단계의 증거다. 인증된 `/api/notion` catch-all route와 실제 비동기 D1 저장이 구현됐다. frontend 파일은 수정하지 않았다. 서버 실제 transport 코드는 구현했지만 실행·연결 확인하지 않았다.

## 인증·응답·모드

기존 `getChatGPTUser()` 서버 인증의 `userId`를 소유자로 사용한다. 클라이언트가 보내는 userId, 권한, base, lease, fence, URL, mock/live 선택은 받지 않는다. 변경 요청은 JSON(64 KiB 이하)이며, Origin이 있으면 같은 origin이어야 한다. cross-site 요청을 거부한다. 미인증 401, 다른 소유자의 항목 404. 추가 필드·위험한 object key를 거부한다.

응답은 `{ok, source, ...}` 또는 `{ok:false, code, source}`. source는 `unverified`, `local_fixture`, `notion_remote`, 목록의 `mixed`. 목록에서는 **각 항목 source**를 표시한다. mock 증거는 `mock_requery`, 실제 성공 확인은 향후 실행 시 `notion_requery`. source가 notion_remote라는 사실만으로 성공을 뜻하지 않는다. `ok:true`인 배치도 개별 unknown/held/conflict가 있을 수 있다. SQL·Notion 오류 원문·토큰을 반환하지 않는다. 모든 응답은 no-store다.

기본 서버는 disabled: 대상 등록·목록·기존 기록 조회·안전한 취소는 가능하지만 외부 읽기·적용은 428 `live_approval_required`. HTTP 테스트만 서버에서 mock을 주입한다. 클라이언트용 mock 전환 기능은 없다. 실제 서버 설정은 별도 승인 후 `BE8_NOTION_ENABLED=approved`, `BE8_NOTION_ALLOWLIST`(소유자별 `{readTargets:[dataSourceUUID/pageUUID],readPages:[확인된pageUUID],writeFields:[...],writePages:[확인된test/업무pageUUID]}`), 서버 secret binding `NOTION_API_TOKEN`. 이번 작업에서 환경·secret을 읽거나 설정하지 않았다. 읽기만 승인할 때 writeFields와 writePages는 빈 배열로 유지한다. 2026-10-08 추가 승인 이후에도 writePages에 없는 페이지는 같은 Quest data source여도 쓰기 금지다. 커넥터 권한과 서버 integration token 권한은 별개다.

## Endpoint

아래 URL은 `/api/notion` 기준이다. ID는 서버가 돌려준 ID를 사용한다. Notion objectId/pageId는 UUID이며 URL을 받지 않는다. expectedVersion은 해당 리소스 version, expectedRevision은 outbox **repositoryVersion**이다.

| Method / URL | 요청 body / query | 성공 응답의 주요 필드 |
|---|---|---|
| GET `/connection` | 없음 | transport disabled/mock/live, liveApproved, writeFields, scheduledRead |
| GET `/targets` | 없음 | items: 대상별 id, object_id/type, status, version, revision들, readState, writeState, source |
| POST `/targets` | `{objectId,objectType:"data_source"\|"page"}` | 201 target; unverified로 등록 |
| DELETE `/targets/:id` | `{expectedVersion}` | target; removed 소프트 상태, 기록 유지 |
| POST `/targets/:id/verify` | `{expectedVersion,confirmed:true}` | target, catalog, suggestedMappings, readState, writeState |
| GET `/targets/:id/mappings` | 없음 | targetVersion, mappingRevision, items, catalog, suggestedMappings |
| PUT `/targets/:id/mappings` | `{expectedVersion,field,propertyId,options?,confirmed:true}` | 갱신된 mappings 응답 |
| GET `/targets/:id/links` | 없음 | 소유자 project 링크 items |
| POST `/targets/:id/links` | `{expectedVersion,projectId,pageId,confirmed:true}` | 201 item `{id,targetId,projectId,pageId,version,source}` |
| POST `/targets/:id/pull` | `{expectedVersion}` | count, pages, changes(B/A/N 판정), dispatched:0, cursorVersion |
| POST `/outbox/recover` | `{}` (만료 claim 로컬 복구, 외부 쓰기 없음) | recovered IDs, repositoryVersion |
| GET `/outbox` | 선택 `?status=pending` 등 | items, repositoryVersion |
| POST `/outbox` | `{targetId,itemId,changes,expectedRevision,confirmed:true}` | 201 item, repositoryVersion |
| POST `/outbox/preview` | `{ids,expectedVersions:{[id]:version}}` | previewId, previewVersion, expiresAt, items, repositoryVersion |
| POST `/outbox/apply` | `{previewId,previewVersion,ids,expectedVersions:{[id]:version},requestKey}` | items, summary, repositoryVersion |
| POST `/outbox/:id/cancel` | `{expectedVersion}` | item, repositoryVersion; dispatch 전만 취소 |
| POST `/outbox/:id/retry` | `{expectedVersion}` | item, repositoryVersion; unknown은 재조회만 |
| GET `/conflicts` | 없음 | conflict/unknown items: base, desired, notion(마지막 조회값 또는 null) |
| POST `/conflicts/:id/resolve` | `{expectedVersion,choice:"app"\|"notion"\|"deferred",confirmed:true}` | item, newPreviewRequired(변경 시 true) |

property field는 `status`, `next_action`, `planned_on`만 허용한다. status options는 `{active:서버optionId,paused:서버optionId,completed:서버optionId}` 중 확인된 항목만 보낸다. active/paused/completed는 기존 project enum이다. next_action은 rich_text 문자열(최대 2,000자), planned_on은 유효한 YYYY-MM-DD 또는 null. propertyId/optionId는 verify가 서버에서 조회한 catalog에서 선택한다. 서버의 suggestedMappings는 유일한 알려진 이름/선택지만 제안하는 미확인 초안이다. 모호한 것은 생략한다. 초안 자체로 쓰기를 허용하지 않는다. 확인되지 않은 선택지는 needs_remap이다. status 옵션 목록을 사용자가 직접 옮겨 적을 필요가 없다.

등록과 조회 확인은 다르다. 기존 target.verification은 보존을 위해 unverified로 유지하고, 새로운 readState `mock_verified`/`live_verified`와 source로 구분한다. readState는 마지막 확인의 증거이며 현재 connection gate·target.status와 함께 표시한다. 읽기 확인만으로 쓰기 성공을 표시하지 않는다(writeState는 unverified). 독립 page 대상은 읽기만 지원한다. 쓰기는 확인된 data_source의 소유자 project 링크만 지원하며 다른 entity 유형은 거부한다.

## 화면 흐름·version·preview

1. connection 확인 → 대상 등록 → 사용자 수동 읽기 확인(verify) → 서버 catalog 표시 → 매핑 확인. 각 PUT 뒤 targetVersion을 다시 사용한다.
2. 기존 owned project와 Notion page를 links로 결합한다. 기준 값 B는 서버 read로 저장한다. status는 기존 project.status를 사용한다. 2026-10-08부터 next_action/planned_on도 기존 프로젝트 core의 nullable 필드다. [실행·주간 계약](project-execution-weekly.md)을 통해 편집하고 저장된 core 값으로 pending을 적재한다. B는 별도 sync base이며 앱 편집 시 같이 바꾸지 않는다.
3. GET outbox의 repositoryVersion으로 pending 적재. preview 응답의 **새 item.version**과 previewVersion을 apply에 사용한다. pending 때의 version을 그대로 쓰지 않는다.
4. preview는 10분 유효하며 소유자·대상·선택 항목·값·매핑/권한/schema/확인 revision·기준 revision·project.updated_at에 결합된다. 변경되면 새 preview가 필요하다. 선택 항목만 소비되고 나머지 항목은 독립적이다. 같은 requestKey와 같은 요청은 저장된 결과/진행 상태를 돌려준다. 다른 내용으로 키를 재사용하면 idempotency_conflict다.
5. apply 결과는 항목별 확인한다. 성공 항목을 재전송하지 않는다. 이미 같은 값이면 patch 없이 applied. 같은 대상 unknown은 후속 항목 held; 독립 대상은 계속 가능하다.

| state | 의미·화면 동작 |
|---|---|
| pending / previewed | 수동 preview / apply 가능 |
| applying / verifying | 로컬 claim·dispatch/검증 진행; 중복 요청은 새 dispatch 없음 |
| applied | 재조회로 원하는 값 확인, verificationBasis 표시 |
| held | 권한·매핑·다른 unknown·무효 preview 등의 reason 표시; 자동 쓰기 금지 |
| retry_wait | nextAttemptAt 이후 사용자 재시도. 429/529 Retry-After 정책, request_blocked는 재시도 금지 |
| unknown | intent 이후 crash/timeout/503/저장 실패·lease 만료. 재조회로 확인만 수행 |
| conflict | B/A/N 불일치 또는 불명 쓰기 재조회 불일치; 수동 해결 |
| cancelled | dispatch 전 소프트 취소; 기록 유지 |

unknown 재조회가 불일치하더라도 이전 쓰기가 없었다고 증명하지 않는다. resolve(app/notion)는 **새 확인**을 받아 fresh read 후 새 immutable revision과 pending을 만든다. app은 원하는 값을 유지하고 notion은 조회값을 채택한다(status는 owned project에도 반영). 새 preview와 별도 apply가 필요하다. deferred는 보류만 한다. 이전 intent/원장은 유지된다. 이것은 원격 exactly-once나 원격 CAS/원자성을 보장하지 않는다.

읽기 실행은 bounded 전체 페이지 순회이며 lease와 페이지별 checkpoint를 저장한다. 확정 cursor는 완료 때만 전진한다. 중단된 읽기는 새 수동 실행으로 처음부터 다시 확인한다. 검색 부재·휴지통·접근 철회로 사용자 데이터를 삭제하지 않는다. 읽기는 outbox를 dispatch하지 않는다. GET outbox/conflicts는 조회만 한다. 만료 claim 복구는 사용자 인증된 POST outbox/recover 또는 변경 service 진입에서 수행한다. dispatch intent가 있으면 unknown, 없으면 held/새 preview 필요. 재시작 후 유효 lease는 만료 전까지 진행 중으로 남을 수 있다.

## 오류

| HTTP | code 예 | 처리 |
|---|---|---|
| 400 / 413 | invalid_contract, invalid_reference, unsupported_entity / payload_too_large | 입력 수정 |
| 401 / 403 / 404 | unauthenticated / permission_error,origin_rejected / not_found | 인증·소유권 확인; 권한을 body로 지정하지 않음 |
| 428 | live_approval_required,unverified,confirmation_required,not_configured | 연결/확인 전 적용 버튼 비활성 |
| 409 | version_conflict,preview_expired,preview_invalidated,idempotency_conflict,busy,lease_lost,needs_remap,invalid_state | 현재 상태 조회 후 새 확인·preview; 무조건 쓰기 재시도 금지 |
| 429 / 503 | rate_limited / read_failed,storage_unavailable,schema_error,read_limit | 상태 재조회; 쓰기 완료로 표시하지 않음 |

request_blocked는 자동 재시도하지 않는다. transport는 읽기 실패를 안전한 code로 반환하며 내부 무제한 retry를 하지 않는다. 쓰기 503/timeout/불명 응답은 unknown으로 재조회한다. 배치 HTTP 200은 전체 쓰기 성공을 뜻하지 않는다.

## Claude 인계 차이

기존 notion-sync UI를 다시 설계할 필요 없다. 연결 화면은 connection/readState/source를 사용하고 mock을 실제 연결로 표시하지 않는다. UI의 project 상태는 active/paused/completed이다. desired 필드와 서버 catalog ID를 보내며 body에 owner·권한·원본·mock mode를 추가하지 않는다. 충돌 해결 후 즉시 쓰는 동작 대신 새 preview를 표시한다. 정기 읽기는 scheduledRead.off/support.unverified로 표시한다. 이번 코드에는 UI wiring이 없다.

실행: 이 worktree에서 `node --test tests/notion-http-d1.test.mjs`로 실제 로컬 D1 HTTP 흐름을 재현한다(credential-free, 서버 mock 주입). 일반 앱 route는 기본 disabled다. frontend는 endpoint와 계약에 연결할 수 있지만 live 실행은 아래 승인이 필요하다. 배포/운영 migration은 실행하지 않았다.

## Migration·통합

0005~0009 SQL/snapshot/기존 journal 항목은 보존했다. 0010만 append: 연결 증거와 append-only API 사건 테이블, 기존 옵션 이력을 유지하는 nullable options_json. mock-only 기존 테이블 CHECK를 변경하지 않았다. schema/snapshot/journal은 일치한다. 이전 코드에서 새 기능을 사용하지 않고 서버 gate를 끄는 방식으로 비활성화하며 테이블/원장 삭제 rollback을 하지 않는다.

검토용 변경 묶음은 `.sites-runtime/notion-api-bundle`의 manifest와 import.mjs를 사용한다. 모든 파일 hash·기존 목적지 hash를 먼저 확인하고 하나라도 충돌하면 복사하지 않는다. 기존 IMPL-01 archive/library backend schema와 0005/0006 기준이 필요하다. 원본 및 현재 Claude worktree에는 import --apply를 거부하며 독립 통합 폴더에서만 사용한다. 다른 통합 schema가 있으면 append 부분을 검토해 통합해야 한다. Claude 폴더에는 이 세션에서 복사하지 않았다.

## 실제 사용 전 한 번에 필요한 확인

권장 최초 후보는 기존 Quest data source(Status·Next Quest)다. 기존 읽기 adapter는 그대로 유지했다. 이 권장은 승인이나 최신 연결 확인이 아니다. Status 선택지는 승인된 verify에서 서버가 조회해 매핑 초안을 만들 수 있다. planned_on은 실제 date 속성과 매핑을 확인하기 전 쓰기 허용에서 제외한다.

- 최초 data source/page와 **실제 읽기 승인**. 대상 UUID는 앱 설정에서 입력하고 token은 채팅·문서·Git에 넣지 않는다.
- 사용자가 해당 integration에 대상 공유, 읽기 capability 및 필요한 경우 update-content capability를 설정하고 서버 secret binding을 안전한 관리 화면에 등록한다. 서버 owner allowlist는 읽기/쓰기 범위를 따로 제한한다.
- 최초 쓰기 허용 field(권장 status·next_action만)와 실제 **쓰기 승인**.
- 동일 data source의 별도 테스트 page/project 링크와 사용자가 확인한 변경 값. 최초 쓰기 검증은 이 대상에서 수동 preview→apply→requery로 수행한다.

[Notion 공식 data source 조회](https://developers.notion.com/reference/retrieve-a-data-source)는 공유와 권한 및 schema 조회를 설명한다. [공식 page update](https://developers.notion.com/reference/patch-page)의 properties만 사용하며 template/icon/cover/lock/trash/blocks/create/delete는 생성하지 않는다. 이번 세션의 공식 문서 조회는 데이터 접근이 아니다.

정기 읽기는 제품 범위에 남는다. [Cloudflare Cron](https://developers.cloudflare.com/workers/configuration/cron-triggers/)은 Worker scheduled handler와 UTC schedule을 지원하고, [Workers 요금](https://developers.cloudflare.com/workers/platform/pricing/)은 무료 구성과 사용 제한을 설명한다. 이 저장소에는 scheduled handler/등록이 없고 **현재 Sites의 지원·연결 계정 quota·운영 설정은 확인하지 않았다**. Sites 제공 방식과 무료 quota, 실제 읽기 승인, 운영 배포/스케줄 승인을 확인해야 한다. 이것은 수동 API 완성의 선행 조건이 아니다. Cron은 등록하지 않았다. D1의 batch transaction 근거는 [공식 D1 database API](https://developers.cloudflare.com/d1/worker-api/d1-database/)다.

## 2026-10-08 실연결 승인과 최소 권한

공유 Quest의 MCP 실제 schema/핵심 3행 읽기는 확인됐다. 이는 이 앱의 REST transport나 운영 DB 성공이 아니다. Status의 Paused가 없어 임의로 Not started와 연결하지 않는다. Due는 기한이며 planned_on으로 쓰지 않는다. Next Quest는 MCP text representation이고 REST rich_text catalog/property ID는 서버 verify에서 확인해야 한다. 실제 업무 쓰기는 exact target/link/map와 사용자가 preview를 확인한 뒤에만 가능하다. 별도 공유 테스트 페이지와 서버 credential/owner allowlist가 없으면 해당 실제 쓰기만 보류한다. 서버 writePages는 필수 fail-closed이고 workspace 검색·본문/관계/삭제 쓰기는 없으며 자동 정기 쓰기 기능도 없다. 공유·설정 절차와 실측 증거는 docs/results/BE-8-live-user-flow.md 한 곳에서 관리한다.

2026-10-08 server readPage도 readPages/writePages 또는 독립 page readTargets에 있는 UUID만 요청 전에 허용한다. data source ID만으로 임의 page retrieve 권한을 만들지 않는다. query는 허용된 data source 안에서만 수행하며 page parent를 검증한다.

## 2026-10-08 site-primary·선택 목록 보정

수동 pull은 B/A/N 비교와 확인 필요 값을 보고하며 프로젝트 core를 덮어쓰지 않는다. import_notion에 requiresConfirmation=true. Notion 값을 가져오려면 outbox preview에서 충돌을 확인하고 기존 conflict resolve choice=notion으로 명시적으로 선택한다. 자동 import는 없다. 같은 값으로 수렴한 B만 전진한다.

GET /api/notion/targets/:id/items?cursor=opaque → `{ok,items:[pageId,title,values,editedAt,originalUrl,linkBasis:unconfirmed_candidate],cursor,done,source}`. 소유한 등록·읽기 확인 대상 data source 내부만 query하며 제목 속성 ID는 서버 catalog에서 선택한다. cursor는 페이지 목록을 위한 불투명 문자열이며 URL은 받을 수 없다. 목록 이름으로 프로젝트 연결을 확정하지 않는다. confirmed mapping 후 기존 links 등록을 사용한다. planned_on의 Due/Deadline/기한/마감 속성 선택은 needs_remap이다.

## Quest 식별용 읽기 전용 보강

GET targets/:id/items 응답에 `questId:string|null`, `notionStatus:{id,name}|null`을 추가한다. 서버가 검증된 catalog에서 정확한 `Quest ID` unique_id와 `Status` status 속성을 선택해 title/confirmed mapping과 함께 조회한다. 클라이언트가 property ID/추가 필드를 query로 지정할 수 없다. Quest ID는 Notion의 prefix/number를 읽어 표시하며 쓰기 속성이 아니다. 원본Status는 앱 상태 변환/매핑 확정/프로젝트 자동덮어쓰기에 사용하지 않는다.

이름·Quest ID만으로쓰기대상을허용하지않고,조회응답의실제pageId·dataSourceId/inTrash·사용자가지정한제목/Quest ID의유일일치를확인한다. readPage/link도별도page allowlist·parent를다시검증한다. 이름변경/미확인ID/여러후보는선택보류다. YQ-23은Next Quest만확정매핑하며원본Not started를active/paused로임의치환하지않는다. Status In progress→active/Done→completed는가능한대응이지만,현재항목의Not started가표현되지않으므로이번검증의상태쓰기/매핑은보류한다. Due→planned_on금지유지.

[Notion property values](https://developers.notion.com/reference/page-property-values), [query filter_properties](https://developers.notion.com/reference/query-a-data-source)의현재공식계약을확인했다. 요청properties에서생략된속성은유지되며,이번후보는정확히Next Quest한속성만포함한다.원격원자성/부수효과없음을추가보장하는의미는아니다.

### 최종 후보의 수동 읽기 비교 보강

B/A/N의 A에 outbox 초안을 사용할 때는 entry.projectVersion이 현재 프로젝트 updated_at과 일치해야 한다. 오래된 preview의 row version이 높아도 과거 초안을 현재 앱 값으로 사용하지 않는다. 해당 버전 초안이 없으면 프로젝트 원장의 현재 값을 사용한다. 이 변경은 조회 판정만 바꾸고 프로젝트/Notion 값이나 outbox 기록을 수정하지 않는다.
