# Codex Result Report — 남은 사용자 기능

## 2026-10-20 실사용 화면의 출처 구분

- 이 절은 같은 날짜의 아래 이전 결과 기록 이후 적용된 후속 변경이다. 해당 기록의 “변경/배포 없음”은 그 시점 결과만 가리키며, 최종 상태는 이 절을 따른다.
- 대상은 `.sites-runtime/cf-google-trial` / `codex/cf-google-trial` (기준 HEAD `e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82`)이며 기존 미커밋 작업을 보존했다. 같은 비공개 Worker `yongju-os-private-trial` 최종 버전은 `5c431930-78d2-4d91-a2b5-d5baaa18d688`이다 (`1fbd18e0-8ce7-4992-9527-7f1b3595d4f6`은 마지막 API guard 보완 전에 배포된 이전 버전). 운영 Sites·5191·5218·다른 worktree는 건드리지 않았다.
- 기본 홈·프로젝트/목표·메모·자료·Lam·주간·검색·자료 선택 쿼리는 `synthetic_confirmed`만 제외한다. 출처 미확인 기존 레코드는 그대로 기본 화면에 남는다. `/test-data`는 인증된 사용자 범위의 확인된 시험 자료를 읽기 전용으로 보여주며 관계와 보관 필드도 표시한다. 신규 생성은 원본 저장과 같은 사용자 D1 batch에서 `user_authored` provenance를 함께 기록한다.
- D1 비공개 export를 권한 제한된 임시 폴더에 확보했고 격리 SQLite 복원 후 `integrity_check=ok`, `foreign_key_check=0`, 41개 테이블을 확인했다. 첫 restore 시 외래키가 꺼지기 전 덤프의 인덱스 생성 순서 때문에 import가 중단됐으나, 격리 DB에서 FK 검사를 끄고 전체 import한 뒤 무결성과 참조를 검사해 복구 검증을 마쳤다. export 크기 108,348바이트. 원격 데이터는 읽기만 했다.
- 첫 migration 0015의 넓은 출처 표식 조건은 현재 시험 DB의 세 기록을 찾지 못해 적용 후 aggregate count가 0이었다. 이름/날짜 추정 없이 승인된 정확한 시험 project ID, 사전에 확인된 synthetic library ID, 그 항목에 실제 연결된 Lam ID를 읽기 쿼리로 확인했다. 보정 migration 0016은 이 정확한 ID/관계에 provenance 행만 `INSERT OR IGNORE`한다. 적용 후 aggregate는 project 1, library 1, Lam 1 (총 3건 synthetic-confirmed), 그 밖의 출처 미확인 행은 미표식으로 보존됐다. 업무 원장·관계·archived/status 값은 갱신하지 않았다. migration 목록은 “No migrations to apply” 상태다.
- 관련 검증: 분리 회귀 39/39 통과 (`record-provenance`, life/library/Lam/search, project-weekly, export, migration metadata); 마지막 Notion 직접 ID 연결 차단을 포함한 회귀 23/23 통과; `pnpm build` 통과. Notion 연결 API는 provenance가 확정된 합성 프로젝트 ID를 직접 전달해도 원격 page read/링크 생성 전 `not_found`로 거부한다. 최종 Worker 배포는 완료했고 0016은 배포 코드와 호환되는 provenance-only 데이터 migration이다. 배포 후 화면을 새로고침했을 때 세션이 만료되어 `/auth/login?returnTo=/`로 이동했다. 따라서 배포 후 기본 목록에서 3건 제외, `/test-data` 내용, 최신 JSON 파일 다운로드 검증은 아직 pending이며 완료로 주장하지 않는다. 로그인 후 이 화면들과 설정의 JSON 다운로드만 확인하면 된다.
- 실제 외부 데이터 쓰기는 0건. 합성 분류는 명시적으로 확인된 3건뿐이며 사용자 작성 표식은 이후 생성분부터 적용된다. 기존 Sites 자료 이전, 자동 장기 백업은 여전히 별도 제한이다.

## 2026-10-20 신규 기록 사용 흐름 최종 확인

