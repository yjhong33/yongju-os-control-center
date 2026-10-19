# 최종 통합 후보 · 운영 적용 계획

이 문서가 Claude 인계·환경 설정·운영 적용의 단일 안내다. 이전 준비 상태는 기존 결과 문서의 이력으로 보존한다. 현재 판정은 **로컬 통합 후보 준비 / 운영 적용 차단**이다. 배포 승인은 아직 요청하지 않는다.

## 1. 적용할 소스 하나

- 후보: `/Users/ray/Documents/ClaudeProjects/yongju-os-codex/.sites-runtime/be-8-local-persistence/.sites-runtime/final-integration-candidate`
- 출처: Claude `claude/INT-01-archive-v2-local` 최신 frontend manifest 101파일 + Codex `codex/be-8-local-persistence` 최신 backend bundle. 공통 HEAD `e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82` + 보존한 미커밋 소스다.
- runtime 파일 목록 지문은 `final-candidate-evidence.json.runtimeFingerprint`가 기준이다(240파일). 이전328개 검증 기준은 `2c8200bcbfc80cf66db5b297fde02d616ee18cf96fb16d7b96e767a94b4fec9e`이며 이번 화성시 선택 추가와 구분한다. **Git commit/운영 버전이 아니다.** 전체 파일 출처·복사 전후 해시·기준 manifest는 `final-candidate-evidence.json`과 후보의 `SOURCE_MANIFEST.json`에 있다.
- Claude frontend manifest가 가리킨 backend `1bd445…`는 과거 버전이었다. 그 참조를 신뢰하지 않고 파일마다 실제 최신 backend와 대조했다. UI/adapter 18파일은 Claude 최신본으로 수집하고 backend 충돌 수정과 AI 실행 차단을 추가했다. 다른 작업자의 원본에 쓰거나 Git 이력을 바꾸지 않았다.
- backend bundle: `.sites-runtime/notion-api-bundle`, **87파일**. 사용자 확인 기준은 `2153d9cedaedd0c9fa2e618c6ae5581147d1832cc98e0b9f0913752e79cc848c`이며 이후 안내 갱신과 이번 화성시 선택 추가로 manifest가 변경된다. 이번 delta는 weather API·관련 테스트·승인 TASK·본 안내4파일이며 SQL은 그대로다. 직전 승인 기준 manifest `12f942923a5d89335d266e6d06cf4b384a97883ab26fee373aded6e29d4b5fa5`에서 바뀌었다. 최종 manifest SHA-256과 파일별 차이는 `final-candidate-evidence.json.backendBundleFinal`이 단일 기준이다(이 문서가 bundle에 포함되어 자기 해시를 직접 쓰지 않는다).
- 변경: `lib/notion/d1-read.mjs`(현재 projectVersion 초안만 B/A/N 비교), `tests/project-execution-weekly.test.mjs`(오래된 초안 version99 강제 회귀), `app/api/ai-requests/[id]/run/route.ts`(D-016 인증 후410; secret/DB/provider 접근 없음), `tests/ai-execution-disabled.test.mjs` + 기존 TASK/계약/본 안내. schema·migration·snapshot·journal·lockfile 변경 없음.
- 기존 AI 기록 조회는 보존한다. UI가 숨겨도 기존 run API와 운영 GEMINI key가 남아 호출 가능했던 위험을 후보에서 차단했다. 실제 AI 호출/운영 secret 변경은 하지 않았다.
- 소스 archive와 bundle에 `.dev.vars`/환경·토큰·DB·설치본·dist·rollback SQL을 넣지 않는다. 후보의 node_modules와 db/rollback 링크는 **검증 전용 읽기 의존성**이며 배포 archive에서 제외한다. 후보 dist는 로컬 빌드 결과이며 source archive에 넣지 않는다.

## 2. 5191 · 5218 · 최종 후보의 차이

| 항목 | 5191 Claude | 5218 실제 연결 검증 | 최종 후보 |
|---|---|---|---|
| 소스 | `/Users/ray/Documents/ClaudeProjects/yongju-os-int-archive` | BE 하위 `.sites-runtime/local-integration-5218` | 위 동결 소스 |
| UI/adapter | 최신 18파일 개선 | 개선 전 UI로 실제 연결 완료 | 최신 UI 18파일 재사용 |
| backend | Quest identity·날씨 지역 수정 이전 | 실제 identity/날씨 수정 포함 | 5218 backend + projectVersion/AI 차단 |
| DB | `.wrangler/isolated-0013/v3/d1` | `.sites-runtime/local-d1/v3/d1` | 없음(검증은 새 임시 fixture만) |
| 인증 | localhost mock | localhost mock `local_seedy` | 배포 시 Sites 실제 인증; fixture 이식 금지 |
| Notion·Calendar | 해당 환경 설정/연결 성공으로 확인하지 않음 | 실제 Notion 제한쓰기·재조회, Google 연결·합성 일정 검증 완료 | 소스 준비. 외부 상태/토큰/DB는 복사하지 않음 |
| OAuth callback | 옮길 경우5191별도등록·직접동의 필요 | `http://localhost:5218/api/calendar/callback` 확정·유지 | 운영 URI는 아래 별도 설정 |

파일별 차이는 `final-candidate-evidence.json.runtimeDeltaFrom5218`와 후보 manifest에서 확인한다. 5191/5218은 재시작·변경하지 않았다. 5218 성공을 후보·5191·운영 연결 성공으로 보고하지 않는다.

Claude 적용은 이미 완성된 후보를 그대로 검토하는 것이 우선이다. 다른 소유 통합 폴더에 반영할 때만 `node /절대경로/notion-api-bundle/import.mjs --target /소유/통합폴더 --check` → 충돌 확인 → `--apply`. 원본/Claude 폴더는 importer가 보호한다. 이전 frontend importer가 적은 삭제 명령을 다른 폴더에서 무조건 실행하지 않는다. 삭제된 workroom 편집 컴포넌트는 후보에 애초에 수집하지 않았다.

