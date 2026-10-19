# 프로젝트 실행 · 주간 컨셉 · 원문 API

2026-10-19 갱신. Codex backend 변경이며 기존 v2 화면을 재사용한다. migration `0014_project_steps_execution`은 append-only local candidate이고 격리 D1에만 적용·검증했다. 시험/운영 원격 DB 적용과 배포는 하지 않았다. 아래 프로젝트 단계 API/UI 범위는 기존 IMPL-02를 부분 구현한다.

## 프로젝트 실행

기존 life_projects의 ID/status/goal 관계를 유지하고 nullable next_action/planned_on과 pinned(기본 false)를 append한다. nextAction은 최대 2000자/null, plannedOn은 YYYY-MM-DD/null의 **실행 예정일**이며 Due·목표일·기한으로 자동 매핑하지 않는다. title/description/goal은 기존 값이다. 이 API의 version은 기존 updated_at 문자열이며 수정 시 단조 증가시켜 preview를 무효화한다. 기존 version=1 같은 로컬 fixture에도 동작한다.

| Method/endpoint | 요청 | 응답 |
|---|---|---|
| GET /api/projects | 선택 status=active/paused/completed/all | `{ok,items}` |
| GET /api/projects/:id | 없음 | `{ok,item,steps,notionLinks,library}` |
| PATCH /api/projects/:id | `{expectedVersion,status?,title?,description?,goalId?,targetDate?,archived?,nextAction?,plannedOn?,pinned?}` | `{ok,item,notionQueue,dispatched:0}` |
| POST /api/projects/:id/notion-pending | `{expectedVersion,expectedRevision,fields:[status/next_action/planned_on],confirmed:true}` | 기존 Notion enqueue 응답 |
| GET /api/goals/:id | 없음 | owner-scoped `{ok,item}` |
| PATCH /api/goals/:id | `{expectedVersion,title?,description?,domainId?,targetDate?,status?,archived?}` | `{ok,item}`; CAS update/soft archive |
| GET /api/projects/:id/steps | 없음 | `{ok,items,nextStep}` |
| POST /api/projects/:id/steps | `{clientId,title,note?,dueOn?,makeNext?,verification?}` | `201 {ok,item}`; 같은 owner/clientId는 replay |
| PATCH /api/projects/:id/steps/:stepId | `{expectedUpdatedAt,title?,note?,status?,dueOn?,waitReason?,revisitOn?,verification?,evidence?,archived?}` | `{ok,item}` |
| POST /api/projects/:id/steps/:stepId/make-next | `{}` | `{ok,item}`; 같은 batch에서 단일 다음 행동을 교체 |
| POST /api/projects/:id/steps/reorder | `{order:[stepId...]}` | `{ok}`; 활성 단계 전체 순서만 수락 |

item: id,title,status,description,goalId,nextAction,plannedOn,pinned,version. 빈 다음 행동은 null 또는 빈 문자열로 명확히 표시한다. 서버는 pending 값을 현재 소유자 project에서 도출하고 enqueue atomic batch에서 동일 project version을 다시 검사한다. request body의 desired/base/userId/permission/URL/mock mode는 받지 않는다. 저장 자체는 외부 쓰기를 하지 않는다. pending 생성 실패해도 앱 수정은 보존되고 현재 version/repositoryVersion으로 사용자가 다시 적재할 수 있다. B는 마지막 Notion 확인값으로 별도 보존된다. 수동 읽기는 비교만 보고한다. 명시적 conflict resolve choice=notion과 적용 후 검증만 core를 갱신한다.

### 프로젝트 단계 (IMPL-02 부분 구현)

`0014`는 life_goals.archived_at, life_projects.target_date/archived_at, `project_steps`와 owner/project 복합 FK, owner/client 멱등 인덱스, 부분 고유 인덱스(활성 프로젝트의 `is_next=1` 최대 1개)를 추가한다. 모든 step 조회·수정은 인증 owner와 project ID 범위로 제한한다. project/step은 soft archive만 허용한다. `waiting|blocked`에는 reason과 revisitOn이 필요하고, `done`이면 next 지정이 해제된다. 증거 참조는 같은 owner의 note/library만 허용하며 URL은 `http(s)`만 저장하고 fetch하지 않는다. 새 next step의 제목은 프로젝트 `nextAction`으로 반영된다. 별도의 execution date `plannedOn`, 목표 날짜 `targetDate`, step deadline `dueOn`은 서로 다른 필드다.

오류: 미인증 401, 다른 owner·없는 project/step 404, stale `expectedUpdatedAt` 409 `version_conflict`, 보관 project 수정 409 `project_archived`, 다른 project의 멱등키 재사용 409 `idempotency_conflict`, owner 밖 증거 422 `invalid_relation`, 형식/대기 사유 누락 400 `invalid_contract`, 저장 실패 503. 네트워크 실패·409에서도 브라우저 입력은 보존한다. API는 단계 목록/생성/수정/완료/보관/복원/재정렬을 제공한다. 현재 UI는 단계 목록·추가·다음 행동·진행/완료·대기/막힘·보관, 목표 편집/보관/복원, 프로젝트 이름/설명/목표 관계/목표일/보관/복원을 `/life#projects`에 연결한다. 단계 복원·재정렬 UI, 단계 note·verification·증거 종류 선택 UI, 홈 기한/막힘/최근 활동 집계는 아직 없다.

notionLinks는 기존 **사용자가 확인해 등록한** 링크와 page ID 기반 originalUrl만 반환한다. 이름 일치로 만들지 않는다. 미연결은 빈 배열. library는 저장된 project_id 관계로 최신 50건(보관 여부 포함)을 반환한다. 기존 `/api/library/:id` detail/owner store와 source_ref를 재사용한다. detailUrl(`/library/:id`) 화면은 Claude 연결 전 아직 없다. 서버는 원문 URL을 fetch하지 않는다. 출처는 직접 저장이며 Notion 본문 복제/검색이 아니다.

