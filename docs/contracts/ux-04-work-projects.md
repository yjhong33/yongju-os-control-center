# UX-04 업무 프로젝트 — 화면·백엔드 계약

이 문서는 Claude UX-04와 Codex API의 단일 공유 계약이다. 기준 소스는 `origin/codex/mobile-deploy` 5b7ad7b에서 시작한 독립 통합 브랜치다. Claude의 UX-04 화면은 `claude/UX-04-work-projects` commit `d921652`를 검토해 필요한 파일만 가져왔다. 해당 Claude 브랜치의 당시 계약은 UX-03 API가 아직 배포되지 않아 404와 브라우저 모의를 전제로 했지만, 이 통합본은 실제 구현된 아래 API가 기준이다. 통합·최종 검증·배포 담당은 Codex다.

## 사용자 범위와 프로젝트 연결

모든 API는 검증된 사이트 세션에서 사용자 ID를 얻는다. 요청의 `userId`, 제목, Gmail label 이름만으로 소유권·대응을 만들지 않는다. SQL 조회·수정은 세션 소유자 조건을 사용하고 개인 응답은 `private, no-store`다.

`GET /api/project-modules`는 기존 module link와 patent workspace profile을 합쳐 현재 사용자 연결 목록을 반환한다. `PUT /api/project-modules/:projectId`는 `{expectedVersion, module}`을 받으며 `module`은 `lam`, `yongju-os`, `patent` 중 하나다. `DELETE`는 `{expectedVersion}`으로 해당 연결만 해제한다. 첫 연결은 `expectedVersion:null`, 이후 변경은 현재 version을 보내는 CAS다. 오래된 버전은 `409 version_conflict`, 같은 workspace가 이미 연결되면 `409 module_already_linked`, 사용자에게 속하지 않는 프로젝트는 `404 project_not_found`다. 기존 브라우저 선택은 사용자 확인 전까지 서버 연결로 간주하지 않는다. Lam과 특허는 업무 workspace, YONGJU OS 개발은 개발 기록 공간이다.

기존 migration 0017/0018은 UX-03 개인 미커밋 초안에서 가져온 것으로, 공유 `origin/codex/mobile-deploy`에는 없었다. 이 worktree에서는 두 파일을 보존하고 0019/0020을 append했다. 원격 시험 D1의 실제 적용 이력·백업·격리 복원은 아직 증거가 없으므로 이 문서만으로 원격 적용 완료를 뜻하지 않는다.

## Gmail 연결·선택 라벨

Gmail은 사이트 로그인 및 Calendar OAuth와 별도다. OAuth는 `gmail.readonly`만 요청하고 state·PKCE·redirect URI·메일 계정 일치를 확인하며 refresh token은 서버 암호화 저장한다. Gmail 계정과 사이트 사용자 이메일이 다르거나 scope가 부족하면 연결·가져오기를 거부한다. 전송·삭제·읽음 상태 변경·라벨 변경 API는 없다.