### 후속 UI 검토와 해시 구분

사용자 확인 후보 이후 Claude가 수정한3파일을 live source와 비교했다. Calendar `calendar-view.tsx`의 연결된 빈 날짜 문구만 반영했고 이전/신규 해시를 evidence followupReview에 남겼다. `execution-panel.tsx`와 `project-execution.mjs`의 추가 readNotionSync/latestOutbox는 **보류**했다. outbox의 row version은 항목 내부의 버전이지 생성 순서가 아니어서, 오래된 applied version5가 새 pending version1보다 최신으로 선택될 수 있다. 현재 API에는 항목 생성순서/projectVersion이 노출되지 않아 사실을 추정하지 않았다. 이 두 변경의 채택은 별도 계약 보정이 필요한 차단이며 새 기능 개발은 시작하지 않았다. 기존 안정된 프로젝트 화면을 유지한다.

최종328개검증후Claude의추가2표시코드(`notion-settings-view.tsx`, `notion-settings.mjs`)와handoff문서변경도발견했다. 실제notion_remote/notion_requery/applied개수를추가표시하는변경으로검토했으며, 기존outbox의성공확인은이미가능하므로새표시기능을넣지말라는이번범위와코드동결에따라포함하지않았다. 해당원본해시/차이는followupReview.lateChangesReviewedNotIncluded에남겼다. 후보가Claude작업중최신전체와같다고주장하지않는다. frontend manifest는 이3변경 전 해시이므로 그대로 최신이라고 표현하지 않는다. 원본 manifest와 파일을 수정하지 않고, 승인된 변경1개를 후보에 직접 출처/해시와 함께 반영했다. Backend manifest는 backend87파일(안내 포함), fullSourcePayloadSha256은 후보399개 source파일 전체, runtimeFingerprint는 실행/빌드 입력240개, sourceArchive.sha256은 SOURCE_MANIFEST를 포함한 압축파일의 서로 다른 해시다. 전체 source 해시는 정렬된 `sha256  path\n`의 SHA-256이며 생성된 SOURCE_MANIFEST·설치본·dist·DB·환경값을 제외한다. 최종값은 `final-candidate-evidence.json` 참조. archive 자체는 Sites에 게시된 산출물이 아니다.

## 3. 확보한 검증과 실제 연결

- 이전286/22/HTTP13·백업복구·Google·날씨·YQ-23 실제 증거 재사용. 추가 Notion 쓰기/Calendar 생성·수정/복구 drill 없음.
- 마지막 AI 차단/fixture 보완/Calendar 후속 반영 이후 유효한 단일 전체 Pass 기록이 없어 사용자 지시대로 **최종 후보에서 전체1회 실행:328/328 Pass(기존327+AI차단1)**. 로그 `.sites-runtime/final-candidate-whole-after-ai.log`. 실패/skip0. 최종 runtime 지문과 결합한다. 새 합성/운영 데이터나 외부 쓰기 검증은 아니다.
- 최종 Calendar 후속 표시를 포함한 Workers build Pass(`final-candidate-followup-build.log`). 이후 문서 변경으로 빌드를 반복하지 않는다. schema·migration30파일은 이전 검증 소스 해시와 일치한다.
- 최종 문서 검증/diff/소스·manifest·artifact 비밀값 검사는 `final-candidate-evidence.json.verification` 참조.
- 실제 외부 증거는 **5218만**: Notion read22/pull 프로젝트 원본 불변, LOCAL ONLY 프로젝트 저장→outbox→preview→YQ-23 Next Quest 한건 apply/attempt1→notion_requery/applied. 승인값 유지, 추가 apply0. Google 기존 합성 일정 생성/제목수정→google_requery, 날씨 Workers/cache/지역 전환 검증 완료. 반복하지 않는다.

## 4. 직접 조사한 운영 기능과 차단 판정

연결된 Sites native 도구와 실제 ChatGPT Sites 관리 UI를 모두 조사했다. 운영 v51/active, custom 사용자1/외부0/auth client 있음은 유지된다. metadata의 account user ID와 runtime `oai-authenticated-user-id`를 같다고 가정하지 않는다. 기존 운영 홈이 preview에 자동 표시되며 legacy snapshot 조회시각을 갱신할 수 있어 DB byte 불변을 주장하지 않는다. 운영 mutation endpoint/SQL/secret 수정·source push는0이다.

실제 확인한 화면:

- `https://chatgpt.com/sites/appgprj_6ab690a738508191acc4057e5a2daf51/settings`: General·Only visible to you·Environment variables(기존secret은마스킹). 변수 추가/교체 기능은 실제 존재하지만 실행 안 함.
- 같은 Site의 `/database`: 테이블 선택·페이지 단위 행 조회·Previous/Next·Refresh만 확인. SQL/DDL·migration 이력·export·backup·restore 컨트롤은 없다. 내부 migration 테이블은 native overview에 나타나지 않아 이름을 추정해 rows API를 호출하지 않는다.
- `/analytics`: Unique Visitors/Requests/Page Views만 제공. 계정 요금·DBquota·청구 화면은 아니다.
- native version 목록: v51/v50/v49에 source SHA·saved archive·deployment ID가 있다. v51 archive128files/2,099,200bytes, hash `887851204f43469c40d55e6297ef385b0d9d7ee0054d986d09eefb1e6b7fb7b1`. 목록은 복구 후보 식별이며 실제 재배포/DB 복원 검증이 아니다.