- 시험 Worker의 100% 활성 버전은 `058df8c8-c473-4b55-8753-4a596b826c56`이다. 대상 worktree는 `.sites-runtime/cf-google-trial`, 브랜치는 `codex/cf-google-trial`이며 기존 미커밋 변경을 보존했다. 이번 확인에서 앱 코드·DB·migration·연결 설정은 수정하지 않았고 새 배포도 하지 않았다.
- 인증된 `/settings`에서 Q8 ↔ Lam 온보딩과 Q20 ↔ YONGJU OS 개발의 기존 연결을 유지한 것을 확인했다. 허용 대상 안의 Notion 항목 목록 API는 HTTP 200으로 응답했고 `Not started`도 읽기 목록에 표시된다. 이것은 읽기 상태이며 해당 값을 쓰기 매핑으로 만들지 않는다. 현재 `paused` 쓰기는 대응 없음, 실행 예정일과 `Due`는 매핑되지 않는다.
- `/life#projects`에서 연결된 프로젝트를 사이트에 저장하는 위치와 `/settings`에서 전송 대기·미리보기·사용자 수동 적용을 진행하는 위치를 확인했다. 현재 대기 0건은 정상 빈 상태다. 따라서 업무 값을 바꾸거나 검증용 outbox 항목을 만들지 않았고, 이번 작업에서 Notion preview/apply를 호출하거나 외부 쓰기를 하지 않았다. 저장은 사이트 기록, outbox는 대기, preview는 원격 현재 값 재확인, apply는 사용자가 누르는 별도 단계다. 사용 순서: `/life#projects`에서 필요한 프로젝트 변경 저장 → `/settings`의 “Notion에 보낼 변경”에서 미리보기 → 대상·속성·전후 값을 확인한 뒤 직접 적용.
- 설정 화면의 “내 기록 JSON 다운로드”를 인증된 일반 UI에서 눌러 다운로드 대화상자에서 저장했다. 파일은 `Desktop/개인폴더/yongju-os-records-2026-10-19.json`, 5,584바이트이며 JSON 파싱에 성공했다. 기록 수는 projects 4, journal_entries 1, weekly_concepts 1, library_items 1, lam_entries 1, lam_insight_links 1이고 나머지 허용 테이블은 0건이다. Lam↔자료 링크 1건은 양쪽 내보낸 ID에 연결됨을 확인했다. 보관 필드가 있는 6개 레코드에 `archived_at` 필드가 포함됐고, owner ID 및 인증·secret·token 키는 없었다. 레코드 값은 출력하지 않았다. UI의 인증된 다운로드와 실제 파일 저장·파싱을 확인했으나 HTTP 상태 코드는 별도 계측하지 않았다. 이전의 `ERR_BLOCKED_BY_CLIENT` 시도는 파일 저장 성공으로 간주하지 않으며, 이번에는 실제 파일을 확보해 검증했다.
- 출처가 명시된 기존 합성 자료 상세에서 Lam 원문 링크로 이동하고, Lam 기록에서 자료로 돌아오는 관계를 확인했다. Lam 기록은 새로고침 후에도 유지됐다. 해당 합성 자료의 프로젝트 관계는 비어 있어 자료↔프로젝트 왕복은 확인하지 않았으며, 기존 기록을 수정하거나 새 관계를 만들지 않았다. 실제 기기 대신 Chrome 390px 반응형 emulation에서 설정 화면의 좁은 폭 배치를 확인했다. 실제 휴대전화 검증은 아니다.
- Calendar 설정과 캘린더 화면은 연결 상태로 표시됐다. 서버 권한 상태에서 작성 가능 UI와 저장 전 확인 화면을 확인했지만 새 일정·기존 일정은 변경하지 않았고 재동기화도 하지 않았다. 화면의 오래된 기준 배지는 캐시 상태를 뜻하며 현재 연결 끊김/읽기 전용으로 단정하지 않는다.
- 신규 기록 사용 판단: 인증된 시험 사이트에서 본인 기록을 저장하고 새로고침 후 유지하며 JSON으로 별도 보관할 수 있다. JSON은 보관용이고 앱 재가져오기는 지원하지 않는다. 기존 Sites 전체 자료의 export·호환·이전은 별도 차단으로 유지하며 신규 기록 사용과 묶지 않는다. 자동 장기 백업이 없고, 이전에 기록한 7일 Time Travel 및 운영 복구 제한은 그대로 적용된다.
- 변경이 없어 관련 코드 테스트·전체 테스트·빌드·배포를 반복하지 않았다. 이번에는 실제 다운로드 파일과 인증된 화면을 추가 확인했다. 390px 검증은 설정 화면에 한정된다. resource detail의 프로젝트 관계가 없는 점, 기존 Sites 자료 이전, JSON 재가져오기, 자동 장기 백업은 제한으로 남는다.

## 2026-10-20 본인 JSON 다운로드·출처 안내 확인

- Chrome의 시험 사이트 설정 화면은 인증된 상태로 열렸고 다운로드 링크를 확인했다. 첫 요청에서 Worker가 `not_found`를 반환해 원인을 확인하니, Next route만 만들고 경량 `worker/private-api.mjs`에는 연결하지 않은 상태였다. `/api/account/export`만 Worker router에 연결하고 설정 링크에 `download` 속성을 추가했다.
- 로그인에서 얻는 서버 user identity를 그대로 전달하고, 고정 테이블 allowlist와 `user_id` 조회 조건을 유지했다. 관련 Worker route 테스트 1/1, OIDC 테스트 3/3, 최종 build, `git diff --check` 통과. 같은 시험 Worker에 배포했고 최종 version은 `52de4dde-3978-4b52-9f5d-007aeabdfaee`. 익명 GET은 HTTP 401 JSON을 반환한다. DB·migration·secret 변경은 없다.
- 인증된 설정 화면에서 링크를 눌러 macOS 저장 대화상자까지 열고 `yongju-os-records.json`으로 다운로드 폴더에 저장을 시도했다. Chrome은 최근 다운로드에 “사이트에서 사용할 수 없는 파일” 및 “조직에서 차단함”을 표시했다. 브라우저/조직 정책을 우회하지 않았고 실제 파일이 생성되지 않아 JSON 파싱·크기·항목 수·관계/보관 필드·완전성을 확인할 수 없다. 레코드 내용은 출력하지 않았다. 정책상 허용되는 브라우저 다운로드 경로가 마련되면 설정 화면의 “내 기록 JSON 다운로드”를 한 번 실행해 이 확인만 재개하면 된다.
- 안내 문구는 “합성 출처가 확인된 예시만 합성으로 표시, 출처 미확인 기록은 미분류”로 고쳤다. 이름·작성 시각·현재 snapshot만으로 합성 판정을 하지 않는다. per-row provenance schema는 추가하지 않았다.
- 2026-10-20 read-only `wrangler d1 time-travel info DB --json`으로 최신 bookmark `0000002f-00000000-00005109-2d4db9031f33b2b5670f8e74e3bb5436`을 확인했다. 원격 복원은 하지 않았다.
- 2026-10-20 Sites 읽기 전용 도구로 기존 `YONGJU OS Control Center`가 owner 목록에 active/v51/custom으로 존재하고, live D1 binding `DB`의 12개 테이블 이름까지 확인했다. 이 도구의 row 조회는 user_id 조건을 지정하지 못하고 임의 row 페이지를 반환하므로, 다른 owner 행을 노출하지 않기 위해 운영 행 조회는 실행하지 않았다. 도구가 제공한 것은 table 목록이지 일관된 export나 복원 자료가 아니므로 기존 자료 이전 차단은 해소되지 않았다.

