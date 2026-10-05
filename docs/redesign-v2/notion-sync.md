# Notion Sync · 읽기 확대, 제한된 쓰기, 백그라운드 읽기 (설계)

> 상태: **설계(Proposed)**, 2026-10-05. 결정 D-7(수정)과 승인된 기본값 N-1~N-6을 반영했다. 구현 작업 분해는 [be-8-handoff.md](./be-8-handoff.md).
> 이 문서를 쓰는 동안 실제 Notion 읽기·쓰기, 권한 변경, 운영 DB 접근, Cron 등록, 배포는 하지 않았다. 외부 사실은 §2의 공식 문서(2026-10-05 조회)와 저장소 코드에서만 가져왔다.
> 표기: **사실(코드)** 저장소에서 확인 · **사실(문서)** 공식 문서에서 확인 · **샘플** 목업 예시 · **미확인** 근거 없음 · **무료 가능성 미확인** 비용 0원 구성이 검증되지 않음.

## 1. 현재 상태 — 코드에서 확인한 사실 (origin/main `e6a7ef0`)

| 항목 | 내용 | 근거 |
|---|---|---|
| 연결 방식 | Notion internal connection 토큰 + data source ID. 비밀값은 Sites hosted secret `NOTION_API_TOKEN`, 대상은 환경값 `NOTION_DATA_SOURCE_ID` | D-010, `lib/notion/mission-control-data.ts` |
| 부여된 기능 | **Read content만** | D-010 |
| API 버전 | `Notion-Version: 2026-03-11` | `lib/notion/notion-read-adapter.mjs` |
| 호출 | `POST /v1/data_sources/{id}/query` 하나. Quest ID가 20·14·8인 항목만 필터, `page_size` 3, Updated 내림차순 | 같은 파일 |
| 읽는 속성 | `Quest ID`(unique_id), `Quest`(title), `Status`(status), `Priority`(select), `Owner`(select), `Next Quest`(rich_text), `Evidence`(url), `Updated`(last_edited_time). 하나라도 없으면 `schema_error` | `REQUIRED_PROPERTIES`, `normalizePage` |
| 재시도 | 1회, 250ms. 429·5xx를 `timeout`으로 분류. 401·403·404는 `permission_error` | `queryCoreQuests`, `classifyNotionResponse` |
| 중복 억제 | 같은 data source에 대해 진행 중 요청 공유, 성공 30초 캐시 | `inFlightRequests`, `successCache` |
| 저장 | D1 `notion_snapshot`(마지막 성공, 24시간 표시·7일 보존), `notion_read_state`(시도 시각·결과·실패·마지막 성공) | D-011, `notion-snapshot-store.mjs`, `db/schema.ts` |
| 쓰기 | **없음** | 코드 전체 |
| 예약 실행 | **없음.** `scheduled` 핸들러·Cron 설정 없음. 호스팅은 OpenAI Sites(`build/sites-vite-plugin.ts`, `.openai/`) | 코드 검색 |
| 실제 읽기 성공 증거 | 2026-09-27 Site 런타임에서 `notion_live/connected` 확인, YQ-20 제목·Status·Updated를 원본과 비교 | `TASKS/2026-09-27-notion-live-credential-smoke.md` |
| 배포 시점 캐시 | YQ-20 "YONGJU OS Control Center 구축", YQ-14 "자동 말림 포장재 사업화 에이전트팀 구축", YQ-8 "반도체 학습 에이전트 구축"(2026-09-27 기준) | `mission-control-data.ts` |
| 보존할 작업 | Task 29(로컬 `7ea7370`, 마이그레이션 0005)와 Codex IMPL-01(미커밋, 0005·0006)이 `db/schema.ts`·마이그레이션 journal을 바꾼다. BE-8은 그 **다음 번호**로 추가하고 두 작업을 재작성하지 않는다 | worktree 읽기 확인 |

**샘플**: REDESIGN-002 목업의 Lam 학습 기록 DB, 포닥 지원 현황 페이지, 그린카드 서류 DB, 빨대 실험 노트, 주식 공부 기록 DB, 그리고 YQ 항목과 앱 프로젝트의 연결은 모두 예시다. 현재 Quest DB 상태(9/27 이후)도 이번에 조회하지 않았다.