| 판정 | 직접 확인한 결과 | 남은 최소 조건 |
|---|---|---|
| 해결됨 | 후보 hash 분리, 후속 UI 검토,328개 최종전체Pass·build | 현재 소스를 고정해 검토 |
| 해결됨 | 실제 Sites Settings·Database·Analytics 경로 및 private 설정 존재 | 승인 전 UI 값 저장/공유 변경 없음 |
| 권한/기능 부족 | source export/read-only credential 없음. 기존 credential도 안 반환됨. Sites 도구에는 임시 **write** credential 발급만 있음 | 소스읽기(fetch)에만 사용·메모리보관·push/자동배포금지 조건의 발급 예외를 사용자에게 질문했다. **답변 전 발급하지 않음**. 범위 밖 write권한을 읽기승인으로 간주하지 않음 |
| 권한/기능 부족 | 인증 runtime user ID를 보여주는 도구/기존 진단화면 없음 | 운영 source 확보 후 기존 인증된 읽기응답/진단 경로 유무 검토. 없다면 별도 승인된 관측 수단 없이는 확인불가. DB user_id·workspace accountID·local_seedy로 추정 금지 |
| 일부 해결 | DB12테이블과7테이블의 실제 열을 확인. 표본은 테이블당 최대1행의 값 형식만 수집해보고(내용/ID/owner값은 기록안함). source export/DDL/receipt는 아님 | constraints/index/실제migrator 이력·SQLhash·전체일관백업이 없으므로 migration/운영복원본 검증 차단 |
| 미해결 위험 | resource_items는 notes/source_url/due_date/parent_id/status/archived_at, library_items는 body/source_ref/goal_id/project_id/read_at/dedupe_key. 새조회는 library만 사용하며 resource_items를 읽는 후보코드/기존/resources경로가 없음 | 아래 자료호환 gate를 만족하기 전 사이트교체금지. 표본과이름만으로 같은객체/프로젝트연결로 치환하지 않음 |
| 사용자 설정 필요 | 운영 BE8 flag/owner allowlist와 Google env 없음 | runtime ID 확인 후 최소allowlist 준비. 현재는설정안함. 기존Notion토큰과읽기공유유지 |
| 사용자 설정 필요 | Google Console의 local client 일치/localhost5218 URI만 등록/운영URI없음 확인 | 승인후운영URI추가·운영환경secret/키·운영origin에서본인새동의. 로컬token/DB이식없음 |
| 일부 해결 | Google실제quota10,000프로젝트/min·600사용자/min·ExternalTesting1/100 확인 | Testing재동의제약·실제Sites/DB비용/복원권한은미확인 |
| 권한/기능 부족 | native툴/UI에일관DBexport·복원·물리DBID·요금·accountquota없음 | 사용자에게 실제 Cloudflare D1 관리접근이 있는지 확인 필요. Sites 관리DB가 그계정에있다고가정안함. 없으면 현재연결범위내실행경로없어배포보류 |

증거 `operating-blockers-audit.json`. 비공개 수집경로 `.sites-runtime/operating-readonly-export`는0700/Gitignored/bundle제외이며 **실제DB backup/export는0개**다. native rows API는최대25행/model projection에잘림가능성이있어전체pagination을이어도일관백업이아니다. 규모/부하/복구성을검증할수없는전체덤프는시작하지않았다. DB뷰어의행내용은보고서나소스bundle에저장하지않는다.

## 5. 사용자가 해야 할 최소 동작과 자료 호환 gate

현재 없는 “담당자/관리자”나 미확인 관리 메뉴를 전제로 하지 않는다.

1. **소스 접근 예외 답변:** 연결된 `create_source_repository_write_credential`의임시발급을 source읽기용으로만사용하도록 허용할지 결정한다. publish_on_push옵션은요청하지않으며 credential은메모리로만다룬다. 허용이없으면v51파일비교는차단이다. 코드수정/commit/push/배포승인으로확대하지않는다.
2. **DB 관리접근 유무:** 사용자가실제 Cloudflare계정의 Storage & databases → D1에서이Sites의DB를식별할수있는지확인한다. 보이지않으면무관한DB/개인계정에서대신실행하지않는다. 식별가능할때만계정·DB ID·read/export권한과일관export크기/한도를비공개로확인한다. 현재Sites UI만으로는receipt/DDL/backup을얻을방법이없다. raw token·DB내용을채팅에보낼필요없다.
3. 운영userID는현재표시화면이없으므로사용자에게“설정화면에서복사”하라고요구하지않는다. source의기존인증관측경로를먼저찾고, 없으면해당관측을위한별도운영변경승인없이는보류한다.
4. **운영변경승인후에만** 위확인된Sites Settings→Environment variables→Add variable에서 BE8_NOTION_ENABLED/BE8_NOTION_ALLOWLIST와Google설정을등록한다. 기존NOTION_API_TOKEN/NOTION_DATA_SOURCE_ID/Google로컬callback·키를덮어쓰지않는다. allowlist key는검증된운영runtimeID만사용한다. 승인readTargets/readPages·별도승인writePages·허용필드만정하고업무프로젝트대응을이름으로만확정안함.
5. Google Cloud→Google Auth Platform→Clients→YONGJU OS Local→Authorized redirect URIs에 **운영적용승인후** `https://yongju-os-control-center.yongju5138.chatgpt.site/api/calendar/callback`을추가한다. 기존localhost5218URI유지. 운영 `GOOGLE_CALENDAR_REDIRECT_URI`도동일하게맞추고CLIENT_ID/CLIENT_SECRET/CALENDAR_TOKEN_KEY는서버설정으로만관리한다. 운영origin에서본인OAuth를새로시작해state/PKCE/세션/DB가같은환경에서끝나야한다. 이미끝난5218동의나token을복사하지않는다. 운영화면배포전에는callback동작성공을주장하지않는다.

자료호환과운영복원 gate:

