# TASK — UX-04 실제 프로젝트 작업공간

## 상태

- 상태: Partial — D1 Read secret은 등록됐으나 Actions run `39449634864`, `39451128937` 모두 Cloudflare authorization header 형식 오류로 사전검사에서 거부됨. token 값은 보지 않았으며, API 토큰에 들어갈 수 없는 공백 문자 제거를 추가해 관련 테스트 통과; 재실행과 실제 배포 대기
- 담당: Codex API·D1·Gmail·실제 연결·통합 배포; Claude UI 변경은 기존 모바일 소스만 통합하고 API 소비 범위에서 최소 조정
- 기준: 최신 `origin/codex/mobile-deploy` `5b7ad7b8999732cfeefec22accc65a3934afc31d`
- 작업 경로/브랜치: `.sites-runtime/ux-04-project-workspaces`, `codex/ux-04-real-project-workspaces`
- 목표: Lam Research 온보딩과 특허 사업화를 사용자별 실제 프로젝트로 관리하고, Gmail 원문·자료·할 일·학습·지원사업 준비를 한 흐름으로 연결한다.

## 1. 현재 기준과 재사용

- baseline 배포 증거: GitHub Actions run `39388828032`, 소스 SHA `5b7ad7b8999732cfeefec22accc65a3934afc31d`, Mobile trial deployment succeeded. 이번 작업에서 기존 trial Worker/D1 연결과 Wrangler 권한을 확인했다. 현재 배포 버전은 작업 결과 문서에 기록한다.
- UX-03 Codex worktree `.sites-runtime/ux-02-project-settings-theme-latest`에는 아직 미커밋 구현이 있다. 이곳을 수정하지 않고 파일 출처·해시를 기록해 필요한 부분만 가져온다.
- 재사용: `life_projects`, `project_steps`, `life_journal_entries`, `library_items`, Lam journal, `/api/projects`, `/api/life`, `/api/library`, `project-module-links`, UX-03 전용 Gmail OAuth/암호화/읽기 수송/Study·Daily lesson parser.
- 기존 UX-03의 Study/Daily Lam 수업 수집은 동작 범위로 보존한다. 일반 요청메일·특허메일까지 이미 지원한다고 표시하지 않는다.
- 사용자가 제공한 요구 원문은 `docs/contracts/project-workspaces-user-intent.md`이며 이 worktree에는 source SHA `7809a7175cbcbe537549dcbd1b2e527d621dbe80bede8c9273f194983c75d914`로 보존했다.

## 2. 설계 검토

- 작은 수직 기능은 사용자별 프로젝트 연결 → 사용자가 선택한 Gmail user label 읽기 → 원문을 기존 자료함에 연결 → 명시적으로 확인한 요청만 기존 project step에 멱등 등록 → Lam lesson/journal 및 특허 자료 검색이다.
- 프로젝트와 메일 라벨은 이름 자동매칭하지 않고 서버에서 사용자 명시 선택을 저장한다. 특허는 사용자가 정한 프로젝트와 `Patents` 같은 확인된 Gmail label만 후보로 제공한다.
- Gmail은 별도 OAuth client/token/scope이며 모든 list/get endpoint는 GET만 쓴다. 연결 후에도 서버에 등록한 user labels와 최신 mailbox identity로 범위를 제한한다. Gmail 응답/본문은 불신 콘텐츠로 안전한 텍스트만 보인다.
- 임의 메일 의미를 키워드 추출로 확정하지 않는다. 사용자가 직접 구조화하거나 외부 에이전트가 만든 근거 포함 JSON을 사용자가 앱 로그인 상태에서 검토·제출한다. 사이트 자체 LLM 호출은 하지 않는다.
- 요청 action은 source message ID/thread/original URL/evidence excerpt/date certainty/action key를 보존한다. 동일 메일의 여러 action은 각각 고유 키를 쓰고, 재조회는 중복을 막으며 완료 상태를 덮어쓰지 않는다. 취소·수정은 원장 상태 변경이며 외부 업무 실행은 아니다.
- 특허 프로그램의 공식 출처·연도·공고/접수 시각·자격 확인 항목·양식·작성 상태·다음 행동은 확인된 사실과 미확정 정보를 분리한다. 2027 공고가 아직 없으면 2026 자료는 전년도 참고로만 보이고, 새 공고나 자격을 지어내지 않는다.
- Cron과 앱 내 알림은 Cloudflare Free 지원·한도를 공식 문서와 실제 plan으로 확인한 뒤 실행 증거가 생길 때만 active로 표시한다. 메일/문자 발송, 자동 제출·결제·Calendar 변경은 제외한다.
- migration은 기존 0017·0018 파일을 재작성하지 않고 append-only로 다음 실제 통합 번호를 검증한다. remote D1 export→격리 복원→관계/행 보존→remote applied history 비교 후 동일 시험 DB에만 적용한다. 기존 schema guard는 보호하고 승인 migration의 해시를 baseline에 반영한다.
- 추가 비용, 리소스 생성, 타 사용자 데이터, external write, destructive migration, 운영 Sites/기존 DB는 범위 밖이다.