## 2. 공식 문서 확인 (2026-10-05 조회)

| 주제 | 확인 내용 | 출처 |
|---|---|---|
| API 버전 | 최신 `2026-03-11`(코드와 같음). 헤더 필수. 하위 호환 깨지는 변경만 새 버전 | developers.notion.com/reference/versioning |
| 2026-03-11 변경 | `archived` → `in_trash`, 블록 `after` → `position`, `transcription` → `meeting_notes`. 새 코드는 `archived`를 쓰지 않는다 | /docs/upgrade-guide-2026-03-11 |
| DB와 데이터 소스 | 2025-09-03부터 데이터베이스는 하나 이상의 데이터 소스를 가진다. 조회·속성은 **data source ID** 기준. DB ID → `GET /v1/databases/{id}`의 `data_sources` 목록으로 찾는다. 앱 화면 "Manage data sources → Copy data source ID" | /docs/upgrade-guide-2025-09-03, /reference/query-a-data-source |
| 기능(capabilities) | Read content / Update content / Insert content는 **연결 전체**에 적용. Update content로 페이지 수정 가능(새 페이지 생성 불가). 연결이 페이지에 추가되면 **하위 항목까지** 읽기·쓰기 가능 | /reference/capabilities |
| 페이지 수정 | `PATCH /v1/pages/{id}`의 `properties`로 속성 수정. 같은 엔드포인트가 `in_trash`(휴지통), `erase_content`(본문 전체 삭제, API로 되돌릴 수 없음), `template`, `icon`, `cover`, `is_locked`도 받는다. Update content 없으면 403 | /reference/patch-page |
| 요청 한도 | 연결별 60초 창 예산: Business·Enterprise 600회/분, **그 외 180회/분**. 별도 워크스페이스 공유 한도. 초과 시 429 `rate_limited` + `Retry-After`(초) | /reference/request-limits |
| 재시도 | 429·529는 `Retry-After` 존중 + 지수 백오프·지터 + 횟수 제한. `public_api_request_blocked`는 재시도 금지. 500·502·503·504는 멱등 요청(GET 등)만 재시도. **쓰기 503**은 `additional_data.retry_guidance`를 보고 다시 읽기(반복 쓰기 금지) | 같은 문서 |
| 크기 | rich text `text.content` 2000자, URL 2000자, 요청 500KB, 배열 100개 | 같은 문서 |
| 오류 코드 | 400 validation_error, 401 unauthorized, 403 restricted_resource(권한 부족 또는 워크스페이스 블록 한도), 404 object_not_found(미공유 포함), 409 conflict_error, 429, 500·502·503·504, 529 service_overload | /reference/status-codes |
| 페이지네이션 | 커서 방식. `page_size` 기본 100·최대 100, `has_more`·`next_cursor`, 다음 요청에 `start_cursor`(불투명 값) | /reference/intro |
| 조회 줄이기 | `filter_properties[]`로 필요한 속성만, `last_edited_time` 필터로 최근 변경만 | /reference/query-a-data-source |
| 워크스페이스 블록 한도 | 무료 워크스페이스 한도가 2026-09-08부터 적용, 403으로 나타날 수 있음 | /reference/request-limits, /reference/workspace-block-limits |

Cloudflare(2026-10-05 조회, Workers 한도 문서 "Last updated Sep 5, 2026", D1 문서 "Apr 21, 2026"):

| 항목 | Workers Free | 출처 |
|---|---|---|
| Cron Trigger CPU 시간 | **10ms**(네트워크 대기 제외) | developers.cloudflare.com/workers/platform/limits |
| Cron Trigger 실행 시간 | 최대 15분 | 같은 문서 |
| Cron Trigger 수 | 계정당 5개, UTC 기준, 변경 반영 최대 15분 | 같은 문서, /workers/configuration/cron-triggers |
| 하위 요청 | 호출당 50개 | /workers/platform/limits |
| 일일 요청 | 100,000/일(UTC 자정 초기화). **Cron 실행이 여기 포함되는지 미확인** | 같은 문서 |
| D1 | 읽기 500만 행/일, 쓰기 10만 행/일, 저장 5GB(계정)·DB당 500MB, 호출당 쿼리 50개. 한도 도달 시 쿼리 실패(UTC 자정 초기화) | /d1/platform/pricing, /d1/platform/limits |