| 필드/역할 | 확인한 구조 | 지금 결론 / 복원본에서 필요한 검사 |
|---|---|---|
| ID·owner | 두모델에id/user_id 있음 | 동일객체/ID공간인지미확인. owner를보존하고title로합치지않음 |
| 본문 | legacy notes, 신규body/summary | 동일의미/길이/수정정책미확인. raw notes보존. 무조건body로이동하지않음 |
| 원문 | legacy source_url, 신규source_ref/source_service | URL정규화/중복정책차이. nullable원문과원본표기를보존 |
| 날짜/상태 | legacy due_date/status, 신규received_on/read_at | 기한을수신일이나읽음으로치환금지. 두원장의의미는source확보후확정 |
| 관계 | legacy parent_id, 신규goal_id/project_id·Lam별도링크 | parent_id가프로젝트라는증거없음. 관계종류/부모소유권/참조누락을복원본에서검사 |
| 보관 | 둘다archived_at | 날짜/active필터보존이필요. 자료를누락시키는UI변경을데이터삭제와혼동안함 |
| 신규조회 | API/search가library_items만조회 | 현재기존resource행은새자료API에포함되지않는다. DB보존만으로실사용보존완료가아님 |
| 변환/중복 | 신규dedupe_key NOT NULL, 기존없음 | table+legacyID+owner를근거로대응원장을검토. 제목/URL만으로중복삭제안함. 실제이관/새schema개발없음 |

v51source와일관export를얻은뒤에만신규임시SQLite/D1으로복원해DDL/index/FK/receipt·자료/메모/프로젝트/Lam/AI의ID/행집계/내용digest/관계·중복을비교한다. migration이력불명확하면추정receipt를넣지않는다. 확인된미적용suffix만적용하고재실행무변경과동일한집계/관계를검증한다. raw export/개인내용/암호화token은0700비공개경로에서만다룬다. **운영복원본이없어현재이검증은미실행/차단**이다. 기존빈fixture복구근거를대체증거로쓰지않는다.

## 6. 운영 적용 순서와 실패 처리 — 아직 실행하지 않은 계획

대상 Site `appgprj_6ab690a738508191acc4057e5a2daf51`, audience custom1/외부0 유지, D1 binding DB. 위 후보에서 승인된 source archive를 발행하되 현재 commit/push/save/deploy는 전부 금지다.

1. **출처/권한:** v51 source와 후보 파일별 diff, 실제 owner/호스팅 접근권한을 확정. 현재 운영 v51 saved version ID `appgprj_6ab690a738508191acc4057e5a2daf51~appgver_73e1e24845808191a94208a30893d4e3`와 archive provenance를 유지한다. saved archive 존재는 복구 실행 검증이 아니다.
2. **DB 보호:** 운영 export·schema·receipt·stable backup hash·관계/행 집계·bookmark를 안전한 위치에 확보. 운영 바깥의 별도 복원 DB에서 동일 schema/index/FK/owner·project/journal/resource ID/값을 검증한다. 운영 쓰기정지/유지보수 수단은 지원되는 호스팅 기능으로 확인해야 하며 별도 승인 없이는 활성화하지 않는다.
3. **migration 결정:** journal0000→0013의 SQL/snapshot/prevId/idx/tag/when을 유지한다. 실제 receipt가 확인된 **미적용 suffix만** 순서대로 적용. 예상은0005→0006→0007→0008→0009→0010→0011→0012→0013이나 운영 이력 확인 전 실행목록으로 확정하지 않는다. 이력 없는 DB에 receipt 추정 삽입/SQL 재실행 금지. life_projects owner UNIQUE 사전중복검사, FK 소유권, resource_items의 호환 계약이 모두 Pass여야 한다. 위반이면 원본 데이터 수정 없이 중단.
4. **외부 환경:** 운영owner 최소allowlist·secret/암호화키·운영callback을 준비. transport는 검토전 disabled 유지. 읽기와 쓰기 activation을 나누고 기존 사용자 쓰기 승인을 특정 preview에 결합한다. 자동 쓰기/Cron 없음. OAuth state/PKCE/세션/DB는 운영 한환경에서 생성·소비한다.
5. **실행 승인:** source fingerprint·생성할 pushed SHA/archive hash·정확한 migration suffix/DB ID·backup/restore 근거·비공개 access·비용을 한 건으로 제시하고 승인받는다. Sites의 공식 source helper는 commit/push를 수반하므로 그 Git 작업도 현재금지이며 최종승인에 포함되어야 한다. 지금 승인 요청 단계 아님.
6. **승인 후 게시:** 공식 Sites `site-workflow.mjs --project-id appgprj_6ab690a738508191acc4057e5a2daf51`에 승인된 source/check/build/archive 옵션을 stdin으로 전달하고, 저장된 정확한 source/archive로 owner-private 배포 API가 현재 custom owner-only 정책을 지원하는지 확인해 실행한다. audience를 넓혀 우회하지 않는다. **호스팅은 migration을 Worker 교체보다 먼저 적용할 수 있으므로** 실패한 게시에도 DB가 변했을 수 있다. migration receipt를 다시 확인하고 무조건 같은 SQL/archive 재시도하지 않는다.
7. **성공 확인:** 아래 private auth/화면/mobile smoke. Notion 기존 값을 GET으로 확인하고 새쓰기하지 않는다. Google는 운영OAuth 본인연결 후 조회만; 기존 합성일정 유지. 기존 자료/관계·기록 비교. 실패 시 새 source 활성화 중지/외부 transport disabled로 원격쓰기부터 차단하되 이 운영설정 변경도 승인된 대응범위에서만 실행한다.
8. **실패 복구:** migration 전 실패는 기존 v51 유지. migration 후 실패는 DB를 유지하고 승인된 호환 source/기능비활성화로 복귀하는 것을 우선한다. v51 재배포는 신schema 호환 복원본 검사 Pass일 때만. SQL rollback/DROP/데이터 삭제·무조건 Time Travel 복구 없음. 새데이터·원격결과 unknown은 보존하고 재조회한다. DB restore가 불가피하면 정확한 대상·시점·덮어쓸 행과 적용 이후 기록 보존/재조정안을 별도 승인받아야 한다. 로컬합성복구40테이블/14receipt 증거는 재사용하고 운영복구로 표현하지 않는다.