| 경로 | 계약 |
|---|---|
| `GET /api/gmail/status` | 연결 상태, 설정 여부, 필요한 scope, 안전한 오류 코드. `lastAttemptAt`(마지막 시도), `lastSuccessAt`(마지막 성공), `nextAllowedAt`, `syncInProgress`, `syncFailure`, `historyLabels[]`를 반환한다. 시도 시각을 성공 시각으로 표시하지 않는다. 토큰 없음. |
| `GET /api/gmail/connect`, `GET /api/gmail/callback` | 같은 사이트 전용 OAuth 시작/응답. 로그인 세션을 대신하지 않음. |
| `GET /api/gmail/labels` | 연결된 Gmail의 사용자 라벨만 `{id,name,messagesTotal}`로 반환. 시스템 라벨 제외. |
| `GET /api/gmail/bindings` | 사용자가 선택한 label ID/name, 프로젝트 ID, category, active, version. |
| `PUT /api/gmail/bindings/:labelId` | `{projectId,category,expectedVersion}`으로 명시 연결. category: `lam_onboarding`, `lam_study`, `patent`, `general_requests`. 제목/라벨명 자동 연결 금지. |
| `DELETE /api/gmail/bindings/:labelId` | `{expectedVersion}`으로 비활성화. 가져온 자료·관계는 보존. |
| `POST /api/gmail/sync-label` | `{labelId}`. 선택된 라벨에 한해 과거 페이지를 한 번에 최대 20개씩 보충한다. 페이지 token은 메시지·수업 저장이 완료된 뒤 전진하고, 끝에 도달하면 `history_complete`다. `gmail_sync_controls`의 최근 갱신 시각과는 별도다. |
| `POST /api/gmail/sync-recent` | 빈 본문. 활성화된 사용자 선택 label binding만 최근 페이지(라벨당 최대 20개, 요청당 최대 5개 라벨)를 확인한다. 사용자·연결 generation 단위의 D1 lease 및 5분 cooldown이 여러 탭·기기 호출을 제한한다. 최근 조회는 과거 cursor를 되감지 않고, 과거 cursor가 없을 때만 다음 페이지 token을 초기화한다. 실행 중/간격 제한은 HTTP 200의 `state: in_progress|throttled`와 `nextAllowedAt`; 성공은 `source: google_remote`, `imported`, `duplicates`, `skipped`, `checkedLabels`; 테스트 주입은 `source: mock`이다. 앱이 닫힌 동안 수집하지 않는다. |
| `GET /api/gmail/project-messages?projectId=…&limit=…&before=…` | 소유 프로젝트의 메시지 목록. 커서는 받은 시각+message ID이며 다음 페이지용 `nextBefore` 반환. |
| `GET /api/gmail/project-messages/:messageId` | 선택된 메시지의 안전한 텍스트·원문 링크·첨부 메타데이터. |
| `POST /api/gmail/project-messages/:messageId/attachments/:attachmentId/import` | 사용자가 명시 선택한 허용 파일만 최대 512 KiB까지 암호화 저장. |
| `GET /api/gmail/attachments/:id` | 세션·소유권 검증 뒤 첨부 파일로 다운로드(`no-store`, `nosniff`). |

메일 HTML은 inert text로 바뀌며 스크립트·외부 이미지·리소스는 실행/로드하지 않는다. Study/Daily 파서는 알려진 수업 형식에만 적용한다. 일반 요청·특허 메일도 지정된 사용자 라벨에서 읽을 수 있지만, 요청 의미·특허 사실·기한을 자동 해석하지 않는다. API 응답의 `source: google_remote`는 해당 앱 요청이 실제 Gmail에 성공했을 때만 사용할 수 있다. 이 코드의 모의 테스트는 실제 Gmail 연결 증거가 아니다. 사용자 Gmail OAuth client/secret/동의가 없으면 status는 미연결/설정 필요로 남는다.

현재 foreground 갱신은 로그인된 앱의 visible 페이지에서 진입·복귀·5분 tick에 상태를 확인하고 `nextAllowedAt` 이후에만 `sync-recent`를 요청한다. hidden 탭은 interval을 멈춘다. 429·403·네트워크 실패에는 제한된 backoff를 적용하고 기존 자료를 유지한다. 최근 확인과 과거 페이지 보충은 별도 API·상태다. 같은 Gmail message가 Study와 Daily 양쪽에서 발견되면 자료와 Lam 수업은 하나만 유지하고 `gmail_project_message_labels`에 라벨 출처 관계를 각각 보존한다. 홈 주간 도착은 Gmail `internalDate`에서 온 원본 `received_at`을 쓰며, 수집 시각으로 갱신하지 않는다.

`GET /api/gmail/lessons`의 lesson은 기존 저장 수업의 `lessonDate`(메일에 적힌 수업 날짜)를 제공한다. Calendar Lam 학습 표시는 이 날짜를 사용하고 메일 수신일·사용자 학습일과 혼합하지 않는다. Calendar 목표 날짜 원장은 유지하지만 기본 Google/Lam 표시에서 목표 필터와 목표 일정을 노출하지 않는다.