**미확인(공식 문서로 확인 못 함)**: OpenAI Sites가 예약 실행(Cron)을 지원하는지, Sites의 D1에 외부 Worker가 접근할 수 있는지, Sites 앱이 사용자 소유 Cloudflare 계정의 Workers 요금제 한도를 따르는지. Codex가 실제 구성과 Sites 문서로 확인한다(§9, BE-8.4a).

## 3. 승인된 기본값 (반복 결정 요청 없음)

| ID | 기본값 |
|---|---|
| N-1 | 보낼 변경은 **미리보기 → 사용자 수동 적용**. 미리보기에 대상·속성·기존 값·변경 값·충돌 여부. 적용 직전 원본을 다시 읽어 바뀌었으면 보류(충돌). 대상별 자동 반영은 후속 확장(이번에 켜지 않음) |
| N-2 | 사용자가 선택하고 공유한 DB·페이지만. 후보 표(§4)로 시작. 샘플을 실제로 취급하지 않음. 확인 전에는 "연결됨" 표시 금지 |
| N-3 | 사용자에게 확인된 대상·속성만 쓰기. 앱 실행 예정일과 원본 마감일은 별도 필드. 다른 시스템 값(원본 마감일, Google 일정)을 함께 바꾸지 않음. 속성 삭제·형식 변경·선택지 불일치 → 쓰기 중지·재매핑 |
| N-4 | 수동 읽기 기본. 정기 읽기는 사용자가 켬, 무료 구성이 검증되면 기본 간격 후보 15분. 무료 한도 근접 시 간격 확대 또는 일시 중지. 정기 읽기는 **읽기만** 한다. 유료 전환·결제 등록·자동 과금 금지 |
| N-5 | 원본별 기록 보존, 확실한 식별자 연결이 있을 때만 같은 기록. 날짜·제목만으로 병합 금지. 유사 기록은 중복 후보로 표시 |
| N-6 | 이 문서의 §2가 기준. Codex는 착수 시 실제 연결 구성과 API 호환성을 다시 확인 |

## 4. 연결 후보 표 (N-2)

비밀값과 실제 ID 값은 적지 않는다.

| 대상 | ID 확인 | 앱 연결 위치(후보) | 권한(요청 후보) | 현재 공유 | 확인 근거 |
|---|---|---|---|---|---|
| **Quest DB** (data source) | 예. 운영 환경값 `NOTION_DATA_SOURCE_ID`로 존재(값은 이번에 열람하지 않음) | 프로젝트(항목별 연결) | 현재 읽기 전용. 쓰기는 Update content 추가 승인 후 | 2026-09-27 읽기 성공. **현재 상태는 재확인 필요** | D-010, Task 05, `notion-read-adapter.mjs` |
| Quest 항목 Quest ID 20 | 번호만(페이지 ID 미확인) | 앱 프로젝트 없음(후보: 연결 안 함) | Quest DB 따름 | Quest DB 경유 | 코드 필터, 9/27 캐시 제목 |
| Quest 항목 Quest ID 14 | 번호만 | 후보: 빨대 포장재 특허·사업화 — **사용자 확인 필요** | Quest DB 따름 | Quest DB 경유 | 9/27 캐시 제목 "자동 말림 포장재 사업화 에이전트팀 구축" |
| Quest 항목 Quest ID 8 | 번호만 | 후보: Lam Research 온보딩 — **사용자 확인 필요**(제목은 "반도체 학습 에이전트 구축") | Quest DB 따름 | Quest DB 경유 | 9/27 캐시 제목 |
| Lam 학습 기록 DB | 미확인(존재 근거 없음) | 학습 · Lam | 읽기 전용 권장 | 미확인 | 목업 샘플뿐 |
| 포닥 지원 현황 | 미확인. **Quest DB 항목인지도 미확인** | 지원 이력 | 읽기 전용 권장 | 미확인 | 목업 샘플뿐 |
| 그린카드 서류 | 미확인 | 프로젝트 · 그린카드 | 읽기 전용 권장 | 미확인 | 목업 샘플뿐 |

