# UX-18 Gmail·LAM 계약

기존 `/api/gmail/labels`, `bindings`, `bindings/:labelId` PUT/DELETE, `sync-label`, `sync-recent`, `project-messages` 및 `/api/project-mail-actions`를 재사용한다. labelId는 Gmail 사용자 라벨 ID이며 프로젝트와 카테고리는 PUT의 기존 계약, expectedVersion CAS를 따른다. 시스템 라벨은 기존 schema/읽기 경계상 선택 대상으로 확대하지 않는다. label 해제는 이후 수집만 중단하며 저장 메일·첨부·학습·일정을 보존한다. label 삭제·권한 만료 시 DELETE 자체는 로컬 연결을 해제할 수 있다.

기존 정책은 user/message 당 프로젝트 하나다. 타 프로젝트 연결은 `already_linked_elsewhere`로 유지하며 임의 이동·복제·삭제하지 않는다. 본문은 inert text, 첨부는 기존 허용 MIME/크기·명시 가져오기 계약 유지. 20건 cursor 점진 수집과 5분 refresh lease/backoff를 재사용한다.

LAM 아침 다이어리는 메일 전체를 learning_sheet로 만들지 않는다. 명시된 LAM 섹션별 library_items를 만들며 source_ref는 실제 원문 message ID URL, dedupe_key는 `gmail-section:<messageId>:<sectionKey>`이다. summary에 version/sourceMessageId/sourceThreadId/sectionKey/lessonDate/dayNumber/sourceHeading를 JSON으로 보존한다. gmail_imports의 user/message unique 제약은 수정하지 않는다. `/lessons`는 기존 독립 메일과 섹션 원장을 합쳐 반환한다. receivedOn과 lessonDate는 별도이며 날짜가 없으면 null. 기존 수업·보강·답변·완료 기록을 수정하지 않는다.

규칙 일정은 project_mail_actions 및 project_steps를 재사용하며 `createdBy=agent_assisted`, 앱 표시 출처는 “메일에서 자동 추가”. 원문에 명확한 ISO 날짜+마감 표현이 있는 경우만 open step으로 자동 반영한다. 불확실·변경/취소는 candidate. 시간 일정은 기존 date-only 모델에서 임의 시각을 버려 확정하지 않는다. thread의 동일 actionKey는 재발송 중복을 억제하고 기존 사용자 수정·취소를 덮어쓰지 않는다. 외부 Calendar 쓰기 없음.

상태·실패: 빈 labels는 연결 없음과 구분하며 `gmail_label_missing`, `gmail_auth_expired`, `version_conflict`, 일부 수집 성공과 실패를 표시한다. 실제 Cron 실행 여부는 별도 운영 증거를 따른다.

2026-10-23 후속: 통합 메일 제목은 `[용주 아침 다이어리]`와 `Daily 브리핑`을 함께 인식한다(NFKC 정규화·괄호/공백 차이 허용). 제목만으로 learning_sheet를 만들지 않으며, 메일 본문에서 명시된 Lam Day 섹션 경계를 확인한다. 무관한 브리핑 섹션은 저장하지 않는다. 제목·섹션의 ISO/점표기/한국식 전체 날짜만 검증해 사용하며 수신일로 학습일을 대체하지 않는다. 섹션 키는 message ID·Day·학습일·주제 기반이라 같은 message ID의 제목 변경에도 안정적이다. 독립 학습 메일 parser도 유지한다.

Gmail transport는 원문·응답 body·token을 노출하지 않고 `gmail_timeout`, `gmail_network_error`, `gmail_redirect_rejected`, `gmail_invalid_response`, `gmail_http_<status>`, 인증·권한 및 토큰 복호화 오류를 안전한 코드로 반환한다. sync control은 기존 exponential backoff에 코드를 저장하고 대기 중에는 Gmail 요청을 다시 보내지 않는다. 토큰 복호화 실패는 server key 미설정과 구분한다. Settings에서 인증·권한 오류가 확인될 때만 사용자가 누르는 `Reconnect Gmail (read-only)`를 제공한다. Gmail read-only scope는 바꾸지 않는다.

## 실형식 확장·검증
본문 교안이 있는 h1/h2 LAM Day 구역은 다음 일반 다이어리·시장·회고 구역 전까지만 추출한다. 짧은 본문은 `completeness=partial_reference`이며 동일 회차의 본문 교안과 소개 요약이 함께 있으면 교안만 반영한다. 본문이 요약뿐이면 기존 read-only 첨부 경로에서 512KiB 이하 PPTX를 읽고 명시 LAM Day 제목 슬라이드의 텍스트만 추출한다. ZIP은 디스크에 풀지 않고 central directory·entry/expanded-size·deflate output 제한을 검증한다. 회고·복습 및 학습 완료 증거 슬라이드는 학습 완료 기록으로 취급하지 않는다. PPTX 결과는 `attachment_excerpt`, `sourceAttachmentId`, `sourceSlide`를 제공하며 교안 전체로 주장하지 않는다. 첨부의 다른 회차를 당일 수업으로 연결하지 않는다.