## 원문 메일에서 프로젝트 할 일

`GET /api/project-mail-actions?projectId=…`는 해당 프로젝트의 후보/할 일과 원문 제목·링크·근거·기한 확실성·상태·version을 제공한다. `POST /api/project-mail-actions` 본문은 `{projectId,messageId,actions:[{actionKey,title,evidenceExcerpt,dueOn?,dueState,dueEvidence?}]}`다. 각 근거 인용은 서버 저장된 원문 텍스트와 일치해야 한다. 동일 `(user,message,actionKey)` 재전송은 기존 행을 돌려주고 done 상태를 덮지 않는다. 날짜 없는/불확실 날짜는 기한 없이 저장한다.

`PATCH /api/project-mail-actions/:id`는 `expectedVersion`을 받는다. 후보 편집은 `state:"candidate"`, `title`, `evidenceExcerpt`, `dueState`, 선택 `dueOn`/`dueEvidence`를 보낼 수 있으며 근거는 저장된 원문과 다시 대조된다. 날짜가 미확정이면 `dueState:"uncertain"`과 원문 인용만 저장하고 due 값은 만들지 않는다. `candidate → open`에는 `{state:"open",confirmed:true}`가 필요하며 기존 `project_steps`에 할 일 하나를 원자적으로 만들고 action에 `projectStepId`를 연결한다. `candidate → cancelled`는 후보 제외(할 일 생성 없음), `cancelled`이며 step ID가 없는 후보는 `state:"candidate"`로 복원할 수 있다. 수락된 할 일은 `open → done`, `open → cancelled`로 완료/취소하고, 취소 step은 삭제 없이 복원한다. version 충돌은 `409 version_conflict`다. 외부 결제·회신·제출·예약은 하지 않는다. 규칙으로 확인할 수 없는 메일은 사용자가 구조화하거나 기존 외부 에이전트의 결과를 검토해 제출해야 하며, 신규 생성형 AI 호출은 없다.

## Lam·특허 프로젝트 화면

공통 `ProjectWorkspace`는 프로젝트 ID로 `lam`, `patent`, `yongju-os` workspace 구성을 선택한다. Lam 화면은 기존 lesson parser, Lam journal 및 자료함 관계를 재사용한다. 받은 시각·수업일·실제 학습일과 수업 정답·사용자 답안을 분리한다. 특허 화면은 현재 실제로 수집한 메일·자료와 사용자가 등록한 프로그램만 표시하며 확인되지 않은 특허번호, 자격, 공고, 기한을 만들지 않는다. 2026 자료는 참고 자료이며 2027 공고로 표시하지 않는다. IP디딤돌과 창업성장기술개발 디딤돌은 별개로 취급한다.

프로그램 API는 `GET/POST /api/project-programs`, `PATCH /api/project-programs/:id`, `GET /api/project-programs/alerts`, `PATCH /api/project-programs/alerts/:id`, `GET/PUT /api/project-programs/reminders`다. Source URL은 프로그램 생성 본문의 `sourceUrl`로 저장된다. 새 프로그램은 `unverified`; 날짜는 두 날짜가 유효하고 순서가 맞으며 사용자가 `datesConfirmed:true`를 보낸 경우에만 확정된다. 공식 HTTPS source 허용 host는 `k-startup.go.kr`, `bizinfo.go.kr`, `mss.go.kr`, `kised.or.kr`와 `www` host다. 추적기능은 저장된 URL만 읽으며 redirect 거부, 5초 timeout, 1 MiB 제한, 최대 3회 실패 후 pause한다. 변경은 원문 링크 알림만 만들고 공고 의미나 자격을 단정하지 않는다.