추가 대상이 확인되지 않아도 선택·연결·권한 화면과 계약은 완성한다(§7, D8·M7).

## 5. 속성 매핑 초안 (N-3)

### Quest DB — 코드에서 확인한 속성 기준

| 앱 필드 | Notion 속성(형식) | 선택지 대응 | 방향 | 기준 원본 | 쓰기 |
|---|---|---|---|---|---|
| 제목 | `Quest` (title) | — | Notion → 앱 | Notion | 안 함 |
| 연결 키 | `Quest ID` (unique_id) | — | Notion → 앱 | Notion | 안 함 |
| 상태 | `Status` (status) | **미확인.** 9/27 캐시에서 "In progress"만 관측. 전체 선택지와 앱 상태(진행 중·외부 답변 대기·일시 중지·보류·완료) 대응을 사용자가 확인해야 함 | 후보: 양방향 | 후보: 앱 | 후보(확인 전 꺼짐) |
| 다음 행동 | `Next Quest` (rich_text) | — (2000자 제한) | 후보: 양방향 | 후보: 앱 | 후보(확인 전 꺼짐) |
| 앱 실행 예정일 | **대응 속성 없음**(코드 기준) | — | 앱 전용 | 앱 | 불가. 사용자가 Notion에 날짜 속성을 직접 만들면 재매핑 후보 |
| 원본 마감일 | **대응 속성 없음**(코드 기준) | — | — | — | 안 함 |
| 우선순위 | `Priority` (select) | 읽기만 | Notion → 앱 | Notion | 안 함 |
| 담당 | `Owner` (select) | 읽기만 | Notion → 앱 | Notion | 안 함 |
| 증거 | `Evidence` (url) | 등록 여부만 | Notion → 앱 | Notion | 안 함 |
| 변경 감지 | `Updated` (last_edited_time) | — | Notion → 앱 | Notion | 안 함 |

### 다른 대상 — 형식만 정의(속성 이름·형식·선택지 모두 미확인)

대상을 연결하면 서버가 data source 스키마를 읽어 후보를 채우고, 사용자가 앱 필드와 짝짓는다. 이름·형식을 추정해 확정하지 않는다. 학습 기록 DB의 경우 예상 앱 필드: 학습 날짜, 주제, 퀴즈 결과, 다음 주제(모두 Notion → 앱, 쓰기 안 함).

### 재매핑 규칙

| 감지 | 동작 |
|---|---|
| 매핑한 속성이 사라짐 | 해당 매핑 `needs_remap`, 그 속성 읽기·쓰기 중지, 다른 속성은 계속 |
| 형식이 바뀜 | 같음 |
| 선택지가 앱 값과 대응되지 않음(새 선택지, 이름 변경, 삭제) | 그 속성 **쓰기 중지**, 읽기는 "대응 없음"으로 표시 |
| 대상 페이지가 휴지통(`in_trash`) | 대상 `error`, 쓰기 중지, 앱 데이터 유지 |

## 6. 동기화 규칙

### 읽기
- 수동 읽기: 설정의 "지금 읽어 오기". 정기 읽기: §8.
- 증분: 대상별 서버 커서(`last_edited_time` 기준 + 페이지네이션 `next_cursor`). `filter_properties`로 매핑된 속성만.
- 읽기 결과는 `notion_item_links`·스냅샷에 반영하고, 앱 값과 다르면 §6.3 규칙.

### 쓰기 (N-1)
1. 앱에서 쓰기 허용 속성이 바뀌면 `notion_outbox`에 `pending`으로 넣는다. 바로 보내지 않는다.
2. 미리보기: 대상 페이지를 다시 읽어 항목별 `{대상, 속성, 기존 값(Notion 현재), 변경 값, 판정: 적용 가능·충돌·권한 부족·매핑 필요}`.
3. 적용: 사용자가 누른 항목만. 쓰기 직전 다시 읽어 미리보기 이후 바뀌었으면 **보류(충돌)**. Notion 현재 값이 이미 변경 값과 같으면 쓰지 않고 적용됨 처리(멱등).
4. 쓰기 요청 본문은 `properties`의 허용 키만. `in_trash`·`erase_content`·`template`·`icon`·`cover`·`is_locked`는 클라이언트 래퍼에 아예 두지 않는다.
5. 쓰기 후 다시 읽어 값 확인 → `applied`. 다르면 충돌로 기록.
6. 503 쓰기 응답: `retry_guidance`에 따라 다시 읽기, 반복 쓰기 금지.