### 물리 DB 접근이 제공될 경우의 명령 형식 (미실행)

```sh
# DB 식별자와 계정이 소유자에 의해 확인된 뒤, 같은 승인범위에서만 사용
pnpm exec wrangler d1 info "$CONFIRMED_PROD_DB"
pnpm exec wrangler d1 export "$CONFIRMED_PROD_DB" --remote --output "$PRIVATE_BACKUP_PATH"
pnpm exec wrangler d1 time-travel info "$CONFIRMED_PROD_DB"
# schema/receipts 검사·별도 복원에는 지원되는 플랫폼 SQL/read/export 권한이 추가로 필요
# 기존 DB에 migrate 명령·time-travel restore·SQL rollback을 자동으로 실행하지 않음
```

binding `DB`는 실제 물리 database_id/계정이 아니다. 현재 호스팅이 관리하는 DB에 Wrangler 권한이 있다고 가정하지 않는다. 사용할 수 없으면 현재 연결 기능 외에 실제로 제공되는 export/restore 접근이 필요하다. 공식 Time Travel은 in-place 덮어쓰기이며 지금 금지된 사용자데이터 손실을 일으킬 수 있어 단순한 rollback 명령으로 제공하지 않는다.

## 7. Claude 화면 확인 절차 (추가 외부 쓰기 없음)

기존 Claude1440/834/390 화면·오류 주입 증거를 재사용한다. 최종 후보의 UI 변경은 그 검증된 최신 파일 그대로다. 5218 주소는 **기존 실연결 결과**를 보는 곳이고 새 후보 UI가 이미 떠 있다는 뜻이 아니다. 후보를 소유 환경에서 실행할 때만 그 origin을 치환한다. localhost mock은 LAN/공개로 열지 않는다.

| 주소·동작 | 확인할 것 |
|---|---|
| `/` → 로그인·프로젝트 열기 | 사이트 원장/집중/다음행동; 로그인 만료 안내·입력 보존. 운영에서는 익명·다른사용자 차단을 별도로 승인된 smoke에서 확인 |
| `/life` → 실행 패널 | 사이트 저장/Notion대기·미연결의 분리, 버전충돌 안내. 이번 최종 확인은 조회만 하고 업무데이터 저장 안 함 |
| `/weekly?week=2026-10-12` → 지난주 이동/뒤로 | KST월요일·직접URL 유지·제목/내용/관계/회고 표시. 저장검증은 기존격리fixture 근거 재사용 |
| `/library/<기존 승인 자료ID>` ↔ 프로젝트·`/lam-journal#lam-<id>`·원문 | 404/미확인/없음 분리, Lam anchor·브라우저뒤로. 새 fixture를 실제 DB에 넣지 않음 |
| `/settings` | 5218에 applied/Next Quest 승인문구·source=notion_remote/notion_requery 확인. 재적용/새preview/쓰기 버튼 누르지 않음 |
| `/calendar?date=2026-10-17&view=day` | 기존 합성 종일일정·Google출처/AsiaSeoul·다른날종료시간·URL유지. 새일정/수정/삭제/재동의 반복 안 함 |
| `/` 날씨/설정 | 기존 지역·출처/기준시각·대기/실패 라벨. 이번에는 외부조회/지역전환 검증 반복 안 함 |
| 390·1440 / 하단탐색·키보드·뒤로 | 선택·필터·날짜 유지, 가로넘침/가려진저장버튼/미연결·오류. 기존응답주입으로만 실패표시 확인. 실제 mobile기기의 비공개로그인은 운영배포 후 사용자확인 필요 |

## 8. 비용과 한도

