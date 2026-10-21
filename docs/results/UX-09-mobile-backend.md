# Codex Result Report — UX-09

## Outcome
- 상태: Partial — backend 영향 검증 완료, Claude 최종 UI 통합·전체 검사·배포 대기. 새 D1 table은 백업·격리 복원 후 적용 완료.
- 기준 소스: origin/main e6a7ef0 → 검증된 기존 비공개 Worker 소스 6ac38cf fast-forward 재사용. main 정합성 불일치는 실제 존재하며 main을 임의 갱신하지 않는다.
- 이전 UX-08 실제 배포: 6ac38cf, Actions 39495702718 success, 418/418, Worker ed738923-1439-4bb6-8712-0842300dd2ce. UX-08 TASK의 배포 대기는 이 실제 증거로 대체된다. Calendar 재동의/실제 쓰기 성공은 아직 확인하지 않았다.

## 원인 조사와 설계 판정
| 사용자 문제 | 확인한 원인·경계 | 구현/통합 방향 |
|---|---|---|
| 앱 진입 중간 로그인 | Worker gateway GET이 버튼 폼을 반환하고 POST가 매번 select_account 요청 | 기존 OIDC를 자동 시작, 계정 선택은 제공자가 결정, 취소·오류·쿠키 저장 실패에서 자동 재진입 중단 |
| 날짜별 수업 연결 | 원장은 자료 library/수업 제목의 lessonDate·Day, 도착일/학습 완료일은 다른 값 | 실제 수업일·실제 library ID 유지, 잘못된 날짜는 미연결, UI는 자료 패널에 원문과 수업 연결 |
| 특허 일정 확인 불가 | 정적 survey certainty는 메일에 날짜가 적혔다는 의미, 개인 확인 상태가 아님 | 날짜 확정과 별도인 owner/project/source ID+revision 확인 원장, CAS·취소·재조회 |
| 메일 방향·대화·원문 | thread ID·보관 본문 API는 존재하나 From/To/SENT 메타 저장 없음. Gmail u/0 링크는 다중 계정에서 다른 계정을 여는 원인 후보이며 실제 외부 열기는 미검증 | 원본 메타 기반 분류, thread 단위 UI, 앱 내 inert text 우선, 계정 authuser 지정 보조 링크 |
| 모바일 본문 폭 | 긴 문자열·표를 담는 콘텐츠의 폭/축소/내부 스크롤 경계 검증 필요 | Claude CSS·상세 구조 통합 후 360/390/430/1440·확대에서 실제 폭 검사, HTML 실행 금지 유지 |
| 지원사업 갱신 과장 가능성 | 실제 Cron은 있으나 원격 추적 source0. daily/no-op가 source 성공을 기록하고 변경 이벤트 bind가 하나 많음 | 실제 시도/성공/실패 분리, 등록 API, 기존 Cron 재사용, 공식 신규 RSS는 서버 자격증명 설정 전 명시적 비활성 |

설계는 새 서비스·유료 전환·AI API·일정 자동 생성 없이 기존 원장과 승인된 실행 환경을 재사용한다. 일반 브라우저 fixture와 standalone media 모의는 실제 iOS/Android 홈 화면 실행 검증과 구분한다.