### 3자 비교와 충돌
기준 값 B(마지막으로 양쪽이 같다고 확인한 값), 앱 값 A, Notion 값 N.

| 경우 | 처리 |
|---|---|
| A = B, N ≠ B | Notion 변경을 앱에 반영 |
| A ≠ B, N = B | 보낼 변경 대상 |
| A ≠ B, N ≠ B, A = N | 기준 값만 갱신 |
| A ≠ B, N ≠ B, A ≠ N | 충돌. 자동 덮어쓰기 금지. 앱 값 보내기 / Notion 값 가져오기 / 나중에 |

## 7. 화면 상태 (D8·M7, 상태 보드)

| 상태 | 뜻 | 표시 |
|---|---|---|
| 미연결 | 통합이 없거나 토큰 없음 | "Notion 미연결" + 설정 안내. 아무것도 읽지 않음 |
| 연결 대상 선택 | 공유된 후보를 고르는 중 | 후보 목록(검색 결과, 저장 전) |
| 읽기 전용 | 대상 권한이 읽기 | 매핑 쓰기 잠금 |
| 제한적 쓰기 | 읽기·쓰기 대상, 허용 속성만 | 허용 속성 수 표시 |
| 속성 매핑 필요 | 스키마 변경·선택지 불일치·매핑 없음 | 해당 속성 쓰기 중지, 재매핑 버튼 |
| 수동 적용 대기 | 보낼 변경 있음 | 개수, 미리보기 버튼 |
| 충돌 | 3자 비교 충돌 | 기준·앱·Notion 값과 시각, 선택 |
| 읽는 중 | 수동·정기 읽기 진행 | 진행 표시, 버튼 비활성 |
| 적용 중 | 쓰기 진행 | 항목별 진행 |
| 성공 | 읽기·쓰기 성공 | 마지막 성공 시각 |
| 권한 부족 | 401·403·404 | 원인 안내(Notion에서 연결 추가·기능 확인), 쓰기 중지 |
| 부분 실패 | 일부 항목 실패 | 성공·실패 수, 실패 항목 재시도 |
| 재시도 | 백오프 대기 | 다음 시도 예정 시각, 남은 횟수 |
| 무료 한도로 일시 중지 | 정기 읽기 예산 초과 근접 | 중지 사유, 재개 예정(UTC 자정 이후), 수동 읽기는 가능 |

모든 시각은 **마지막 시도**와 **마지막 성공**을 따로 보여 준다(읽기·쓰기·정기 읽기 각각). 실제 데이터가 없으면 "샘플"을 붙인다.

## 8. 백그라운드 정기 읽기 (N-4)

### 요구사항
- 맥북·브라우저가 꺼져 있어도 서버에서 실행. **배포 후 검증할 완료조건**이며 이번 설계에서 작동을 주장하지 않는다.
- 사용자가 켠다(기본 꺼짐). 기본 간격 후보 15분(무료 구성 검증 후).
- 읽기만 한다. `notion_outbox`의 대기 변경은 절대 보내지 않는다.
- 연결 해제·대상 제거 시 예약 읽기 즉시 중단, 대기 중 쓰기는 `cancelled`(기록 보존, 보내지 않음).
- 유료 전환·결제·자동 과금 금지. 무료로 불가하면 수동 읽기만 남긴다("정기 읽기 불가 — 무료 구성 없음").

### 실행 구성 후보 (Codex가 검증)