## 2026-10-19 신규 실제 기록 사용 준비

- 현재 trial Worker의 활성 D1 binding을 확인했다: `DB` → `yongju-os-private-trial` (`e04c7fec-66e9-439c-8c06-4ffd786b3bf1`). 최종 배포 Worker version은 `7db27c6f-a6f6-41f0-8192-4084b3c12008`; 기존 D1을 재사용했고 migration·schema·secret은 변경하지 않았다.
- Cloudflare 공식 D1 문서는 Free의 Time Travel 복구 범위를 최대 7일로 안내한다. 2026-10-19 bookmark는 2026-10-20에 갱신된 값으로 대체됐다. 계정 플랜은 이번에 새로 조회하지 않았으며, Free 상태는 2026-10-17 기록만 재사용한다. 원격 복원 권한은 검사하지 않았다. 복원은 DB를 해당 시점으로 덮어쓰는 동작이므로 실행하지 않았다.
- 현재 D1을 SQL export해 격리 SQLite에 복원했다. export와 복원본은 root `.sites-runtime/private-backups/` 아래 각각 mode 0600으로 보관되며 `.sites-runtime/`에 의해 Git에서 제외된다. SQL export SHA-256 `35a1501c70c3205863bff6de4cebf26e9a73750fefa207cd9411faa90064e70f`; 복원본 SHA-256 `7d7ad1fb10c1febbd3d50b3bf6c654c5486ee9a967e9508ef430a21de1a99299`. 파일 내용과 레코드는 출력하지 않았다. 로컬 복원은 `integrity_check=ok`, FK 위반 0, 41개 테이블·15개 migration 행을 확인했고, 원격과 로컬의 검증용 전체 데이터 digest 및 관련 테이블의 합계 건수가 일치했다. 이는 현재 시험 D1의 export/격리 복원 증거이며 Sites 운영 DB 복구나 원격 복원 검증이 아니다.
- `/settings`의 “내 기록 보관 → 내 기록 JSON 다운로드”와 `/api/account/export`를 배포했다. 서버 인증에서 얻은 user ID만 사용하고 모든 조회에 `user_id` 조건을 적용한다. 메모·프로젝트·단계·주간·자료·Lam·AI 기록 및 관계/보관 필드를 포함하며 인증 정보, Calendar/Notion 연결 상태·토큰·캐시, 날씨 캐시, 서버 설정과 owner ID는 제외한다. 응답은 개인 `no-store` attachment이고 401/413/503으로 실패를 구분한다. 익명 GET은 실제 시험 주소에서 401 JSON으로 확인했다. 2026-10-20 브라우저 다운로드 확인은 별도 최신 기록을 따른다.
- 신규 기록은 시험 사이트의 인증된 화면에서 작성·저장할 수 있고 D1에 지속된다. 안내는 합성 출처가 확인된 예시만 합성으로 표시하고 출처 불명 레코드는 미분류라고 정정했다. 기존 schema는 행별 provenance를 저장하지 않으므로 이름·작성 시각·이번 snapshot만으로 합성 여부를 확정하지 않는다. 새로 기록을 쓰더라도 이 한계는 유지된다. 보관하려면 로그인 후 설정 화면에서 JSON을 내려받아 개인 안전 저장소에 직접 보관한다. 자동 장기 백업은 없다.
- Time Travel은 Free 기준 최근 7일까지다. 그보다 오래된 기록은 사용자 JSON export를 별도 보관해야 한다. 복원 시 bookmark 이후 입력은 복원 DB에서 사라질 수 있으므로, 복원 전 최신 JSON을 보존하고 필요한 뒤쪽 기록은 수동으로 재작성해야 한다. JSON 가져오기/복구 도구는 제공하지 않는다. 원격 과거 시점 복원은 이번 작업에서 하지 않았다.
- 변경 파일은 2026-10-20 최신 기록과 이 TASK다. 기존 export 관련 4/4 테스트 및 build 증거를 재사용하고, worker route 1/1·OIDC 3/3·최종 build·`git diff --check`를 실행했다. 전체 테스트·기존 외부 연결·migration 검증은 반복하지 않았다.
- 차단: 기존 Sites 전체 자료 export/호환/이전은 여전히 별도 미확인 상태다. 시험 D1에 신규 사용자 기록을 쓰는 것과 기존 Sites 기록 이전은 별개다. 실제 D1 Time Travel restore 권한 및 계정 플랜의 오늘자 상태는 새로 검증하지 않았다.

## 이번에 새로 해결한 자료·Lam 흐름 (2026-10-19)