미인증401, 다른 소유자404, 추가 field/위험한 key/잘못된 날짜400, 경합409 version_conflict, 저장 실패503. mutation은 동일 Origin/cross-site 검사, 최대64KiB JSON, no-store. 인증은 기존 서버 getChatGPTUser 및 Sites trusted gateway 범위다. 외부에 로컬 dev server를 공개하거나 사용자 헤더로 live bypass하지 않는다.

## 주간 컨셉

Asia/Seoul 월요일~일요일, 사용자·weekStart별 1건. 직접 작성 제목(1~200자)·내용(0~10000자). 선택 회고(0~4000자)와 소유 프로젝트 ID 최대10개를 지원한다. Notion 사본을 만들지 않는다. 선택 필드를 생략하면 기존 값을 보존한다. 관계 해제는 active=0으로 보존하며, 다른 사용자 참조는 DB 복합 FK로 거부한다.

| Method/endpoint | 요청 | 응답 |
|---|---|---|
| GET /api/weekly-concepts | 선택 weekStart=YYYY-MM-DD, 기본 이번 주 | `{ok,item:null 또는 기록,weekStart}` |
| GET /api/weekly-concepts?history=1 | 없음 | `{ok,items}` 최신100주 |
| PUT /api/weekly-concepts | `{weekStart,title,body,expectedVersion,projectIds?,retrospective?}` | `{ok,item}` |

최초 expectedVersion=0, 이후 조회한 정수version 사용. item=weekStart/title/body/projectIds/retrospective/version/createdAt/updatedAt. 같은 주 중복·동시 저장은 원자적 CAS로409, 기존 값 보존. 없는 주에 version>0도409. 실패 시 frontend 입력 유지. 이전 주는 별도 기록이고 재시작 후 복원된다. 삭제 endpoint 없음.

## Claude 연결 순서

1. 기존 /life·홈에 nextAction/plannedOn 편집 연결. 일반 저장과 Notion 적용은 별개 버튼/확인이다.
2. 사용자가 Quest 의미와 exact link를 확인→기존 Notion API mapping/link→저장된 project version으로 notion-pending→[확정 Notion API](notion-app-api.md)의 preview/apply. 모든 field B/A/N, source와 verificationBasis 표시.
3. 기존 홈에 주 선택/작성·수정/지난 주 조회 연결. 저장 성공 이후 response version 교체.
4. 기존 library API로 자료 상세 화면 연결, originalUrl 버튼·프로젝트 관련 자료 목록. Lam 점수/답안 재입력 요구하지 않는다. Lam 연결은 기존 자료 원문 링크를 선택적으로 참조하며 답안·점수를 보내지 않는다.

새 UI 파일은 이 backend 묶음에 없다. 실제 사용 화면 완료와 API mock 검증을 구분한다.

## 저장·큐·홈 동작 (최신 구현)

PATCH 저장은 core CAS를 먼저 완료하고, 연결된 프로젝트의 실제 변경 필드로 로컬 pending 적재를 시도한다. `notionQueue.state=queued|retry_required|unlinked|unchanged`를 구분한다. 큐 적재 실패도 사이트 저장 성공을 바꾸지 않는다. 저장된 version과 fields로 notion-pending 재시도하면 된다. 동일 사용자/item/projectVersion/변경 digest는 동일 outbox ID로 재응답하므로 기존 화면의 명시적 큐 버튼과 중복되지 않는다. 저장/큐 어느 쪽도 외부 patch를 호출하지 않는다. 등록·매핑·권한 미확인은 retry_required이고 Due/Paused를 임의 대체하지 않는다.

`POST /api/projects/:id/actions {expectedVersion,action:complete|tomorrow|pin,pinned?:boolean}`. complete는 **프로젝트 전체 상태**를 completed로 변경하며 단계/다음 행동 완료를 뜻하지 않는다. tomorrow는 KST 내일 plannedOn만 변경한다. pin은 pinned만 변경한다. 기존 goal 날짜·Notion Due·Google 일정은 그대로다. frontend는 프로젝트 전체 완료 확인과 단계 완료를 혼동하지 않아야 한다.

## 자료·Lam 원문 왕복

GET /api/library/:id → `{ok,item,original:{url,state:none|unverified,source},project,projectReference:none|linked|unavailable,lamLinks,bodySource:site_saved_copy,externalBodyFetched:false}`. 다른 사용자/없는 ID는 동일404로 정보 유출을 막는다. 외부 URL 접근 가능 여부는 조회하지 않았으므로 unverified다. 프로젝트 href는 실제 기존 `/life#projects`, Lam은 `/lam-journal`이다. `/library/:id` UI 경로는 현재 없고 Claude 연결이 필요하다.

GET /api/lam/:id/insight-links → 소유 자료 원문 링크 목록. POST `{libraryId,confirmed:true}` → 기존 자료의 원문 URL 참조만 등록(동일 쌍 replay), `{ok,libraryId,version:1,answersCopied:false,dispatched:0}`. 점수/답안/본문은 변경·복제하지 않는다. 원문 없는 자료는 unverified_reference, 다른 사용자 관계는 invalid_relation. 새 통찰 원문을 기존 자료함에 캡처한 후 선택적으로 연결한다.

Claude 차이: Weekly source의 capabilities/shape/save에 projectIds·retrospective를 활성화하고, ExecutionPanel은 저장 응답 notionQueue를 표시한다. 기존 수동 큐 버튼은 유지해도 멱등 재응답된다. 화면의 경로와 API ID를 같은 것으로 추정하지 않는다.