| 안 | 구성 | 장점 | 확인할 것 | 상태 |
|---|---|---|---|---|
| A (권장 1순위) | Sites 앱 자체 예약 실행 | 같은 D1·비밀값, 인증 경계 유지 | Sites가 `scheduled` 핸들러·Cron을 지원하는지, 설정 방법, 요금 | **무료 가능성 미확인** |
| B | 사용자 Cloudflare 무료 계정의 별도 Worker + Cron Trigger가 Sites 앱의 내부 동기화 엔드포인트를 호출 | Workers Free Cron 사용 가능(계정당 5개) | Sites 엔드포인트를 서버 간 비밀 헤더로 보호할 수 있는지(현재 인증은 ChatGPT 사용자 헤더), 일일 요청 포함 여부 | **무료 가능성 미확인** |
| C (비권장) | 별도 Worker + 별도 D1 | 독립 실행 | 데이터 분리, 두 원장 정합성 | 비권장 |

### 무료 한도 안에 들어가게 하는 설계
- 호출당 예산: Workers Free 기준 CPU 10ms, 하위 요청 50, D1 쿼리 50. 한 번의 정기 읽기에서 **대상 최대 K개(초기 2)**, Notion 요청 최대 20, D1 문 최대 20(가능하면 batch)으로 상한을 두고, 남으면 커서를 저장해 다음 실행에서 이어 읽는다.
- `filter_properties`·`last_edited_time` 필터·작은 `page_size`(초기 25)로 응답 파싱 CPU를 줄인다.
- 일일 사용량 기록(`notion_sync_usage`: Notion 요청 수, D1 쓰기 행 수, 실패·CPU 초과 횟수).
- 단계: D1 쓰기 또는 요청 수가 일일 무료 한도의 50% → 간격 2배(15→30분), 70% → 60분, 85% → **일시 중지**("무료 한도로 일시 중지"). UTC 자정 이후 직전 간격으로 자동 재개, 사용자는 언제든 수동 읽기 가능.
- 겹침 방지: D1 임대(lease) 행. 실행 시작 시 `lease_until`이 지났을 때만 획득, 끝나면 해제.
- Notion 한도(180회/분, 비 Business): 15분 간격 기준 여유가 크지만, 429면 `Retry-After`만큼 미루고 이번 실행을 끝낸다.

### Codex 검증 항목 (BE-8.4a)
1. Sites 예약 실행 지원 여부·방법·비용(공식 문서 또는 Sites 설정 화면)
2. 안 B일 때 Sites 엔드포인트 서버 간 인증 방법과 보안 검토
3. 기존 앱 사용량 포함 계정 한도: 일일 요청, Cron 실행의 요청 수 포함 여부, CPU(10ms) 실측, 하위 요청 수, D1 일일 읽기·쓰기·저장량
4. Notion 워크스페이스 요금제(180회/분 적용 여부)와 워크스페이스 블록 한도 영향
5. 결과를 "무료 가능 / 무료 가능성 미확인 / 무료 불가"로 표시하고 근거 링크와 날짜를 남긴다. 유료 설정을 켜지 않는다.

## 9. 학습 결과 중복 (N-5)

| 규칙 | 내용 |
|---|---|
| 보존 | 앱 직접 기록과 Notion 기록을 각각 원본대로 보존. 삭제·덮어쓰기 없음 |
| 같은 기록 | `learning_record_links`(앱 기록 ID ↔ Notion 페이지 ID)에 **명시적 연결**이 있을 때만 하나로 표시 |
| 중복 후보 | 연결 없이 같은 날짜·비슷한 제목이면 "중복 후보" 배지. 자동 병합 금지 |
| 사용자 동작 | 후보를 "같은 기록으로 연결" 또는 "다른 기록" 표시. 연결 해제 가능(해제 후 각각 따로 표시) |
| 집계 | 연속 학습·미완료 계산에서 연결된 쌍은 1건. 중복 후보는 각각 세되 "중복 후보 n" 표시 |

## 10. 데이터 보존과 비밀값

- 새 테이블만 추가(append-only migration), 번호는 Task 29·IMPL-01(0005·0006) 다음. 기존 `notion_snapshot`·`notion_read_state`와 Quest 읽기 경로는 유지하고 회귀 테스트한다.
- 연결 해제·대상 제거는 소프트 상태. 가져온 데이터·쓰기 기록은 보존.
- 모든 쓰기는 `notion_write_log`(append-only)에 이전·이후 값과 요청 ID.
- Notion 토큰은 서버 secret만(현재 `NOTION_API_TOKEN`). 안 B의 서버 간 비밀도 양쪽 secret. 화면·로그·문서·클라이언트에 비밀값과 원본 오류 메시지를 남기지 않는다(D-012 유지).