- 같은 시험 Worker `https://yongju-os-private-trial.yongju5138.workers.dev`에 홈 자료 저장 폼을 기존 owner-scoped `POST /api/library`에 연결했다. 합성 전용 표시가 유지되고, 저장 실패 시 입력을 보존하며, 중복 응답은 기존 상세로 보내고, 성공하면 자료 상세로 이동한다. 홈의 새 자료 목록도 상세 경로로 바로 연결한다. 기존 상세·Lam 링크 API와 schema는 변경하지 않았다.
- 로그인 세션으로 `[합성 테스트] YONGJU 개념 자료 연결 검증`을 실제 시험 D1에 저장했다. 합성 원문·요약·`example.com` 테스트 링크만 포함하며 원문 URL은 열거나 조회하지 않았다. 홈 목록 → 상세 → 새로고침에서 제목·본문·원문 링크가 유지되는 것을 확인했다.
- Lam UI에서 `[합성 테스트] 개념 학습 통찰 연결 검증`을 저장하고 위 자료에 연결했다. Lam 화면에서 항목 수/10분 기록과 연결 1건을 확인했고, 자료 상세에서 Lam 기록으로 돌아가는 링크를 확인했다. 자료 상세를 새로고침해도 연결이 유지됐다. 답안·점수는 자료로 복사되지 않았다.
- 이후 추가한 server mode 분기까지 포함한 현재 배포 version은 `e86a8e27-fd5c-4ed4-b605-b9ef7fb1e714`이다. 배포 확인상 `TRIAL_EXTERNAL_MODE=synthetic_write` 그대로이며 D1/schema/migration/secret은 변경하지 않았다. 최종 관련 테스트 `tests/trial-readonly.test.mjs` 2/2, `tests/library.test.mjs` 8/8, `tests/lam-journal.test.mjs` 5/5, build·`git diff --check`가 통과했다. 이전 350개 전체 검증은 반복하지 않았다.
- `/library` 인덱스 URL은 이 브라우저에서 `ERR_BLOCKED_BY_CLIENT`로 열리지 않아 인덱스 화면을 추가하지 않았다. 대신 이미 동작하는 홈 자료 영역 안에서 입력·목록·상세 이동을 제공한다. 기존 `/library/:id` 상세는 정상으로 확인했다.

## 일반 업무 모드 — 현재 코드와 필요한 설정의 구분

- 현재 코드는 `TRIAL_EXTERNAL_MODE="manual_notion_write"`를 명시적·fail-closed 수동 업무 Notion 분기로 지원한다. 이 모드는 BE-8의 기존 대상별 allowlist와 preview→수동 apply→requery 경로만 사용하고 Calendar 쓰기는 계속 403으로 차단한다. 알 수 없는/미설정 모드는 읽기 전용이다. 시험 Worker 설정은 계속 `synthetic_write`이므로 이 새 업무 모드는 활성화되지 않았다.
- 일반 업무 연결에 필요한 서버 설정은 검증된 owner 식별값으로 구성한 `BE8_NOTION_ALLOWLIST`의 `readTargets`, `readPages`, `writePages`, `writeFields`, server-only `NOTION_API_TOKEN`, `BE8_NOTION_ENABLED=approved`다. 대상·필드·실제 Status option 매핑·수정 권한과 각 변경 preview 승인은 대상별로 필요하다. 시험 값이나 fixture owner를 운영에 재사용하지 않는다. Calendar는 이 Notion 모드로 열리지 않으며 별도 승인/모드가 필요하다.

## 기존 실제 자료 이전 — 계속 차단

Sites v51의 비공개 전체 원본 export, schema/DDL 및 실제 migration receipt를 포함한 일관된 전체 DB export, 격리 복원본을 확보하지 못했다. 현재 제공된 메타데이터만으로는 기존 `resource_items`의 `notes/source_url/parent_id/status/due_date/archived_at`를 신규 `library_items`의 `body/source_ref/goal_id/project_id/read_at/archived_at`에 안전하게 대응할 수 없다. `parent_id`가 프로젝트 관계라는 근거도 없다. 새 조회는 `library_items`만 읽으므로 기존 행이 남아 있어도 새 화면에는 나오지 않는다.

재개에 필요한 입력은 (1) 공식 비공개 v51 source archive, (2) 기존 Sites 관리자가 제공하는 일관 export와 실제 schema·migration 이력, (3) 기존 owner ID와 관계를 보존하는 격리 복원본, (4) 자료별 ID·본문·원문 URL·부모 관계·보관 상태 비교다. export/restore나 대응이 불완전하면 해당 자료만 보류하며 원본 행을 복사·변환·병합하지 않는다.

## 2026-10-19 최신 통합 상태 (이번 세션)

> 이 문서의 아래 이전 세션 기술·manifest·전체 테스트 수는 이번 저장 흐름과 `manual_notion_write` gate 추가 전 상태다. 현재 배포·관련 검증은 위의 “이번에 새로 해결한 자료·Lam 흐름” 항목을 기준으로 한다. 기존 source manifest는 이 변경 이전의 snapshot이므로 최신 전체 후보 해시로 취급하지 않는다.

작업 경로 `.sites-runtime/cf-google-trial`, 브랜치 `codex/cf-google-trial`, HEAD `e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82`에 기존 미커밋 변경을 보존한 채 이어서 수정했다. 최신 전체 소스는 이 worktree의 파일 상태이며, 이번 수정은 Notion 서버 transport의 시험 쓰기 allowlist, Calendar scope/synthetic-only 검증, 관련 모의 테스트다. 원본 Sites·5191·5218·Claude 폴더는 변경하지 않았다.

시험 Worker는 `https://yongju-os-private-trial.yongju5138.workers.dev`, 최종 배포 version `f70faa4f-c618-46ff-9e31-3fcfc30428e2`이다. 직전 임시 배포 version `4ecf2dfc-04d2-471b-b589-96f12c9da11f`는 synthetic mode에서 gateway가 503을 반환하는 결함이 있었고 수정본을 같은 Worker에 배포했다. 최신 버전에서 비인증 화면은 login 303, API는 JSON 401, private shell/static은 403, `/auth/login`은 200이다. D1은 `yongju-os-private-trial` (binding `DB`, ID `e04c7fec-66e9-439c-8c06-4ffd786b3bf1`) 그대로다. secret 값은 출력하지 않았다. D1 backup `.sites-runtime/private-backups/trial-before-0014.sql`은 Git 제외/권한 0600, SHA-256 `2390e7fd76427a206b44b1f47e60e22a2ebce59656b18a3d64e1990b00ce30dc`. 임시 SQLite restore integrity/FK와 기존 40 table/109 row의 기존 컬럼 값·관계를 대조한 뒤 additive 0014를 같은 D1에 적용했다. 원격 migration list는 pending 0개다. 새 컬럼을 사용하지 않는 구 코드 복귀는 가능하나 원격 DB 복원은 시험하지 않았다.