- 실제 Google Console: Calendar API enabled/10,000프로젝트req/min/600사용자req/min. External Testing1/100, 무료체험77일 잔여 확인. 계정 upgrade·결제·할당량 증액·앱 게시 없음. [공식 Calendar quota](https://developers.google.com/workspace/calendar/api/guides/quota)는 표준사용 추가비용없음과 향후2026년 초과요금계획을 구분한다. 이를 영구무료로 보장하지 않는다.
- [D1 일반요금](https://developers.cloudflare.com/d1/platform/pricing/): Free 읽기500만행/일·쓰기10만행/일·총5GB. [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) 일반보존 Free7일/Paid30일. **Sites 실제계정의 플랜·DBquota·복구노출 여부는 미확인**이며 해당 수치를 Sites계정한도로 대체하지 않는다.
- [Open-Meteo 무료조건](https://open-meteo.com/en/pricing): 비상업용·분600/시간5000/일10000·월300000 호출, uptime보장없음. 개인용 서버캐시/제한 재사용. 개인 사이트 외 상업서비스 확대 시 재검토.
- Notion 실제account 사용량 계기·Sites 전체비용 조회권한은 없다. 승인대상·bounded수동요청/429정책을 유지하고 사용량/요금 근거 확보 전 비용0 확정하지 않는다. 새 AI 호출은 후보서버에서 차단했다.

## 9. 복구 실행 가능성의 현재 판정

- 일관성: 배포직전snapshot/export의읽기일관성·물리DBID·실제크기·잔여quota·동시쓰기처리를확인하지못했다. 현재툴/UI는그수단을제공하지않는다. 페이지별rows조회는backup대체가아니다.
- 복원대상: 로컬격리SQLite/D1실행공간은있지만운영일관backup이없다. 운영바깥복원시험은backup확보후가능하다. 원격임시DB생성/복원에는비용·대상·권한의추가확인이필요하다.
- 신schema+v51: v51파일과실제운영DDL/FK가없어실행가능판정불가. 새migration이additive라는사실만으로이전소스INSERT/UPDATE·자료표시·owner제약호환을보장하지않는다.
- 실패순서: migration전에는v51유지. migration후에는신규쓰기를멈출수있는승인된수단을먼저확보→변경후자료/원격unknown/원장을별도일관backup→실제호환시험Pass인소스만복귀한다. 호환이불가능하면복원본으로코드+DB한쌍검증→사용자가정확한DB시점/영향을승인한뒤에만DB복원과검증된소스활성화를수행한다. **현재는해당복구를실행할권한/경로/근거가없다.**
- 데이터손실: 배포전DB로복원하면그후작성한행/관계/outbox/Calendar작업기록이사라질수있다. 원격Notion/Google변경은DB복원으로되돌아가지않는다. 변경후backup·차이원장/ID/관계를보존하고수동재조정하지않으면복원승인요청불가. unknown쓰기재전송금지. 사용자데이터삭제/DROP/이력추정수정은계속금지다.
- 따라서현시점운영적용계획은**조건부절차**다. 실제source/backup복원근거없이“복구가능·배포준비완료”로승격하지않고,차단해소후에만Git/source/DB/설정/게시범위와실행·실패복구를합쳐승인요청한다.


## 10. 임시 source credential — 발급 전 설명, 현재 미승인

| 항목 | 확인 결과 |
|---|---|
| 서비스·실제 도구 | OpenAI Sites의 `sites_create_source_repository_write_credential(project_id, publish_on_push?)`. 이번에는 호출하지 않았다. GitHub 연결 토큰/기존 운영 토큰으로 대체하지 않는다. |
| 대상 | Site `appgprj_6ab690a738508191acc4057e5a2daf51`, 확인할 운영v51 source `55aff16d1d4b6ba42e4c8991f9c4caa44bc04c85`. 실제 Git provider/repository/branch는 발급 응답에서 확인해야 하며 GitHub라고 단정할 수 없다. credential 자체는 v51로 제한되지 않는다. |
| 권한 | 임시 repository **write** credential이다. 소스 push도 가능한 권한이며 readonly 선택지가 없다. `publish_on_push`를 요청하지 않아 자동 게시를 요구하지 않는다. 기존 게시 연결이 응답에 나타나면 사용을 멈추고 확인한다. 읽기 전용은 도구 권한으로 강제 불가, 실행 절차로만 제한한다. |
| 만료·철회 | 정확한 만료는 발급 응답 `token_expires_at`로만 확인 가능. TTL 지정/즉시 철회 도구가 현재 노출되지 않았다. 로컬 값 폐기는 원격 철회가 아니다. 필요하면 공식 지원으로 철회 방법부터 확인한다. |
| 보관·노출 | 승인 후에도 token은 메모리/단명 자식 프로세스의 제한된 전달로만 사용. 명령 인수·remote URL·Git config·credential helper·파일·로그·문서·bundle에 저장하지 않는다. trace/redirect를 끄고 반환된 정확한 remote origin에만 인증한다. source export는0700 비공개 경로, env/DB/token은 제외한다. |
| 허용 실행 | 발급1회→응답 메타데이터/만료 확인→지정 remote `ls-remote`/`fetch`→v51 SHA 고정 archive·파일비교만. commit/push/save/publish/운영변경 금지. 응답을 통째로 출력하지 않는다. |

향후 사용자가 선택할 **정확한 승인 문구**(현재 승인으로 취급하지 않음):
> Sites 프로젝트 appgprj_6ab690a738508191acc4057e5a2daf51의 임시 source repository write credential 1회 발급을 승인한다. 읽기 전용 권한 강제가 불가능하고 즉시 철회 기능은 미확인임을 이해한다. publish_on_push는 요청하지 말고 v51 SHA 55aff16d1d4b6ba42e4c8991f9c4caa44bc04c85의 소스 조회·비공개 export에만 사용한다. 토큰 저장·출력과 commit·push·운영 변경·배포는 승인하지 않는다.

기존 권한 조사: GitHub 연결의 해당v51 commit 조회는 이번에도422 No commit found였다. 코드 검색 응답에는 활용할 소스가 없었고 로컬 Git 이력에도 legacy resource handler가 없었다. 따라서 기존 권한만으로 v51 파일 확보 성공을 주장하지 않는다.

## 11. DB 소유 경로 · 사용자의 최소 확인 · 공식 지원 초안

1. [Cloudflare D1 관리 화면](https://dash.cloudflare.com/?to=/:account/workers/d1)에 **기존 계정으로** 로그인→계정 선택→Storage & databases→D1 SQL database. 이번 브라우저는 로그인 화면으로 돌아왔으며 실제 계정/DB는 확인하지 못했다. 비밀번호/API token을 채팅에 제공하지 않는다.
2. 해당 Worker가 계정에 보이면 Workers & Pages→실제 Worker→Bindings→D1 변수 `DB`에서 연결 DB UUID를 확인한다. 계정 ID와 DB UUID가 Sites 프로젝트/바인딩과 대응하는지 확인해야 한다. `DB`라는 변수명이나 이름만 같다는 이유로 확정하지 않는다.
3. 로컬 빌드의 `site-creator-d1`, `00000000-…` ID는 placeholder라 운영 DB 검색 근거가 아니다. 현재 운영 물리 DB ID/account ID는 미확인이다.
4. DB가 보이지 않으면 한 번의 확인으로 멈춘다. Sites 공식 문서/hosting manifest는 DB가 Sites를 통해 제공·연결됨을 보여 주지만 사용자의 Cloudflare 계정 소유라는 증거는 아니다. 새 계정/DB/유료 플랜을 만들지 않는다.

[공식 Sites 관리 안내](https://learn.chatgpt.com/docs/sites/managing-a-site), [Sites FAQ](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites)는 이전 버전 복귀가 **코드만** 복귀하고 DB는 되돌리지 않는다고 설명한다. 현재 도구에는 운영 DB export/복원 도구가 없으며, 공식 안내에서 일관 DB export 화면도 확인하지 못했다. 따라서 [OpenAI 공식 지원](https://help.openai.com/en/articles/6614161-how-can-i-contact-support)의 help.openai.com 오른쪽 아래 대화 버튼을 이용해 사용자가 아래 초안을 보낼 수 있다. **직접 발송하지 않았다.**

> 비공개 Sites 프로젝트 appgprj_6ab690a738508191acc4057e5a2daf51 / yongju-os-control-center.yongju5138.chatgpt.site / 운영v51의 읽기 전용 소스 및 DB 보존 경로를 문의합니다. source SHA는55aff16d1d4b6ba42e4c8991f9c4caa44bc04c85, D1 binding은DB입니다. (1) v51 source archive의 비밀값 없는 export 또는 임시 repository token의 만료·철회 방법, (2) DB를 관리하는 계정과 물리 DB UUID를 확인할 수 있는 방법, (3) 데이터·DDL·index·FK·trigger·migration receipt가 보존되는 일관 export와 시점/bookmark·크기·서비스 정지/비용 조건, (4) 운영 외 격리 복원 시험과 복구에 필요한 권한/지원 절차, (5) 실제 로그인 owner ID 확인 방법 및 계정의 저장/복구/요금 한도를 알려 주세요. 현재 운영 변경·복원·공개 범위 변경은 요청하지 않습니다. 원본 export가 필요하면 비공개 전달 경로와 범위를 먼저 안내해 주세요.

D1 권한이 실제 확인되면 [공식 export](https://developers.cloudflare.com/d1/best-practices/import-export-data/)를 사용하되 **export 중 다른 DB 요청이 차단**되므로 크기·일관성·정지 시간을 먼저 확인한다. 이번에는 실행하지 않았다. virtual table 제약이 있더라도 원본 테이블을 삭제하지 말고 지원 가능한 export를 요청한다. [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)은 운영 덮어쓰기이며 격리 clone 대체가 아니다. 무료7일/유료30일은 일반 조건일 뿐 Sites 실제 계정의 지원을 뜻하지 않는다.

## 12. 자료 호환과 Claude 보류2파일의 최소 해법

**자료 배포 차단 유지:** 운영 `resource_items`의 notes/source_url/parent_id/status/due_date와 신규 `library_items`의 body/source_ref/project_id/goal_id/read_at는 일대일 의미 대응이 확인되지 않았다. parent_id를 프로젝트라고 가정할 수 없다. 새 API는 library_items만 읽으므로 legacy 행이 DB에 남아도 화면에서 사라진다.

우선안은 v51의 기존 소유자 제한 자료 조회/API를 유지·재사용하고, 신규 자료와 별도 source 표기로 연결하는 호환 조회다. ID·본문/notes·원문URL·부모관계·보관일을 원형대로 보존한다. 검색 통합 시 source+원본ID로 화면 식별하되 DB ID를 바꾸지 않는다. v51 handler/enum/parent 의미와 복원본 관계를 확보한 뒤 격리 후보에서 구현한다. 대량 복사·합치기/추정 변환은 하지 않는다. 현재는 의미·관계가 불명확해 해당 코드 구현만 보류한다. 대안은 검증된 명시 변환이지만 dedupe/관계/owner 대응 합의가 먼저다.

**Claude 수정 계약(제안, 현재 API에 이미 있다는 뜻 아님):**
- 보류 파일은 `app/components/v2/project/execution-panel.tsx`, `lib/integrations/project-execution.mjs`. 후자의 max(row version) 선택은 오래된 applied v5를 새 pending v1보다 최신으로 표시할 수 있다. row version은 항목별 CAS 값이지 생성순서가 아니다.
- 현재 outbox 공개 응답에는 id/itemId/revision/version/base/desired/source/verificationBasis가 있지만 현재 프로젝트 revision에 대한 확정 바인딩이 없다. 오래된 applied는 “이전 적용 기록”으로만 보여 주고 현재 변경 성공으로 표시하지 않는다.
- 현재 프로젝트 변경 fields+값 digest 및 immutable outbox revision에 결합된 서버 판정이 필요하다. queuedProjectVersion과 재조회 검증 후 verifiedProjectVersion은 구분한다. apply가 프로젝트 version도 바꾸므로 두 version의 단순 동일 비교도 안전하지 않다.
- 현재 적용 성공 표시는 같은 대상/필드/변경 값·매핑/권한 revision에 대한 실제 `notion_remote`/`notion_requery` 증거가 있을 때만. mock/사이트 저장/이전 applied를 현재 원격 성공으로 치환하지 않는다. unknown은 대상의 후속 쓰기 보류를 우선 표시한다.
- Claude 수정본의 최소 확인: old applied/new pending·동률 row version·일부 필드만 적용·현재 미저장 변경·mapping 변경·unknown·mock 증거. 수정본은 아직 제공되지 않았으므로 해당2파일은 후보에 반영하지 않았다. 원본 변경/다른 채팅 발송 없음.

## 13. 화성시 · 이번 후보 delta 검증

사용자의5191 화성시 선택은 **그 환경의 로컬 설정**이며 운영 설정이 아니다. 후보 지역 목록에 없어서 기존 `GET /api/weather/locations` 목록에 화성시 대표 좌표(37.20,126.83; 사용자 정밀 위치가 아님)만 추가했다. 기존 설정 화면은 이 목록으로 선택지를 만들므로 UI 새 구현은 필요 없다. 기본 지역/저장된 owner별 설정/운영 지역을 덮어쓰지 않았다. 5191/5218 서버는 변경하거나 재시작하지 않았다. 최종 통합 후 사용자가 설정에서 화성시를 직접 선택한다.

관련 테스트1개는 화성시 선택 제공·기존 지역 보존·다른 사용자 격리·날씨 transport0회 실행을 확인했다(`.sites-runtime/hwaseong-choice-test.log`). 후보 build도 통과(`.sites-runtime/hwaseong-candidate-build.log`). 기존328/328·Notion/Google/날씨 실연결·격리 복구 증거는 기존 범위에 재사용하며 이번에 반복하지 않았다. 신규 선택 코드가 기존328개 실행 당시 포함됐다고 표현하지 않는다. 이번 변경4파일과 신규 해시는 evidence/bundle manifest가 기준이다.

## 14. 결정 가능한 두 경로 — 아직 생성/이전/게시 없음

| 항목 | A. 현재 Sites의 공식 지원/export 경로 | B. 별도 비공개 환경 검증 후 전환 |
|---|---|---|
| 데이터 | v51 source와 일관 DB export/receipt 확보→격리 복원→legacy 호환검사. 지원 수단 확보 전 차단 | 동일한 실제 자료 export가 필수. 새 환경만 만들어서는 자료 누락 문제가 해결되지 않음. ID/관계/암호화 자료의 키·변환 근거 보존 |
| 인증 | 현재 비공개 인증·실제 owner ID를 확인해 유지 | Sites 전용 인증 header가 외부에서도 동작한다고 가정하지 않음. 별도 비공개 인증과 owner 매핑 검증 필요. fixture ID/이메일 추정 자동 대응 금지 |
| 도메인/OAuth | 기존 Sites origin 유지, 운영callback 등록 확인·운영에서 새 본인동의 | 새origin과 OAuth redirect 등록/동의 필요. 기존 chatgpt.site 주소의 외부 DNS 이전 가능성은 확인 안 됨. 로컬 토큰 복사 안 함 |
| 복구 | v51+신schema 호환/별도 복원 검증 필요. 코드 버전복귀만으로 DB복구 불가 | 기존 사이트를 보존한 채 새 환경에서 복원검증. 실제 전환에는 쓰기정지·최종 delta 보존·복귀 시 이중원장 조정 계획 필요 |
| 비용/권한 | Sites 실제 DB관리/복구/요금은 지원 확인 필요 | 새 hosting/DB 계정 권한·무료 한도/추가 도메인 비용 확인 필요. 무료/비용0을 보장하지 않음 |
| 사용자 최소 동작 | 기존 CF 계정1회 확인 또는 위 지원초안 전달; source credential은 별도 선택 승인 | 먼저 동일한 source/일관 export 확보, 이후 대상/인증/비용의 별도 승인. 지금 새환경 생성·가입·이전하지 않음 |

현재 권장 순서는 A의 지원/export 가능 여부를 먼저 확인하는 것이다. A가 불가능하다고 확인되면 실제 자료 보존 경로를 확보한 뒤 B를 선택한다. 운영source/DB/복구 근거와 legacy 호환이 미확정이므로 **배포 승인 요청 단계가 아니다**.


## 15. Claude 프로젝트 적용 표시 통합 — 2026-10-16 후속

frontend manifest 전체 SHA-256은 `680bd265d1793e8f1983a120868b104d4ed7788e85c9b010dd74fb10ccc588d0`이며101개 payload 파일의 실제 해시를 검증했다. diff-vs-candidate에는 필수4파일(project execution adapter/panel·관련 test·FE 인계문서)과 선택2파일(notion settings adapter/view), 총6파일이 기재돼 있었다. 이6파일만 후보에 복사했다. 개별 복사전후해시는 evidence의 claudePanelIntegration에 보존한다. 기존 §2·§12의 보류 판정은 이번 안전 표시 수정으로 해소됐으며, 현재 값의 적용 완료를 판정하는 새로운 API는 구현하지 않았다.

- pending/conflict/unknown 등 열린 항목은 심각도 순서로 표시한다. 이는 현재 프로젝트 revision과 동일하다는 보장이 아니라 해당 링크의 진행 중 상태다. row version으로 최신 변경을 추정하지 않는다.
- applied + notion_remote + notion_requery만 **과거 적용 이력**으로 센다. 열린 항목이 없더라도 현재 값이 원격과 같다고 표시하지 않는다. outbox 조회 실패는 확인 불가다.
- 선택 설정2파일은 “재조회로 확인한 적용 N건 · 시각 기록 없음”만 표시해 채택했다. 최신 프로젝트 변경 성공을 나타내지 않는다. source/verificationBasis가 mock인 기록은 제외한다.
- `/life#projects`→“실행 상태 · Notion 반영”: 과거 applied v5+새 pending v1은 “Notion 전송 대기 · 미리보기 필요”, 과거 이력만 있으면 “전송 대기 없음 · 과거 적용 이력 있음”으로 분리된다. 현재 revision/변경필드에 결합된 적용 증거가 없으므로 **현재 적용 완료 확정은 계속 보류**한다.

후보에서 관련 project-weekly/integration-adapters 테스트15개 통과. Claude의 동일 해시 UI 소스와 GET 응답 주입 화면 증거(evidence-final/flows/panel-notion-*-390.png)를 대조해 재사용했다. 과거 applied+새 pending 화면에서 사이트 저장과 Notion 대기를 분리하는 것을 시각 확인했다. 후보에 새 서버를 띄우거나 실제 사용자 값을 바꾸지 않았다. 최종 후보 build와 문서검사는 별도 증거에 기록한다. 전체328개와 외부 연결 검증은 영향이 없는 범위에서 재사용하며 새 delta가 과거 전체 실행에 포함됐다고 주장하지 않는다.

backend 런타임·API·DB·migration은 이번에 변경하지 않았다. backend bundle manifest 변화가 있다면 이 단일 안내 문서 갱신 때문이며 frontend6파일은 backend bundle에 추가하지 않는다. 5191·5218·Claude 원본은 수정하지 않았다. 기존 운영 source credential 미승인, resource_items 호환과 일관 backup/격리 복원 차단은 그대로다. 재승인 없이 credential 발급·운영 변경·배포를 수행하지 않는다.
