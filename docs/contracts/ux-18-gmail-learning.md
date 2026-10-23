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

메일 저장 후 학습/일정 추출이 실패하면 성공·중복으로 삼키지 않고 sync 실패로 반환한다. cursor를 진행하지 않으며 이미 저장한 원문은 보존하고 다음 재시도에서 추출한다. Gmail 주기 Cron은 현재 설정되지 않았고 기존 화면 방문 시 5분 제한 refresh만 실행한다. 새 자동화는 추가하지 않았다.

legacy `/sync`는 label당5/총10 message(첨부 최대2개/message)로 제한하고 기존 cursor로 이어간다. 독립 학습메일과 섹션의 동일 Day+명시 학습일을 대조하며 본문이 정확히 동일하면 `relatedGmailMessageId`와 `sameBody`로 연결한다. 본문이 다르면 `relationCandidateMessageId`만 제공하며 원본/사용자 답변·완료 기록을 병합하거나 삭제하지 않는다.