최종 소스 manifest는 `.sites-runtime/final-trial-source-manifest.sha256`, SHA-256 `7671b0622b721caa0dc25d990881e98cae0c6bd9e6a1460f562106ea5e65b76a`, 파일 454개다. manifest에서 `.sites-runtime`, `.dev.vars`/`.env`, DB·로그·빌드 산출물과 순환 해시를 피하기 위한 이 결과 문서를 제외했다. HEAD `e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82` 이후 미커밋 상태를 유지했다.

| 필수 흐름 | 이번 상태 |
|---|---|
| 프로젝트 실행·단계·홈 요약, 주간 컨셉·관계·회고, 메모/보관·복원, 자료/검색/Lam 원문, 이전 AI 기록 | 기존 UI/API/D1 구현과 합성 fixture 검증을 재사용한다. 0014 단계 저장은 같은 시험 D1에 적용됐다. 기존 Sites 자료는 아직 복사하지 않아 실제 자료 보존/호환 완료가 아니다. |
| Notion | 서버는 `synthetic_write`로 배포했고 정확한 YQ-23 page·`Next Quest` rich_text·승인 문자열 1개만 허용한다. trial D1 target은 `unverified`, 정규화 page ID 기준 합성 프로젝트 링크 1건이다. 현재 owner의 live preview/version/원격 값과 apply/requery는 세션 만료로 미검증·미실행이다. |
| Calendar | 서버는 `synthetic_write`지만 시험 D1 grant는 `calendar.events.owned.readonly`; `canWrite=false`로 표시하고 write를 차단한다. 시험 사이트에서 write scope 재동의가 필요하다. 합성 모드에서는 앱의 성공 create 기록과 remote private marker가 일치하는 `YONGJU 연결 검증 · 합성` 일정만 PATCH할 수 있다. |
| 날씨 | 기존 Workers 화성시 조회 증거를 재사용했으며 이번에는 반복 호출하지 않았다. 사용자별 지역 변경은 저장 구조에 유지된다. |
| 기존 Sites 자료 | 공식 Sites 도구에서 v51/`resource_items` 스키마 메타데이터는 읽었지만 일관된 비공개 전체 export·복원 파일을 얻을 수 없었다. `resource_items`와 신규 `library_items`의 필드 이름 유사성만으로 의미/ID/프로젝트 관계/보관 상태 대응을 확정할 수 없어 자료 복사하지 않았다. 이 항목은 제품 완료의 필수 차단이다. |

최종 `node --test tests/*.test.mjs` 349/349, `pnpm validate:project` 13개 문서, `pnpm build`, `git diff --check`는 통과했다. 마지막 관련 집중 테스트는 34/34 통과. 실제 browser 인증 세션이 만료돼 실로그인·모바일 저장/새로고침·live Notion preview/apply/requery·Calendar live list/create/edit는 수행하지 않았다. 배포 후 비인증 경계만 실Worker에서 확인했다. 사용자는 본인 로그인 후 현재 Notion preview가 승인된 값과 정확히 일치할 때 apply할 수 있고, Calendar는 write scope 동의 후 합성 일정만 생성·수정할 수 있다.

## 2026-10-19 필수 기능 대조 — 부분 완료

`UI/API/저장/권한/실환경`을 분리해 판정한다. 코드는 존재하지만 현재 시험 환경에서 실제로 막힌 기능은 사용 가능으로 세지 않는다.

| 기능 | UI | API·저장 | 권한·실환경 판정 | 필수 남은 일 |
|---|---|---|---|---|
| 홈·프로젝트 기본 실행 | 홈과 `/life#projects`에서 기본 상태·다음 행동·실행 예정일·고정·완료, 목표/프로젝트 편집·보관, 단계 추가/편집/재정렬/복원 및 진행·대기·막힘·완료 | owner-scoped goal CAS API, project fields, append-only `0014` 단계 저장, 단일 next 제약, owner/client 멱등, evidence ref 검증, 홈 API owner-scoped 실행 요약 | 시험 D1에서 backup·격리 복원 후 `0014` 적용. Notion 변경은 정확한 시험 페이지/속성/값으로 제한 | 로컬·시험 DB 흐름은 저장 가능. Sites 자료 호환은 export/복원 확보 전 차단 |
| 주간 컨셉·관계·회고·지난 기록 | `/weekly`에서 제목·내용·관련 프로젝트·회고 및 기록 탐색 | KST 주차, owner/week 중복 방지, CAS, D1 지속성 구현 | 이전 trial 합성 저장 증거가 있음. 이번에는 세션 만료로 live 화면을 재확인하지 않음 | 현재 구현 범위 기준은 갖췄으나 최종 모바일 trial 확인은 별도 UI 연결 증거 필요 |
| 메모·보관·복원·관계 | 메모 작성·보관함·복원 UI가 있음 | soft archive/restore와 관계 보존 API/schema 구현 | 격리 fixture/browser 회귀 증거가 있음. Sites 기존 행을 대상으로 한 복원 검증은 없음 | 실제 운영 자료에서 기존 관계·보관 상태 보존을 입증해야 함 |
| 자료·검색·Lam·원문 왕복 | 검색·자료 상세·원문 링크·Lam 기록 참조 화면이 있음 | 자료 owner 조회·기존 ID 및 `source_ref` 재사용·Lam insight link API | 합성 자료 fixture만 검증. 원문 URL은 링크이지 접근 확인/사본 조회가 아님 | 기존 Sites 자료 모델 `resource_items`와 새 `library_items`의 호환·누락 여부를 확인해야 함 |
| Notion | 연결 설정·대상/항목·속성·Quest ID 후보·프로젝트 연결 UI | BE-8 연결, pull 비교, mapping/link, outbox/preview/apply/requery API 구현 | Worker mode `synthetic_write`의 단일 테스트 가드 배포됨. 이번 세션 현재 owner의 preview/version/remote value를 확인하지 못해 실제 apply/requery는 미실행. 과거 다른 환경의 성공과 구분 | 본인 로그인 뒤 정확한 현재 preview를 확인하고 일치할 때만 승인된 테스트 값을 적용. 업무 Quest 쓰기는 계속 제외 |
| Google Calendar | 연결 상태·일정 조회 및 기존 편집 UI | primary calendar OAuth/cache, create/update idempotency·etag·unknown API 구현 | Worker mode는 합성 전용. trial D1에 저장된 grant가 readonly scope라 `canWrite=false`; 이번 세션 live 조회/쓰기 미실행 | 시험 사이트에서 `calendar.events.owned` scope로 재동의 후 합성 일정만 생성·수정 가능. 삭제·초대·알림 제외 |
| 날씨·지역 | 지역 설정과 홈 표시 | 서버 API·cache·source/time/error 구분 | 이전 trial의 화성시 조회 증거가 있음. 이번에는 재호출하지 않음 | 무료 제공자 한도·오래된 자료 표시는 기존 제한으로 유지 |
| 인증·모바일·지속성·실패 | Google OIDC 로그인, 비공개 화면, mobile shell | owner-scoped API/D1, 실패·CAS·unknown 정책 | 기존 시험 Worker의 로그인·프로젝트/주간 저장·새로고침·모바일 검증은 증거 재사용. 현재 브라우저 세션은 만료되어 이번에는 새 live 확인하지 않음 | LTE/5G 실기기 증거 및 운영 환경 사용자 분리 검증은 없음 |
| 기존 실제 자료 | 시험 UI에 합성 데이터 전용 표시 | 기존 Sites 자료 export/import adapter는 없음 | 시험 D1은 자체 합성/이전 trial 데이터만 포함. 운영 Sites v51 전체 export와 일관 복원은 미확인 | 필수 차단: 비공개 export/backup → 격리 복원 → ID/본문/원문 URL/프로젝트 관계/보관 상태 비교 → 호환 조회/보존 이행. 백업 없이 운영 이동 금지 |