`/api/lam-journal` 학습탭도 library summary 출처를 읽어 section/attachment metadata를 반환한다. `receivedAt/receivedOn`은 수신 시점, `lessonDate`는 명시된 학습 날짜다. 첨부 날짜는 슬라이드의 명시 날짜가 우선이며 요약의 동일 Day와 다이어리의 명시 날짜가 대응하는 경우에만 다이어리 날짜를 사용한다. 날짜를 확인하지 못하면 null이다.

`bindings` GET은 `lastSyncAt`(cursor 진행 시점), `importedCount`(해당 label의 저장 메일 수)를 추가한다. owner 전체 성공/실패/attempt/backoff는 기존 status를 함께 사용한다. `project-mail-actions` GET은 `relatedActionId`(같은 thread/actionKey 관계), `sourceLabel`을 파생한다. 시각 정보는 date-only 원장에 확정 일정으로 왜곡하지 않고 확인 후보로 남긴다. 로컬 확정 마감은 되돌릴 수 있는 step/메일 action이며 외부 일정은 작성하지 않는다.

메일 본문/원문 저장 단계 실패는 성공으로 삼키지 않고 sync 실패와 safe phase를 남긴다. 첨부 단독 접근·해석 실패는 `attachmentErrors`/`attachmentWarningCodes`로 구분하며, 이미 저장된 메일과 인라인 LAM 섹션은 보존·저장하고 첨부 원문을 프로젝트 자료함에 남긴다.

legacy `/sync`는 label당5/총10 message(첨부 최대2개/message)로 제한하고 기존 cursor로 이어간다. 독립 학습메일과 섹션의 동일 Day+명시 학습일을 대조하며 본문이 정확히 동일하면 `relatedGmailMessageId`와 `sameBody`로 연결한다. 본문이 다르면 `relationCandidateMessageId`만 제공하며 원본/사용자 답변·완료 기록을 병합하거나 삭제하지 않는다.

## 승인된 Daily/Study 일일 수집
기존 Worker의 기존 `0 15 * * *` UTC trigger(매일 00:00 KST)에만 Gmail/LAM 수집을 추가한다. 새 trigger·유료 리소스·scope는 추가하지 않는다. 수집 대상은 같은 소유자의 active `Daily`와 `Study` binding만이며 Gmail label ID로 읽는다. 제목은 `[용주 아침 다이어리]`, `Daily 브리핑` 및 기존 독립 LAM 학습 메일 파서를 함께 사용한다. 일반 브리핑 전체는 학습으로 저장하지 않는다.

`messages.list`는 label당 최대 20건, `after`/`before` 고정 구간과 Gmail `pageToken`을 이용한다. 초기 구간은 2026-10-02 00:00 KST부터이며, 이전 페이지가 남으면 다음 실행에서도 같은 구간·페이지 토큰을 재개한다. 마지막 페이지가 끝난 뒤에만 watermark를 전진한다. 저장 커서는 기존 `gmail_project_cursors.page_token` 안에 versioned `ux18:` envelope로 저장하고 raw 역사 탐색 token/`complete` 값은 보존한다. 여러 label에 같은 메일이 있으면 기존 owner/message 및 section dedupe·source label 관계를 재사용한다. 전용 D1 schema는 추가하지 않는다.

Owner는 `OIDC_OWNER_SUB`로 제한하고 저장 scope가 `gmail.readonly`인지 확인하며 refresh 뒤 `OIDC_OWNER_EMAIL` profile도 일치해야 한다. run은 기존 `gmail_sync_controls` lease/backoff를 공유한다. Gmail 외부 요청 budget은 Worker Free의 50 subrequest 상한 안에 여유를 두도록 최대 48로 제한한다. 첨부 호출이 그 예산에 닿거나 안전한 첨부 파싱에 실패하면 warning을 기록하고 인라인 섹션·메일 원문을 계속 저장한다. 첨부 전용 교안은 원본 메일 첨부로 보존되고 사용자 상태에는 확인 필요로 표시된다. 각 label의 계속 남은 페이지는 `pending` 상태 및 마지막 attempt/success/imported/duplicate/skipped/warning을 `/api/gmail/bindings`로 제공한다.

수동 전용 `POST /api/gmail/sync-recent`의 `{learningOnly:true}`는 같은 owner의 Daily·Study만 확인한다. Settings의 `Check Daily/Study learning`은 해당 흐름만 실행하며, 기존 `Check new mail`과 앱 실행 중 자동 확인 계약은 유지한다. live Cron 첫 실행 전에는 자동 반영 완료로 간주하지 않는다.