## 변경 파일
| 파일 | 목적 |
|---|---|
| lib/oidc/auth.mjs | 중간 폼 없이 동일 provider로 진입, 강제 계정 선택 제거, 실패 재시도·기존 세션 보존 |
| lib/projects/*review-api.mjs | 고정 출처·revision·CAS 기반 특허 확인/취소; 기존 Lam 원장 namespace 재사용 |
| lib/gmail/message-metadata.mjs, workspaces-api.mjs, transport.mjs | 실제 헤더/SENT 근거 방향·상대방·snippet, 기존 readonly 권한으로 메타 보충, 계정별 Gmail 보조 링크 |
| lib/projects/program-api.mjs | 중복 source 등록 억제, 변경알림 bind 오류 수정, 실제 출처 성공/실패를 daily deadline 실행과 분리 |
| drizzle/0023*, db/schema.ts | 기존 원문 보존한 메타 table additive migration |

## 검증 결과
| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| OIDC+특허 확인 테스트 | Pass | 7/7: 자동진입, 취소 중단, retry, returnTo, 저장/undo/restart/revision/owner/CAS |
| 메일·지원사업 영향 검사 | Pass | 10/10: 정확한 주소/SENT, HTML inert text, 출처 변경 알림/실패 유지/주기 bound |
| 기존 데이터 격리 복원·내보내기 | Pass | 9/9: 0022 과거 검사와 0023 신규 복원, 원문·관계·원장 보존 |
| pnpm exec tsc --noEmit | Pass | backend 변경 시 타입 오류 없음 |
| 최종 전체 검사/빌드/UI/외부 | Pending | Claude 최종 소스 후 실행 |

## 완료조건 판정
- [x] backend 데이터/액션 계약과 영향 검증
- [ ] Claude 최종 UI/API 통합 및 필수 전체 검사
- [x] migration 백업/격리 복원/실제 적용 (배포 증거는 최종 통합 후)
- [ ] 실제 인증/기기 확인 또는 정확한 미검증 인계

## 가정
- Calendar 대상은 승인된 본인 기본 캘린더로 유지한다. 읽기 전용/secondary 쓰기 권한 확대 없음.
- 실제 alias 목록을 요청하는 새 Gmail 설정 권한 없이 SENT 및 정확한 계정 헤더로만 분류한다. 근거 없는 과거 메일은 unknown.
- 현재 installable PWA manifest/service worker는 없다. 홈 화면 바로가기의 standalone 형태와 일반 브라우저 차이를 확인하며 실기기 검증은 별도로 구분한다.

## 잔여 위험
- 실제 Google OAuth 동의/외부 생성과 모바일 기기 실행은 아직 검증하지 않음.
- 기존 Cron은 등록된 공식 URL 변화/명시적 확정 마감 추적용이다. 임의 신규 공고의 자동 발견·자격/날짜 확정은 하지 않는다.
- Open-Meteo CC BY 4.0 출처 의무는 [공식 terms](https://open-meteo.com/en/terms)(2026-10-21 확인) 기준 상세/설정에 유지한다.

## 외부 영향과 승인
- 발송·공개·새 비용·삭제·새 자원 없음. 비밀값 저장/출력 없음.
- 사용자 OAuth 동의는 직접 수행. 기존 동일 비공개 Worker 배포 승인만 재사용, main 병합/원본 Sites 변경은 별도 승인 경계.

## 후속 작업
Claude UX-09 최종 커밋/인계 직접 확인 후 통합·검증·승인된 같은 Worker 배포. 다른 대화에 메시지 발송 없음.

## 이번 실행의 배포·데이터 사전 증거
- 실제 Cloudflare schedules API(2026-10-21): `0 1 * * 1`, `0 15 * * *` 등록 확인. 현재 배포 a26494ac-165e-402f-bae2-ea7908188edf → ed738923-1439-4bb6-8712-0842300dd2ce 100%.
- Wrangler 기존 grant를 같은/축소 scope로 정상 refresh했다. 새로운 Cloudflare 로그인이나 권한 동의가 필요하지 않았으며 TLS 검증·승인 경계를 변경하지 않았다.
- 새 migration 0023 적용 전 private D1 백업 512,965 bytes, SHA256 `2896e87f460197f3731e2336d88e7beaa60c930f4e6d22818487516aad025b69`.
- 23개 기존 migration baseline 정확히 확인; 실제 백업의 60개 기존 table/393개 row를 독립 SQLite에서 복원 후 0023 적용해 모든 기존 row 동일성·integrity·FK 통과. migration SHA256 `51992ece76ffebec19407e217e7f09fa1f663600d39667e09c89dfb092a6681a`. 원격 0023 적용 완료, 적용 후 24개 migration 이름을 정확히 재확인. 기존 행 UPDATE/DELETE 없음.
- 백업 count: 추적 program/source 0, 저장 프로젝트 메일47, 사용자 source review3. 사용자 확인 내용이나 원문 본문을 테스트 목적으로 변경하지 않았다.
- 기존 공식 참고 출처3개를 owner patent profile에 중복 없이 등록하는 API를 구현/격리 검증했다. 실제 원격 등록·Cron 실행 성공은 아직 확인하지 않았으므로 자동 추적 중으로 보고하지 않는다.
- Claude 진행 중 UI 계약을 직접 읽어 endpoint를 `/api/patent-schedule`, 메일 방향을 received/sent와 typed 사람 객체에 맞췄다. Claude worktree 미커밋 파일은 변경하지 않았다.
- 영향 추가 검사: 메일 메타 보충 실제 API·첨부·사용자 격리 및 metadata migration 4/4, 수업 KST 자정·수업일/도착일/완료일 분리 및 기존 Gmail7/7, 공식 출처 등록/중복/변경/실패6/6.

## 실제 빌드 backend 추가 확인
- `pnpm build` 통과: 신규 OIDC gateway를 실제 Worker로 검증하기 위한 backend 빌드. Claude 최종 UI 소스는 아직 포함하지 않았으므로 최종 통합 빌드와 구분한다.
- `tests/ux09-auth-entry.browser.mjs` Pass: 실제 Worker 303 체인/HttpOnly 쿠키와 모의 Google 제공자, 취소→원래 경로 재시도, 유효 세션 홈 직행, 세션 쿠키 저장 실패 403 중단. 일반390px·standalone JS media 모의 각 통과. Playwright 외부 리디렉션 가로채기 제한 때문에 공유 cookie jar에서 실제 303을 읽고 해당 정확한 provider Location으로 모의 화면을 연다. 실제 Google/모바일 기기/PWA 설치 검증은 아님.
- `tests/ux09-worker-data.test.mjs` Pass: 빌드된 private Worker의 실제 인증/API/D1을 통해 특허 확인·취소·재조회, 메일 발신자 객체·방향·inert body·첨부 없음, 공식 출처 등록, 신규 공고 key 미설정, 비인증401을 확인했다. 외부 메일/실제 사용자 데이터는 사용하지 않았다.
- 공식 신규 공고 RSS 수집은 구현·격리 mock2/2 완료. 실제 Worker의 secret 이름만 조회해 `BIZINFO_API_KEY`가 없음을 확인했고 값은 읽지 않았다. 서버키 설정 전 외부 호출 없음; 실제 신규 공고 수집 성공을 주장하지 않는다.
- 사용자 직접 설정이 필요한 경우 기업마당 공식 API 신청 후 기존 Worker의 secret `BIZINFO_API_KEY`에 직접 입력한다(채팅 전송 금지). 실제 Google 재동의 필요 여부는 배포 후 설정에서 확인한 뒤 함께 안내한다.