### 범위 판정

2026-10-19 로컬 마무리: 홈 요약 API가 사용자 범위에서 기한 초과·막힘·완료 수, 다음 단계와 기한, 최근 단계/프로젝트/연결 메모 활동을 반환한다. 구 DB에서 `project_steps`가 없으면 홈 전체 실패 대신 `executionAvailable=false`를 반환한다. 단계 재정렬 버튼은 보관되지 않은 현재 활성 목록의 인덱스를 기준으로 경계를 처리한다. Migration 0014 populated-0013 SQLite 테스트는 기존 goal/project/journal/AI request 전체 행과 `planned_on`, 관계·인덱스 보존 및 신규 steps 빈 상태를 확인한다. 이 증거는 원격 DB 적용·실제 Sites 자료 복구를 입증하지 않는다.

- **필수:** 프로젝트 단계 실행(기존 IMPL-02 MUST), 주간 작성·관계·회고·지난 기록, 메모/보관 복원, 자료·검색·Lam 원문 참조, 승인 범위의 Notion 수동 반영, Calendar 계약의 생성·수정, 인증·저장 지속성, 기존 실제 자료 보존 경로.
- **현재 승인에서는 제외:** 정기 Notion 읽기/예약 동기화, Notion workspace 구조 개편, Calendar 삭제·참석자 초대·알림, 생성형 AI API, 실제 자료 이전/운영 DB 적용. 제외는 완료를 뜻하지 않으며 사용자 데이터·권한·운영 영향에 대한 별도 범위 승인 전에는 수행하지 않는다.
- **시험 환경 현재 연결:** Notion 읽기만, Calendar 읽기만. 구현된 API나 과거 다른 서버의 성공 기록은 현재 환경의 연결 성공으로 간주하지 않는다.

### 이번 확인 증거와 제약

- 최종 로컬 `node --test tests/*.test.mjs`: 346/346 통과(2026-10-19, migration 0014 및 홈 집계/단계 CAS 포함). 관련 집중 테스트는 15/15 통과.
- 최종 `pnpm build`, `pnpm validate:project`(13개 문서), `git diff --check`, `node --test tests/*.test.mjs` 349/349: 통과. 0014는 격리 SQLite restore와 실제 시험 D1 적용·재실행 방지·기존 row/관계 보존까지 확인했다. 이 근거는 운영 Sites의 backup/restore가 아니다.
- `tests/oidc-mobile.browser.mjs`는 이 worktree에 Playwright 패키지가 없어 실행할 수 없었다. 실제 390px 브라우저·휴대전화·LTE/5G 검증은 미완료이며, 코드 테스트 통과를 모바일 화면 검증으로 대신하지 않는다.
- `journal-archive` rollback 테스트 2건은 저장소에 참조된 `db/rollback/0006_journal_archive.sql`이 없어 계속 실행 불가(기존 비파괴 rollback 정책에 따라 SQL을 새로 만들거나 DROP rollback을 추가하지 않음). 원격 0014 적용·배포는 하지 않았다.
- 운영 Sites 자료, 운영 DB, 복구본에는 접근/변경하지 않았다. 교체 전 Notion/Calendar 자격증명으로 외부 호출도 하지 않았다.
- 안전한 자격증명 스캔에서 client/server bundle 내 알려진 비밀값 일치는 0건(서버의 로컬 `.dev.vars`는 제외), local secret files는 Git ignored 상태다. secret 교체는 사용자 대기다.
- 운영 Sites 자료, 운영 DB, 복구본, Notion 원격 쓰기, Calendar 쓰기에는 접근/변경하지 않았다.
- 이번 작업 중 조사 도구 출력에 비밀 설정 파일의 민감값이 노출되는 사고가 있었다. 해당 값은 재인용·사용하지 않으며, 외부 연결 재개 전에 관련 credential을 교체하고 저장 토큰의 암호화 키는 기존 토큰을 보존할 재암호화 절차를 마련해야 한다. 최종 빌드가 로컬 `.dev.vars`를 읽었으며, 비밀값을 출력하지 않는 비교 검사에서 token/secret/key 값이 클라이언트 산출물 63개 파일에 없음을 확인했다. 빌드 디렉터리에 만들어진 `.dev.vars` 사본은 권한 `0600`, Git ignored 상태로 유지한다. 세부 값은 이 문서에 기록하지 않는다.

