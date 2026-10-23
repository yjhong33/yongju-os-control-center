# UX-18 UI 계약·설계 (Claude frontend)

상태: Ready (2026-10-23). 근거: `TASKS/2026-10-23-ux-18-home-mail-learning.md`, `ux-18-home-projects.md`, backend worktree의 `ux-18-gmail-learning.md`, `ux-18-grants.md`. 서버·스키마·인증 변경 없음. 모델 API 호출 없음.

## 원칙
- 저장은 서버 응답으로만 성공 표시. localStorage/sessionStorage로 설정 저장을 대신하지 않는다(스크롤 위치 등 기존 용도 제외).
- `/api/display-settings` 404(배포 전)·503 `schema_required`(테이블 미적용)는 "적용 대기"로 명확히 표시하고 편집을 막는다. 홈은 기본 순서로 동작.
- 기존 기능(할 일 완료·내일로·프로젝트 완료, 메일 후보·첨부, 지원사업 날짜 확인, 메모 작성)은 유지.
- 앱 UI는 UX-10 정책대로 영어. 지원사업 영역만 사용자 요청에 따라 한국어(`grant-text.ts`, ui-english 예외 등록). 원문 제목·기관명·URL은 그대로.

## 1. 홈
- 섹션 제목 `Next Actions`(대문자). 카드 ⋯ 메뉴에서 Pin 항목과 핀 배지 제거. `pinned` 데이터는 서버에 보존, 홈 정렬에 사용하지 않음.
- 홈의 `Save a material`(LibraryCapture) 진입 제거. `/api/library` POST와 컴포넌트 파일은 유지(다른 진입 추가는 범위 밖).
- 섹션 DOM 순서 = `sectionOrder`. 모바일은 그대로 한 줄. 웹에서도 저장 순서대로 섹션 위치가 바뀐다.
- 프로젝트 카드 순서 = `projectOrder`(설정 준비 시). 설정이 불가하면 기존 긴급도 순서를 쓰고 편집 영역이 이유를 표시.
- 홈 하단 `홈 화면 편집`(접힘): 섹션 순서·프로젝트 순서를 위/아래 버튼으로 조정(키보드·스크린리더 가능, 위치 안내 live region).
  - Save → `PUT {expectedVersion,sectionOrder,projectOrder,projectAppearance}`. projectAppearance는 현재 저장값 전체를 그대로 보냄.
  - Cancel → 편집 전 snapshot으로 되돌림. 실패 시 홈은 저장된 설정을 계속 표시, 초안은 유지하고 다시 시도 가능.
  - 409 `version_conflict` → "다른 곳에서 바뀜/새 프로젝트 추가" 안내 + `Reload latest`(초안 폐기 후 GET).
  - `Reset to default` → 확인 대화 후 `{reset:true,expectedVersion}`. 아이콘·색상 보존.
  - Undo(성공 직후) → 이전 순서와 현재 외형 설정을 최신 version으로 PUT.

## 2. 프로젝트
- 목록: Work/Other/Dev log 구분 제거. 활성 프로젝트 하나의 그리드, `projectOrder` 순서. 보류·완료·보관은 기존 접힘 유지.
- 카드/홈 카드/상세 아이콘: `projectAppearance`의 icon(folder, briefcase, book, flask, target)·color(blue, green, amber, violet, rose). 모듈 연결과 무관. 설정을 못 읽으면 서버와 같은 id hash 기본값으로 표시만 함(저장 아님).
- 상세 헤더 `Edit details`: 설명(기존 `PATCH /api/projects/:id {expectedVersion,description}`, 최대 1500자, 비우면 null)과 아이콘·색 선택(`PUT /api/display-settings`). 설명과 외형은 별도 저장 버튼·별도 오류.
- 카드 설명은 사용자 description 우선, 없을 때만 모듈 요약.