## 3. 기능·API 완료 조건

- 인증 사용자별 project/module links를 PC·모바일에서 동일하게 제공하고 브라우저 기존 연결은 사용자가 명시 이전하기 전까지 보존한다.
- Gmail: 상태·user label catalog·label/project/category binding·bounded page sync·mail list/detail·selected attachment import(비공개, 크기 제한, 암호화 또는 제한된 저장)·Lam lesson link·원문 URL을 제공한다. 수집은 사용자의 수동 실행, 지정 custom labels, `gmail.readonly` scope로 제한한다.
- 요청 메일: owner-scoped candidate/action CRUD를 제공하고 `project_steps`와 연결한다. 승인된 이 상태는 내부 앱 할 일 등록만 뜻한다. 중복 제거, 여러 요청, 명시 기한 출처, uncertain/candidate, 수정/취소/복구, 완료 상태 보존을 지원한다.
- 특허 project workspace는 확인한 메일·문서·첨부 메타데이터와 실제 자료만 보이며 공식 지원사업 tracker는 원문 링크 및 기준일을 저장한다. 확인되지 않은 특허 번호/상태/기한/지원 자격은 공백/unknown으로 남긴다.
- reminder/check 설정은 owner scoped, timezone KST, weekly discovery, confirmed deadline offsets 14/7/1, duplicate suppression, bounded retries, last attempt/success/error 상태를 가진다. 예약 기능이 실제로 지원·등록·실행되기 전에는 inactive 상태다.

## 4. 승인·보안 경계

- 진행 승인: 기존 시험 Worker·D1에만 additive migration, 비공개 Gmail read-only app flow, 같은 Worker의 자동 배포 경로, isolated DB 검증.
- 사용자 직접 필요: Gmail 전용 OAuth client 설정/secret 입력과 `gmail.readonly` 동의. 현재 커넥터에서 label metadata만 읽었고 사이트의 Gmail OAuth는 미연결이다.
- Gmail send/delete/modify/read-state/label changes 금지. 사용자 프로젝트에 메일을 연결해도 송신·납부·제출·예약·계약은 수행하지 않는다.
- auth owner만 신뢰하고 request의 `userId`·Gmail label name·project title은 소유권 증거로 신뢰하지 않는다. ID는 user-scoped DB에서 검증한다. 토큰/본문/첨부내용은 로그·문서·client bundle에 두지 않는다.
- 기존 task 0017/0018 UX-03 구현을 통합하되 결과가 바뀌는 migration은 만들지 않고 새 번호로 확장한다.

## 5. 검증·배포

- 정상/empty/unauthorized/wrong-owner/mapping-conflict/label pagination resume/message dedupe/multiple actions/no-date/completion preserved/HTML+attachment safety/oversized attachment/invalid external-agent payload tests.
- isolated SQLite/D1: empty + current migration chain, 0017/0018 + append migrations, first apply/rerun, old project/library/Lam relations preserved, export restore consistency.
- Gmail mock contract tests are not live evidence. After OAuth setup, live test is restricted to user-selected labels and GET-only requests; label/name/project mapping is user-confirmed.
- final source: relevant tests + once full tests/typecheck/docs validation/build; deploy only existing `codex/mobile-deploy` Actions and fixed Worker/DB after backup/restore/migration preflight. Do not bypass the schema guard. Post-deploy verify owner-only app, actual migration state, user-selected label sync/read and save/reload.