### 2026-10-19 보안 후속 조치 — 노출 이름만 기록

- 확인된 문제 출력은 `.sites-runtime/read-connection-secrets.json`의 값이 포함된 조사 출력이다. 키 목록만 안전하게 재확인했다. 민감 항목은 `NOTION_API_TOKEN`, `GOOGLE_CALENDAR_CLIENT_SECRET`, `CALENDAR_TOKEN_KEY`; 정책 설정 `BE8_NOTION_ALLOWLIST`도 화면/출력에 노출되어 최소 범위를 재검토해야 한다. `TRIAL_EXTERNAL_MODE`, `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_REDIRECT_URI`는 이 파일에 있었지만 자격증명은 아니다.
- 이 파일은 `yongju-os-private-trial`의 Notion/Calendar 외부 읽기 준비·secret 등록 자료 용도였다. 이 세션에는 원격 secret 변경·외부 조회·쓰기·배포를 하지 않았으며, 이 파일에 값이 있다는 사실만으로 원격 등록 여부나 D1의 Calendar 토큰 저장 여부를 확정하지 않는다.
- 같은 출력 파일에 `GOOGLE_OIDC_CLIENT_ID`, `GOOGLE_OIDC_CLIENT_SECRET`, `OIDC_SESSION_KEY`는 없었다. 따라서 이번 확인 범위에는 로그인 OAuth secret/세션 키 노출 증거가 없고, 이를 노출로 단정하거나 세션 무효화를 요구하지 않는다.
- 값 복사/원격 등록용 `.sites-runtime/prepare-read-connections.mjs`와 `register-read-secrets.mjs`는 실행 불가 안전 가드로 바꿨다. `safe-credential-audit.mjs`는 경로·권한·키 이름·산출물 내 포함 여부만 출력한다. local secret/config files는 `0600`, `.gitignore` 대상이며 현재 `dist/client` 및 `.dev.vars`를 제외한 `dist/server` scan에서 노출값과 일치하는 항목이 없었다. 빌드 대상은 원격 배포 묶음이 아니며 운영 package 검사로 간주하지 않는다.
- Notion token과 Calendar client secret은 사용자가 제공자에서 폐기·교체하고 새 값은 지정된 trial Worker server Secret에 직접 등록해야 한다. `CALENDAR_TOKEN_KEY`는 즉시 덮어쓰지 않는다. trial DB 연결 상태/암호문을 안전하게 확인하기 전까지 외부 Calendar 요청을 보류한다. 재암호화는 일관 백업·세대 CAS·기존/신규 키 임시 공존을 갖춘 승인된 유지보수 작업이 필요하다. 대안은 Google 계정에서 trial Calendar grant를 철회한 뒤 앱 연결을 비활성화하고 새 키로 재연결하는 것인데, 로컬 계약상 연결 해제는 암호화 토큰과 event cache를 소프트 보존하므로 캐시 제거/행 삭제는 자동으로 하지 않는다.
- 별도 Notion YQ-23 쓰기/Calendar 외부 검증은 모든 교체 후에도 새 미리보기와 환경별 사용자 적용 승인이 있을 때만 재개한다.

## Outcome

> 아래는 2026-10-08 backend handoff 당시의 기록이다. 현재 시험 Worker 상태와 이번 IMPL-02 부분 구현은 본 문서 상단의 2026-10-19 대조표를 기준으로 한다.

- 상태: Partial — 로컬 backend 구현·검증 완료 범위와 외부 설정/UI/운영 적용을 구분한다.
- worktree: /Users/ray/Documents/ClaudeProjects/yongju-os-codex/.sites-runtime/be-8-local-persistence
- branch: codex/be-8-local-persistence
- baseline HEAD: e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82 + 기존 보존된 IMPL-01/Task29/BE-8 미커밋 backend.
- 기존 코드를 재사용한 프로젝트 저장→로컬 큐(실패 분리·멱등)→preview/manual apply, site-primary read, 대상 내 목록, 주간 저장/관계/회고, 자료 GET/Lam 원문 참조, Calendar OAuth·primary cache·수동 생성/수정·unknown 복구, 날씨 설정/캐시/API를 구현했다. Claude 폴더·UI는 변경하지 않았다.

## 변경 파일