## 3. 프로젝트 Mail Library 라벨
- 기존 API: `GET /api/gmail/labels`(사용자 라벨 id·name), `GET /api/gmail/bindings`, `PUT /api/gmail/bindings/:labelId {projectId,category,expectedVersion}`, `DELETE /api/gmail/bindings/:labelId {expectedVersion}`(백엔드 신규: `{removed,recordsPreserved:true}`), `POST /api/gmail/sync-label {labelId}`.
- 라벨은 이름이 아닌 labelId로 선택·저장. 다른 프로젝트에 묶인 라벨은 "Linked to <project>" 표시, 이동 시 확인 문구.
- 상태: 연결 없음/라벨 없음(빈 목록은 "No user labels in Gmail") 구분, 이전 메일 채우기 상태(not started / more pages / done), 마지막 성공·재시도 대기, 일부 성공(`imported/duplicates/skipped`, `already_linked_elsewhere`는 "already in another project — left there").
- 해제: 확인 대화 "Stops collecting new mail from this label. Saved mail, attachments, lessons and schedules stay." 성공 뒤 같은 문구 + Undo(동일 라벨 재연결 PUT, expectedVersion = 응답 후 재조회 값).
- 메일 목록: 기존 20건 cursor `Load older mail`, 원문 Gmail 링크, 첨부 512KB 경계, 오류 코드 문구 유지.

## 4. 메일 일정 (일정 탭)
- `GET /api/project-mail-actions?projectId=`의 `createdBy`, `dueState`, `dueOn`, `dueEvidence`, `state`, `projectStepId`, `originalUrl` 사용.
- `From mail` 섹션: 
  - Clear date: `createdBy=agent_assisted` 그리고 state open/done → "Auto-added from mail" 배지, 근거 인용, `Original` 링크, `Exclude`(→cancelled), 제외 후 `Undo`(→open). 날짜 변경은 연결된 할 일(step PATCH `dueOn`) — 사용자가 바꾼 값은 서버가 재수집 때 덮어쓰지 않음.
  - Needs checking: state candidate & dueState uncertain → 근거·출처, `Set date`(기존 candidate 편집: 확정 날짜는 인용에 같은 ISO 날짜가 있을 때만), `Add as task`, `Dismiss`, Undo.
  - Excluded: cancelled → `Restore`.
- 외부 Calendar 쓰기 없음 문구 유지.

## 5. 지원사업 (한국어)
- `GET /api/project-programs/unified?projectId=` 한 목록. `category=tracking`(현재 추적)과 `reference`(과거 참고)를 나눠 표시. 404(배포 전)면 기존 `/api/project-programs` 목록 + 정적 snapshot으로 폴백하며 "통합 목록 준비 중" 안내.
- 항목: 원문 제목, `displayStatus`, `sourceLabel`, 연도, 신청 기간, 출처 링크 전체(`sources[].url`), 자격·서류. 날짜 확인 저장은 `manualRecordId`가 있을 때만 해당 manual record.version으로 PATCH.
- 추적 상태: `tracking.displayLabel`, 마지막 성공 시각, `Notion에서 새로고침`(기존 `/notion` POST). expired/error/미연결은 "사업 없음"이 아님을 안내.
- 기존 알림·출처 갱신·공고 추가는 한국어로 유지.

## 6. 메모 삭제(보관)
- 메모 탭 각 메모에 `Delete note` 버튼(보관). `PATCH /api/life/journal/:id {archived:true}`; 성공 후 "Moved to Archive. You can restore it." + Undo(`{archived:false}`), 목록·개수 재조회(`yongju-private-refresh`). 실패는 메모를 그대로 둠.

## 7. LAM 학습
- `/api/lam-journal` 수업 항목에 선택 필드 `sourceKind`('morning_diary_lam_section'), `sourceHeading`, `sectionKey`가 오면 "From morning diary · <heading>" 표시. 없으면 표시 안 함(추정 금지).
- Coverage 줄: 저장된 수업 Day 번호 범위, 빠진 Day 목록, 날짜 없는 수업 수. 학습 기록 유무와 구분.
- Backend 인계: `/api/lam-journal` lessons/unlinked에 위 3필드 전달 필요(현재 `/api/gmail/lessons`에만 있음).

## 검증
- `tests/ux18-ui.browser.mjs`: 빌드된 Worker + 격리 D1 + 합성 데이터, 1440/390. display-settings·unified는 backend 브랜치 미통합 시 Playwright route로 계약 형태 응답(테스트 안에서만, 화면에 실데이터로 표시하지 않음). 
- `tsc --noEmit`, `pnpm lint`, `node --test tests/ui-english.test.mjs`.

## Codex 최종 통합 보강
- Claude 소스 0439d18 직접 통합. Claude 세션 사용량 제한 이후 최종 회귀는 Codex 담당.
- 프로젝트 변경/전면 복귀 시 설정 재조회, 동시 GET 합치기, 저장 중 늦은 GET 차단.
- 설정 로딩 후 미편집 아이콘 초안 동기화, 조회 실패 성공 표시 제거.
- 메모 보관/Undo projectId atomic 격리, LAM 발췌/짧은 참고 표시.