## 6. 설계 검토 판정

- 판정: Pass with external OAuth prerequisite.
- 발견 결함: UX-03 task intentionally fixed labels and Lam-only parser; not enough for Patent/general request mail. Fix: append new user-scoped label/binding/action/attachment layers and preserve the old path.
- 기준 변경: root has unrelated uncommitted Task 29; it is not the baseline. Latest fetched remote `codex/mobile-deploy` is a clean source base. No original/Claude files are edited.
- 해결: D1 비공개 export와 격리 restore 비교, migration 0017→0020 순차 적용 및 원격 이력을 확인했다. 기존 행/관계는 유지됐고 Worker 배포 전 migration preflight가 현재 이력을 검사한다.
- 남은 blocker: `CLOUDFLARE_D1_READ_TOKEN` secret은 등록됐다. runs `39449634864`와 `39451128937`에서 build와 전체 source/built Worker 테스트 후 D1 migration preflight가 invalid HTTP header value로 중단됐다. 값은 열거나 출력하지 않았다. whitespace 제거 후에도 실패했으므로 secret 자체에 다른 형식 오류가 있거나 CI 연동에서 값이 잘못 전달될 가능성이 있으며, 다음 run의 Cloudflare 인증 결과로 구분해야 한다. token을 새로 출력·채팅 전송하지 않는다. preflight를 우회하거나 로컬 pending 0건으로 대체하지 않는다.
- 후속 blocker: Worker 배포 후 Gmail 전용 OAuth 설정 및 본인 `gmail.readonly` 동의, Cron의 첫 실제 예약 실행 증거. 코드/mock 검증이나 trigger 등록만으로 live 연결/예약 실행을 완료 처리하지 않는다.

## 7. 구현·검증 완료 기록 (2026-10-20)

- 사용자별 프로젝트 workspace link는 Lam onboarding, YONGJU OS 개발, patent workspace까지 server DB를 기준으로 유지한다. 특허는 일반 업무 프로젝트 의미를 제목으로 추정하지 않는다.
- Gmail 연결은 전용 OAuth·읽기 전용 전송·선택 라벨·cursor/dedupe를 재사용한다. Lam Study/Daily는 기존 parser를 사용하고, 일반 요청/Patents 메일은 읽은 항목을 사용자가 구조화·확인한 범위만 후보로 저장한다. 새 AI 호출은 없다.
- 후보 편집은 수락 전에 제목·근거 인용·기한 확실성을 수정할 수 있고 원문 evidence와 재검증한다. 수락은 기존 project step 하나만 멱등 생성한다. 실제 결제·메일 회신·제출은 하지 않는다.
- 공식 출처 확인은 주간 Cron 1회당 최대 2개 URL을 차례로 처리하며, 매일 Cron은 확인된 마감 알림만 만든다. source network mock, 실제 Gmail 미연결. Cron trigger 배포와 첫 예약 실행 증거는 서로 구분한다.
- 최신 관련 테스트 16/16 및 최종 전체 `node --test tests/*.test.mjs`: 393/393 통과. `pnpm validate:project`, `pnpm lint`(0 errors, 29 warnings), `pnpm exec tsc --noEmit`, `pnpm build`, `git diff --check` 통과.
- 원격 D1 migration history는 0017–0020 적용, pending 없음. 배포 workflow는 원격 migration preflight 후 Worker만 배포하며 SQL을 실행하지 않는다.
- D1 export SHA-256 `6490e08e2498e41a5adee3f621405aa3ad1128868d23407e7836cf47278cdad3`, 114,887 bytes. 권한 제한 임시 경로의 격리 restore에서 기존 41개 application table 전부 행 비교 동일, SQLite integrity `ok`, foreign key violation 0. 백업은 저장소 외부에 두었고 bundle에 포함하지 않았다.
- Gmail Worker secret 목록에는 `GMAIL_CLIENT_SECRET`, `GMAIL_TOKEN_KEY`가 없었다. live OAuth/read/sync는 사용자 설정 및 consent까지 미완료다.