프로젝트 `PATCH /api/projects/:id`는 기존 title/CAS contract를 재사용한다. `{expectedVersion, archived:true}`는 프로젝트를 soft archive한다(`archived_at`만 설정하고 `version` 갱신). 응답·다른 테이블의 관계를 지우지 않는다. Gmail binding은 비활성화해 이후 신규 수집에서 제외한다. 프로젝트 목록·홈·검색·새 연결·새 자료/학습/할 일 추가에서는 archived 프로젝트를 제외한다. 기존 상세·원장 읽기와 `archived:false` 복원은 owner 및 version 검사 뒤 가능하다. 오래된 클라이언트의 새 쓰기는 `409 project_archived` 또는 소유 범위의 `404 project_not_found`로 거절한다. 영구 삭제와 외부 Gmail/Notion/Calendar 변경은 없다.

홈의 `이번 주 도착`은 Asia/Seoul 월요일 00:00부터 다음 월요일 00:00 직전까지다. Gmail 자료는 원본 수신 시각, 직접 저장 자료는 실제 저장/생성 시각을 사용한다. 오래된 메일을 이번 주에 수집해도 이번 주 도착으로 바뀌지 않는다. 메모는 `createdAt`, 메일은 `receivedAt` 의미를 사용한다.

## 오류 및 빈 상태

| HTTP | 코드 예 | 처리 |
|---:|---|---|
| 401 | `unauthenticated`, `gmail_auth_expired` | 사이트 로그인 또는 Gmail 재연결. 작성 중 입력 보존. |
| 403 | `gmail_permission_error`, `gmail_scope_insufficient`, `gmail_account_mismatch`, `origin_rejected` | 권한/계정/요청 출처 오류로 표시하고 데이터를 가져오지 않음. |
| 404 | `project_not_found`, `not_found`, `gmail_source_missing` | 현재 소유 범위에 대상이 없음. |
| 409 | `version_conflict`, `module_already_linked`, `gmail_not_connected`, `project_link_required`, `duplicate_action_conflict` | 최신 서버 상태를 다시 읽도록 안내. 덮어쓰기 금지. |
| 409 | `project_archived`, `gmail_refresh_label_limit` | 프로젝트는 복원·활성 프로젝트 선택을 안내. 연결 가능한 활성 Gmail label이 5개를 넘으면 허용 범위를 늘리지 않고 설정에서 라벨을 선택 해제하도록 안내. |
| 200 | `state: in_progress`, `state: throttled`, `history_more`, `history_complete` | 오류가 아니다. Gmail 최근 갱신은 `nextAllowedAt`까지 기다리고, 과거 자료 보충은 `moreAvailable`에 따라 페이지 단위로 이어간다. |
| 413 | `gmail_attachment_too_large` | 저장하지 않고 Gmail 원문 링크 유지. |
| 422 | `invalid_contract`, `evidence_mismatch`, `confirmation_required`, `invalid_transition` | 근거·요청 내용을 수정해 재시도. 입력 보존. |
| 429 | `gmail_rate_limited` | 즉시 반복하지 않고 나중에 수동 재시도. |
| 503 | `gmail_not_configured`, `storage_unavailable`, `gmail_unavailable` | 설정 또는 저장소 오류; 성공으로 표시하지 않음. |

정상 빈 결과는 `200`과 빈 `items`/`labels`를 반환하며 `not_connected`, `no_selected_labels`, `empty` 등 상태와 구분한다. `mock`은 로컬 검증만 뜻한다. Gmail status 및 사이트 DB 조회는 `site_db`; 외부 Gmail 요청은 production runtime이 실제 전송 경로임을 주입한 경우에만 `google_remote`다. 주간 source-check cron은 저장된 공식 URL 변경을 확인하고, 매일 cron은 확인된 마감 이벤트만 만든다. 예약 코드 테스트의 source는 `mock`; Worker cron 경로는 실제 실행 결과가 기록됐을 때만 `scheduled_remote`로 보고한다. 배포로 trigger가 등록되어도 최초 성공 실행 전까지는 실행 검증 대기다.