## 11. 사용자 설정 절차 (Notion에서 직접, 한 번에)

1. Notion 개발자 포털(app.notion.com/developers/connections)에서 Sites가 쓰는 기존 internal connection을 연다. 새 연결을 만들지 않는다.
2. **기능**: Read content는 유지. 쓰기를 승인할 때만 **Update content**를 켠다. Insert content는 켜지 않는다. (기능은 연결 전체에 적용되므로, 대상·속성 제한은 앱이 강제한다.)
3. **대상 공유**: 연결할 DB·페이지에서 ••• → 연결(Connections) → 이 연결 추가. 페이지에 추가하면 **하위 페이지까지** 접근된다는 점을 확인하고, 필요한 범위만 추가한다.
4. **ID**: DB 설정 → Manage data sources → Copy data source ID. ID는 채팅·문서·Git에 붙이지 않고 Sites 환경 설정이나 앱 설정 화면(구현 후)으로만 넘긴다.
5. 쓰기 검증용 **테스트 페이지 또는 테스트 DB** 하나를 만들어 같은 방식으로 공유한다.

## 12. 사용자 확인 질문 — 한 번에

| # | 질문 | 권장 답 | 필요한 이유 | 답이 없을 때 보류되는 작업 |
|---|---|---|---|---|
| Q1 | Quest ID 14 → 빨대 사업화, Quest ID 8 → Lam 온보딩, Quest ID 20 → 연결 안 함이 맞나요? | 맞음(9/27 제목 기준) | 항목·프로젝트 연결은 추정 금지 | BE-8.1의 Quest 항목 연결(대상 등록·읽기 확인은 진행) |
| Q2 | Quest DB 외에 연결할 DB·페이지가 있나요? (Lam 학습 기록, 포닥 지원, 그린카드 등) | 우선 Quest DB만. 필요한 대상만 §11 절차로 공유 | 대상은 사용자 선택·공유가 전제 | 다른 대상의 읽기 확인과 화면 표시 |
| Q3 | Quest DB 쓰기를 허용할까요? 허용 속성은? | 허용하되 **Next Quest만 먼저**. Status는 Q4 뒤 | Update content 추가는 외부 권한 변경 | BE-8.3 실제 쓰기(모의 테스트는 진행) |
| Q4 | Status 전체 선택지와 앱 상태 대응은? | Notion 화면에서 선택지 목록을 알려 주세요. 대응은 Claude가 초안 작성 | 선택지 추정 금지 | Status 쓰기 |
| Q5 | 쓰기 검증용 테스트 페이지·DB를 만들어 공유해 줄 수 있나요? | 예, 실제 데이터와 분리 | 첫 실제 쓰기를 실데이터에 하지 않기 위해 | BE-8.3 실쓰기 검증 |
| Q6 | 정기 읽기 실행 구성(안 A/B)과 결과 승인 | Codex 검증 결과(무료 가능 확인 시)에 따라 승인 | 외부 구성(별도 Worker·Cron 등록)은 승인 필요 | BE-8.4b 배포·Cron 등록 |

앱 실행 예정일을 Notion에 쓰려면 Notion에 날짜 속성을 새로 만들어야 하는데, 권장은 **만들지 않음(앱 전용 유지)**이라 질문에서 뺐다.

## 13. 남은 미확인 (설계는 진행, 구현 착수 시 확인)

| 항목 | 담당 |
|---|---|
| Sites 예약 실행 지원·비용, 외부 Worker의 Sites 접근 방식 | Codex(BE-8.4a) |
| Cron 실행의 일일 요청 수 포함 여부, 실제 CPU 사용량 | Codex(BE-8.4a) |
| 현재 Quest DB 공유·스키마 상태(9/27 이후) | Codex(BE-8.1, 사용자 승인된 읽기) |
| Notion 워크스페이스 요금제(요청 한도 구간) | 사용자/Codex |
| Status 선택지 전체 | 사용자(Q4) |
