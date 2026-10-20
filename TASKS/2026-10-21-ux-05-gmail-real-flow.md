# TASK — UX-05 Gmail 실제 연결과 업무 흐름

## 상태

- 상태: Partial — UX-04 화면 런타임 오류·메일 원문 연결 수정과 로컬 통합 검증 완료; Gmail 전용 OAuth 설정·본인 동의·실제 수집 대기
- 담당: Codex backend·연동·통합·배포
- 기준: `origin/codex/mobile-deploy` `6b9b6bfe36666bfb2e27b0c940d743dd4b3cf181`
- 브랜치/worktree: `codex/ux-05-gmail-real-flow`, `.sites-runtime/ux-05-gmail-real-flow`

## 1. 목표

기존 UX-03·UX-04의 Gmail OAuth, 사용자 선택 라벨, 1페이지 제한 수집·커서·중복 방지, Lam 수업과 메일 요청 흐름을 같은 비공개 시험 Worker에서 실제 Gmail 읽기까지 연결한다.

## 2. 배경과 현재 상태

- D1 사전검사는 GitHub Actions run `39453847842`에서 성공했고 source `6426f4eebdd46742c4d756d3545d416d20414b2f`가 Worker `1a941f74-271c-40be-a60d-7de82d9cbb8a`에 배포됐다. 기존 전체 검증 398/398은 해당 소스 증거로 재사용한다.
- Cloudflare Worker의 설정 이름만 확인한 결과 Gmail 전용 `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_TOKEN_KEY`, `GMAIL_REDIRECT_URI`는 없다. 기존 로그인·Calendar 자격 증명은 유지한다.
- 배포 `/projects?id=…`에서 `ReferenceError: module is not defined`가 관찰됐다. 원인은 `ProjectDetail`의 `open={!module}` 렌더 표현식이며 `screenModule`을 써야 한다.
- user-selected label API는 이전에 한 번에 50개를 읽었다. 명시된 첫 수집 상한에 맞춰 서버가 페이지당 20개 이하로 제한한다.
- Worker Cron은 공식 프로그램 출처 확인과 확인된 마감 알림을 실행하며 Gmail sync는 포함하지 않는다.

## 3. 설계 검토

- 판정: Pass. 기존 API·D1 원장·Workspace UI를 재사용한다. 서버가 label page size를 20으로 제한해 UI 요청값이나 transport 기본값이 상한을 우회하지 않게 한다. opaque next-page cursor는 페이지 전부가 저장된 뒤에만 전진한다.
- 복수 요구 메일 해석은 기존 근거 대조 후보·수동 수락 흐름에 한정한다. 새 생성형 AI 호출, 메일 수정, 읽음/라벨 변경, 발송, 외부 결제·회신·제출은 제외한다.
- 실제 Gmail 수집은 별도 OAuth Web client, 서버 secret 4종 및 계정 소유자의 `gmail.readonly` 동의가 준비된 후에만 한다. mock test는 실제 연결 증거가 아니다.
- Google `gmail.readonly`는 Restricted scope다. 테스트 모드 External audience는 refresh authorization이 7일 만료될 수 있고, 공개 운영을 위해서는 Google 검증·정책 요건 검토가 필요하다.

## 4. 완료조건

- [x] `/projects?id=…` 렌더 오류 수정, project workspace UI 회귀 통과
- [x] 선택 라벨당 수동 sync 페이지 최대 20개, cursor resume·재수집 dedupe 검증
- [x] Lam/요청 후보 흐름 관련 테스트 및 전체 최종 검증·빌드 통과
- [ ] 기존 `codex/mobile-deploy` 검증/배포 경로로 동일 Worker 배포 및 private smoke 성공
- [ ] 실제 Gmail 전용 설정·본인 동의 완료 시 사용자가 선택한 라벨 각 20건 이하를 실제 수집·재조회하고 데이터 구분을 증명
- [x] 기존 Cron 목적과 설정을 확인; Gmail 자동 수집은 미등록이며 실제 invocation 로그는 미검증으로 분리 기록

## 5. 승인 경계·범위 밖

- 승인된 동일 시험 Worker 코드 수정·검증·배포와 기존 D1 사용. schema 변경은 기존 migration을 재사용하며 필요성이 확인되지 않으면 추가하지 않는다.
- Gmail API는 읽기만 한다. 자동 Gmail Cron, 추가 scope, 메일 변경·발송, 타 계정/타 사용자 자료, 원본 운영 Sites/DB, 비용·공개 확장, Calendar/Notion 쓰기는 제외한다.
- 사람이 하는 Google Cloud OAuth 설정·비밀 입력·본인 consent는 직접 실행하지 않는다. 비밀값은 로그·채팅·문서·bundle에 쓰지 않는다.

## 6. 검증

- 관련 UX-03/UX-04 Gmail test, project browser suite, source/build test, type/lint/docs/build, `git diff --check`
- live 연결 준비 뒤 label catalog·선택 binding·첫 20건 이하 manual sync·재조회·같은 범위 dedupe·page cursor continuation·stopped import recovery를 검증한다.
- 예약 Gmail 호출은 배포 Cron 설정에 코드가 있고 Worker invocation 로그가 확인되기 전에는 완료로 표시하지 않는다.