## UX-08 확정 backend 계약 (2026-10-21)

기준 `7c2d717`, Codex 작업 브랜치 `codex/ux-08-backend`, worktree `.sites-runtime/ux-08-backend`. Claude 화면은 수정하지 않는다. 기존 프로젝트 이름/CAS·pin·날짜·module link·Gmail mail/action·첨부·Notion 관계 API는 유지한다. 홈 요약 제거는 원장 삭제가 아니다.

### Lam 진행 상황 확인

기존 온보딩은 `lib/projects/lam-onboarding-snapshot.mjs`의 **2026-10-20 정적 메일 조사**다. Gmail 자동 snapshot이나 사용자 완료 원장이 아니다. 각 항목에 명시적인 `sourceId`를 추가했다(원문 Gmail ID + 고정 의미 키). 순서·제목을 ID로 쓰지 않는다. 서버는 title/date/due/certainty/status/source/url의 canonical revision SHA-256을 계산한다. 원문 조사의 중요한 내용이 바뀌면 기존 확인을 삭제하지 않고 `reviewed:false, needsReview:true`로 반환한다. 인용된 과거 메일에서 요청을 자동 생성하거나 기존 done/cancelled를 되돌리지 않는다. `certainty`는 날짜 근거이며 확인 저장으로 변경하지 않는다.

- `GET /api/lam-onboarding?projectId=<id>` → `{ok, items:[{...기존항목,sourceId,sourceRevision,reviewed,reviewedAt,needsReview,version}],source:"dated_mail_survey",automaticallyRefreshed:false}`.
- `PUT /api/lam-onboarding/:sourceId` → `{projectId,sourceRevision,reviewed:boolean,expectedVersion:number}`. 최초 version 0, 이후 응답 version 사용. 응답 `{ok,item,externalWrites:0}`. 확인 취소는 같은 경로 reviewed=false. 이 의미는 **내용 검토**이며 할 일·날짜·고용·결제 완료가 아니다.
- 사이트 세션의 owner + 실제 `lam` module에 연결된 활성 project ID를 검증한다. 다른 계정/미연결/보관 프로젝트는 404 project_not_found. 잘못된 body는 400 invalid_contract, 오래된 source revision은 409 source_revision_conflict, 동시 변경은 409 version_conflict, 로그인 없음401, cross-origin403, 저장소503. 실패 시 성공으로 표시하지 않는다.
- 신규 append-only `0022_ux_08_lam_reviews.sql` 하나만 추가한다. 원문·학습·메일·메모·할 일 테이블은 수정하지 않는다. 기존 API의 요청 후보 수락/완료는 기존 업무 의미로 보존하며 이 읽음 확인 API와 별개다.

### Claude 연결 지점

진행 상황의 각 행을 위 GET item.sourceId로 렌더링하고 확인/취소 버튼은 PUT 뒤 응답 또는 GET으로 다시 읽는다. module projectId가 없으면 임의 프로젝트를 만들거나 title로 연결하지 않는다. 요청 후보와 온보딩 관련 메일은 기존 `project-mail-actions`, `gmail/project-messages` API를 재사용한다. 설정의 고급 module 관리에는 기존 `/api/project-modules`를 재사용한다.

Lam Calendar 연결은 기존 `GET /api/gmail/lessons` 원장을 그대로 쓴다. 각 행은 `messageId`로 중복을 제거한 `libraryId`, `lessonId`(같은 ID), `lessonHref`(`/projects?id=...&pt=learning&lesson=...`), `projectId`, `lessonDate`, `dayNumber`, `topic`, `receivedAt/receivedOn`을 반환한다. 수업일이 없는 수업에 수신일을 대신 넣지 않는다. 사용자 학습 완료일은 기존 Lam journal/insight link를 사용하고 수신일·수업일과 별개다. UI는 기존 `yongju-gmail-refresh` 이벤트에서 같은 lessons/library/lam 데이터를 다시 읽고 새 timer를 만들지 않는다.