| 파일 | 목적 |
|---|---|
| lib/life/project-execution-api.mjs, weekly-concept-api.mjs | 자동 로컬 큐·홈 동작·주간 관계/회고 CAS |
| lib/notion/d1-read.mjs, d1-registry.mjs, http-api.mjs, server-transport.mjs | 자동 가져오기 차단·Due 거부·대상 목록·큐 멱등 |
| lib/calendar/*, app/api/calendar/[[...path]]/route.ts | OAuth state/암호화·primary·조건부 쓰기·기록 |
| lib/weather/api.mjs, app/api/weather/[[...path]]/route.ts | 선택 위치·무료 날씨 캐시/claim |
| lib/library/relations-api.mjs, app/api/library/[id]/route.ts, app/api/lam/[id]/insight-links/route.ts | 자료 GET·기존 관계·Lam 원문 참조 |
| db/schema.ts, drizzle/0012*,0013*,meta/_journal.json | 개인 연결 저장, 주간/Lam 관계 append-only |
| tests/personal-integrations.test.mjs 및 관련 기존 테스트 | D1 API·격리·경합·보존·복구/새 migration 기대치 |
| 계약/기존 TASK·bundle exporter | 확정 계약·승인·인계 |

## 검증 결과

최종 명령 결과는 아래 증거 절에 기록한다. 이전270개 전체267/3실패 후 scoped 수정 기록을 전체 성공으로 사용하지 않았다. 신규 core/통합 fixture 테스트와 실제 migrator/재실행/행·관계·인덱스 보존은 임시 credential-free D1에서 확인했다.

## 완료조건 판정

- 로컬 API는 실제 async D1을 사용하며 mock transport만 서버 주입한다. 권한/사용자/version/preview/claim·unknown 기존 정책 재사용.
- 프론트엔드 실제 연결 가능, 현재 통합본 미적용. 자료 /library/:id 페이지가 없으며 Claude 수정 경계다.
- 실제 외부: Open-Meteo 서울 공개 조회1회 성공(source=open_meteo). Quest8/14/20 실제 connector 읽기 증거는 기존 보고서를 재사용. 이번 server Notion 호출/쓰기0, Google OAuth/Calendar 호출/쓰기0. token/allowlist/test page/Google Cloud/user consent는 미확인이다.
- migration0005~0011 원본 보존, 신규0012→0013. 개발 DB history 누락 진단만; 운영 DB 미접근·미적용.

## 가정

- 주간 optional 관계·회고 및 Lam 자료 원문 참조는 기존 원장 재사용을 위해 최소 확장했다. 이전 title/body/answer/score/source_ref를 유지한다.
- 홈 complete는 프로젝트 전체 완료다. 기존 단계 완료 플랫폼을 만든 것으로 보고하지 않는다.

## 잔여 위험

- 실설정/OAuth/Sites callback 세션/실제 external permission 미검증. 성공했다고 표시하지 않는다.
- Claude 개발 DB의 migration 기록 없음: 자동 기록 삽입·재실행 금지. 적용 이력 확보 또는 비파괴 복원 계획 필요.
- remote exactly-once·원격 원자성 보장 없음. unknown은 requery 전용, 새 쓰기 보류.
- Calendar 반복·참석자 편집·삭제·초대·알림 제외, Google 원문 편집 안내. 암호화 키 분실 시 재연결 필요.

## 외부 영향과 승인

- 사용자 데이터/운영 DB/다른 작업 폴더/서버 설정/배포 변경 없음. 비밀값 출력·bundle 포함 없음.
- Sites 메타데이터 읽기와 공식 문서 조회, 공개 날씨1회만 실행했다.
- 설정·적용·배포 확인은 remaining-deployment-plan.md에 한곳에 정리했다. 초기 설정 질문은 pending이며 무응답을 승인으로 처리하지 않았다.

## 후속 작업

Claude UI 연결 및 사용자 서버 설정 후 live 검증, 근거 있는 DB 적용·백업/복원 검토, 별도 운영 배포 승인. 새 기반 TASK나 자동 실행은 추가하지 않는다.

## 최종 증거

| 확인 | 결과 | 기록 |
|---|---|---|
| 전체 테스트 | Pass 286/286, 실패0·skip0 | .sites-runtime/remaining-full-tests.log |
| pnpm validate:project | Pass13개 | .sites-runtime/remaining-project-validation.log |
| pnpm build | Pass, 최종 backend 코드 | .sites-runtime/remaining-final-build.log |
| git diff --check | Pass | 최종 diff 및 bundle 파일 whitespace 검사 |
| tsc --noEmit | Partial: backend 신규/관련 오류0, 기존 frontend3개 | .sites-runtime/remaining-typecheck-final.log |
| bundle import --check | Pass85개·45개 적용 후보·충돌0 | .sites-runtime/notion-api-bundle/manifest.json |
| migration 실제 migrator/재실행 | Pass empty/0004/0006/0009→전체, 데이터·관계·index 보존 | 전체 테스트 포함 |
| 원본 보존 | 기존 SQL/snapshot24개 및 이전 journal12개 보존, backup SHA 보존 | docs/results/remaining-preservation.json |
| 개발 DB 진단 | stable copy 읽기만, migration history 없음 | docs/results/remaining-db-readonly-audit.json |

기존 frontend 타입 오류는 app/lam-journal/lam-journal-form.tsx:37 및 app/life/life-workspace.tsx:79,109의 unknown 응답 타입이다. 이 화면을 이번 backend worktree에서 수정하지 않았다. backend API life validation narrowing 및 Notion optional fault·server env 타입은 수정했다.

통합 bundle: `.sites-runtime/notion-api-bundle`; 기준 SHA는 위 HEAD이고 정확한 미커밋 파일별 SHA-256/acceptedExistingSHA/provenance는 manifest에 있다. 변경 목록은 remaining-preservation.json과 비교하며 frontend/secret/환경 파일/DB/node_modules/build를 제외한다. 실행 순서는 README 및 remaining-deployment-plan.md. source→bundle 모든85개 해시를 비교했고 Claude 대상 check만 수행했다. 최종 log/manifest 해시는 remaining-final-validation.json을 참조한다.

이번 실제 요청: 공식 문서 조회, Sites get_site 메타데이터 읽기(현재 active/v51/custom 허용 사용자1·그룹0·외부 방문자0·자동 실행0), Open-Meteo 공개 날씨 서울37.5665/126.978 조회1회. Notion server 및 Google Calendar 실제 요청/쓰기0, 사용자 설정/비밀값/운영 DB/배포 변경0.
