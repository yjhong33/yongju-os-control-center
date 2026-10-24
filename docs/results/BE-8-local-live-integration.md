# 최종 통합 후보 검토 결과 — 최신

- 상태: **Partial — 로컬 후보 완료, 운영 적용 차단**.
- 작업: `.sites-runtime/be-8-local-persistence`, `codex/be-8-local-persistence`; 공통 HEAD e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82 + 보존 미커밋.
- 후보: `.sites-runtime/final-integration-candidate`. Claude UI/adapter 최신18파일 + Codex backend의 소유한 복사본. 소스별 hash·복사 안정성·최종 bundle/hash는 `final-candidate-evidence.json`.
- 변경: 수동 읽기에서 오래된 projectVersion의 outbox 초안 배제, 강제 stale-version 회귀; 기존 AI 실행 POST를 인증401/인증후410으로 차단(새AI·secret·DB접근 없음). schema/migration·원본/Claude·5191/5218 변경 없음.
- 검증: 최종 통합327 중319 Pass/8개 제외된 SQLfixture 누락 → 해당8개만8/8 Pass. 이후 AI차단 관련1개 Pass, 최종코드 Workers build Pass. 전체328을 단일 실행한 것은 아님. 기존 실제외부/복구 근거 재사용, 추가 외부쓰기0. 최종 문서/diff/manifest/비밀값검사는 evidence verification 참조.
- 운영 조사: v51/custom허용1/외부0·auth설정·DB12테이블·env revision12 재확인. Google Console에서 해당client일치/운영callback미등록·ExternalTesting1/100·실제quota10000/600분당 확인.
- 잔여위험/완료조건: v51 source 파일 미확보·runtime userId 미확인·DBschema/receipt/privateexport/복원권한 및 Sites실제quota 미확보. legacy resource_items와새library_items의 자료보존/표시 호환과 v51의신schema rollback을 확정할수없다. 해당증거전에는 migration/운영설정/게시를 실행하지 않는다.
- 인계/적용계획·필요한 사용자동작은 **remaining-deployment-plan.md 한곳**에서 유지한다. 계획을 준비했다는 이유로 배포준비완료/운영복구검증을 주장하지 않는다.

---

아래는 이전 단계의 보존 기록이다. 현재 상태와 다른 문구는 위 최신 결과와 단일 적용 계획을 따른다.

# Codex Result Report — BE-8 연결·복구·Claude 통합 지원

## Outcome

상태: **로컬 승인 범위 완료 / 운영 적용·배포는 Partial**. 5218 실제 Workers에서 Notion 읽기·승인한 YQ-23 Next Quest 쓰기·재조회·UI 성공을 확인했다. Google 조회/합성 일정 생성·수정과 날씨 성공 근거를 재사용했다. 최종후보build Pass/224산출물실제secret미포함 확인. 운영/5191 성공으로 확대하지 않는다.

작업 경로: `/Users/ray/Documents/ClaudeProjects/yongju-os-codex/.sites-runtime/be-8-local-persistence`; branch `codex/be-8-local-persistence`; HEAD `e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82` + 보존된 미커밋. 소유한 로컬 통합 복사본 `.sites-runtime/local-integration-5218`/localhost5218. Claude 원본·5191 서버·원 IMPL-01·backup/task-29-7ea7370은 수정하지 않았다.

## 최신 네 상태와 완료조건

| 상태 | 결과·주소·완료조건 |
|---|---|
| **실제 연결·사용 가능** | 5218 Notion read/pull 원본보존, YQ-23 Next Quest 승인문구 apply1/attempt1/notion_requery/UI성공. settings 및 실제YQ-23원문에서확인. Google합성일정/날씨 기존성공재사용,검증반복/삭제없음 |
| **사용자 미리보기 확인 필요** | 이번정확한YQ-23변경은명시승인·동일새preview·적용완료로추가확인불필요. 새업무Quest연결/다른변경은사용자대응·범위·미리보기별도확인 |
| **Claude UI 반영 필요** | 최신85file bundle/manifest/accepted hashes,관련9+1테스트와실제UI증거인계. 기존--check는85검사/10차이(이후문서변경포함최종manifest기준).Claude원본/5191미수정.변경된후보라벨/상태/특정화면만확인,token/DB/설정이전없음 |
| **배포 전에 해결할 항목** | v51 source파일diff·실제SiteuserId/운영allowlist·운영OAuth/secret·DBreceipt/resource_items포함backup/격리복원·계정quota/모바일·최종적용승인.운영테이블목록만읽었으며운영DB복구검증으로표현안함 |

아래 상세검증은단계별이력이다. 최신완료판정은이표와connection-preparation-evidence.json의yq23.apply/finalRuntimeCandidate/finalBackendBundle을따른다.

**설정/적용 안내 단일 원본:** docs/results/remaining-deployment-plan.md. 각 항목의 입력 위치·정확한 이름·대상/권한·완료확인, 로컬/운영 분리, 기존 이력 없는 DB의 비파괴 전환안, 모바일 확인 절차가 있다. 토큰·Google client secret·allowlist 입력 앱 화면은 없으며 서버 설정을 사용한다. 운영 secret 관리 UI 경로는 미확인이다.

## 변경 파일

이번에는 앱 backend·schema·migration·lockfile 변경 없음.

| 파일 | 목적 |
|---|---|
| scripts/verify-local-backup-recovery.mjs | 신규 임시 Miniflare만 생성하는 credential-free physical SQLite backup/restore·D1 복구 검증 |
| scripts/export-notion-api-bundle.mjs | 이전 accepted destination 해시를 누적 보존; 단일 안내와 마지막 UI 전체 검증 시점 명시 |
| docs/results/remaining-deployment-plan.md | 실제 설정 화면/없음·누락설정·7변경·순서·DB/host/모바일/차단 조건 정리 |
| TASKS/2026-10-06-be-8-live-verification-draft.md | 최신 범위 설계 Ready/Pass·부분완료 근거 |
| docs/results/local-backup-recovery.json | backup SHA256/40테이블 행수·복구 검증 |
| docs/results/deployment-readiness-environment.json | 비밀값 없이 Sites 등록상태·인증/범위·운영source 미확인 근거 |
| docs/results/local-integration-ui-refresh.json | Claude 읽기전용 source33파일/원본·복사 전후 SHA256 |
| docs/results/BE-8-local-live-integration.md, connection-preparation-evidence.json | 최종 결과/로그·bundle 해시/보존 근거 |

기존85파일 bundle의7변경은 transport3/test2/TASK1/설정안내1. 이번 수정은 마지막2문서이며 transport/API계약/SQL는 그대로다. 파일별 해시·acceptedExistingSha256·출처는 manifest, 순서는 README/설정안내. 백업/DB/secret/node_modules/build/임시 설정은 bundle 제외.

## 검증 결과

| 검증 | 판정/근거 |
|---|---|
| 기존286 전체·22transport·HTTP13 | 재사용. 각각의 기록/source hash 보존; 무변경 backend에 이유 없는 반복 없음 |
| 새로운 백업/복구 실행 | Pass: fresh credential-free D1→SQLite backup2파일→별도 restore→실제 D1 reopen;40테이블 값/DDL/인덱스·integrity/FK·14 receipts 보존·migrator 재실행 무변경 |
| 새 복구 관계/unknown | Pass: project↔weekly, target/mapping/link/base/preview/claim/intent/attempt/append-only ledger 보존. 다른 owner 조회 차단. 복구 unknown은 재조회, mock dispatch 추가0 |
| 최신 UI adapter tests | Pass13/13: integration-adapters.test.mjs/project-weekly-integration.test.mjs; 새 source에 필요한 범위만 |
| 최신33파일 통합 pnpm build | Pass. 이전 build와 달라진 실제 frontend 소스 때문에 이번1회 실행; 문서 변경으로 반복하지 않음 |
| pnpm validate:project / git diff --check | Pass. 최종 증거 connection-preparation-evidence.json |
| 브라우저 localhost5218 /settings | API 반영 후 대상 추가/기록 UI, Calendar 서버설정없음·연결disabled, 실제 날씨/지역목록 확인. 추가폼 열기 후속 시도는 기기절전 ERR_NETWORK_IO_SUSPENDED로 중단; 데이터 저장/외부 동의 안 함 |
| 운영 source 비교 | Sites metadata v51/source/archive 확인. 동일SHA 로컬 object없음/GitHub읽기404; 내용 접근불가→파일별 diff 미확인 |
| 실제 Notion/Calendar 앱 서버 | 설정/동의 대기,0회. connector Quest8/14/20 과거 읽기와 mock 결과를 서버 실제 성공으로 사용 안 함 |

전체286 당시와 최종 통합 transport/UI source가 다르다. 기존 통과를 현재 전체 통과라고 확대하지 않는다. **Claude UI 최종 통합 완료 시 전체 tests/*.test.mjs·validate:project·build·diff를 한 번** 수행하도록 README/안내에 인계했다.

## 완료조건 판정

- [x] 정확한 설정 위치/이름/범위/완료확인, 존재하지 않는 앱 secret 화면 안내 제거.
- [x] 기존 구현/contract 재사용·7변경 UI 영향/순서·source/bundle hash 확인.
- [x] 새 격리 DB backup→restore→재시작·데이터/관계/unknown 보존.
- [x] 운영 상태 읽기 조사·미확인 source를 명시·이력 없는 DB 적용안·host/cost/mobile 차단별 주체/완료조건.
- [ ] 실제 Notion/Google 연결 및 별도 test page/합성 일정 검증 — 설정/동의 필요.
- [ ] 최종 UI/운영source 비교/실데이터복구/운영인증·배포 — 별도 완료조건 필요.

## 가정과 잔여 위험

로컬 session(local_seedy)은 fixture이며 실제 배포 인증 제공자를 검증한 것이 아니다. backup 검증은 새 합성 데이터/Miniflare이며 기존개발/운영 복구는 검증하지 않았다. 암호화 OAuth 데이터 복구에는 같은 별도 서버키가 필요하다. remote exactly-once/원격원자성 보장 없음; unknown 자동 재전송 금지 유지. Notion Paused임의치환/Due예정일 매핑 금지. workflow publish/운영DB 적용은 실행하지 않았다.

## 외부 영향과 승인

운영env·DB·공개범위·commit/push/PR/merge/deploy 변경0. user 실제 데이터 수정/삭제0. 외부는 read-only Sites/GitHub metadata와 공식문서, 로컬 화면의 공개날씨 조회뿐. secret 값은 출력/문서/bundle에 보관하지 않았다. 서버 준비가 없는 연결만 보류했고 나머지 승인된 조사·복구·인계는 완료했다. 현재 배포 승인 요청은 아직 최종 운영source/DB/인증 검토근거가 부족해 보류한다.

## 후속 작업

사용자는 단일 설정안내의 누락 항목만 준비한다. Claude는 최신7변경 bundle --check 후 소유한 통합 대상에 적용하고 기존 화면을 재사용한다. Codex는 설정 완료 확인 후 허용된 실제 연결과 source/복구 차단만 이어간다. 다른 채팅에 메시지를 보내지 않았다.

## 2026-10-16 최신 네 상태 판정

- **실제 연결까지 사용 가능:**5218 Workers HTTP weather=current/open_meteo, 서울 합성 지역, basisAt=2026-10-16T00:30+09:00, 캐시 재사용 Pass. 지역은 사용자 승인 기본값이 아니다. 확인 주소: http://localhost:5218/settings 및 홈.
- **Claude UI 반영만 필요:**최신85파일 bundle에 callback 환경 분리 테스트와 TASK/단일 적용 계획의3변경을 반영. 앱 backend/schema/UI 런타임 변경 없음. 기존 build/286/22/HTTP13/백업 근거 재사용. Claude가 최신 차이를 적용하고 최종1440/390 및 최종 소스 전체검증1회를 수행한다. 화면 주소: settings/life/weekly/calendar.
- **사용자 설정·동의만 필요:**로컬 Notion token/test page 쓰기 allowlist, Google client ID/secret·본인 OAuth. 기존 callback/key/readTargets1/readPages3은 준비됐다. 실제 Notion 읽기/쓰기와 Google 작업은0회; runtime connection disabled/configured:false. 준비된 연결만5218 재시작 후 제한 검증한다.
- **배포 전에 해결할 위험:**v51 소스 내용 미확보/파일diff 미확인, 운영DB 백업·복구/호스팅 인증·OAuth callback·실제quota 미검증. 단일 계획에 공식source 확보수단의 제한, v51 version/archive/env/access 보존, 별도 격리DB 복원안과 영향·담당자/완료조건을 기록했다. 현재 운영 적용/배포 승인은 요청하지 않는다.

callback 결론: 로컬 시작은 **http://localhost:5218/api/calendar/callback**만 사용한다. 운영URL/5191 callback은 기존origin guard가503으로 차단하고 state저장/교환0회. 새 회귀1건Pass. nonce cookie/owner/state hash/암호화PKCE/refresh token은 동일5218 환경에서 검증·저장한다.5191 실행DB는 open files로 `.wrangler/isolated-0013`임을 확인했으며5218 DB와 별개다. 로컬fixture identity는 운영 본인 인증의 대체물이 아니다.

근거: connection-preparation-evidence.json의oct16절과 callback/runtime 로그. 운영 변경·5191 재시작·데이터 삭제·commit/push/PR/merge/deploy 없음. 설정 변경이 없어5218도 재시작하지 않았다. 최신manifest의 전체85파일은source/bundle/소유한통합복사본에서 일치한다. 새 준비 문서는 추가하지 않았다.

## 최신 설정 편집·날씨 지역 수정 결과

`.dev.vars`를 요청한 TextEdit에서 열었고 내용은 출력하지 않았다. mode0600/ignored/untracked/bundle제외이며 기존callback/key/allowlist를 덮어쓰지 않았다. 사용자준비완료를 기다리는 동안 Notion/Google 호출·서버재시작은 하지 않았다.

날씨 lib/weather/api.mjs의 cache claim만 최소수정: 새지역버전은 이전1분cooldown을 건너뛰되 동일지역cooldown과진행중claim을보존, null fetched_at fresh판정 제외. 관련 weather5테스트Pass, 실제5218 workerd에서합성 서울→부산→서울1분이내전환·cache재사용Pass·원래합성지역복원. 실패/대기data=null·이전payload미표시·늦은응답차단은격리fixture로검증. 실제외부실패를고의발생시키지않았으며mock오류와구분한다.

최신85파일 source/bundle/소유통합본해시일치. 변경은runtime1/test1/계약1/TASK1/단일설정안내1; schema/migration/UI변경없음. 이번 사용자지시대로 관련테스트·실제Workers검증·문서/diff만수행, 전체테스트/화면/빌드는반복안함. 기존배포build는이새weather변경의build증거로사용하지않으며배포시최종코드build가필요하다. Claude에이번변경때문에전체/화면재검증을요구하지않는다.

실제연결:날씨5218만성공. Notion/Google은설정·본인동의대기.5191은별도secret/DB/allowlist환경이며수정·재시작안함;5218 성공을5191성공으로표현하지않는다. 운영source파일diff/실제DB복구·인증/callback/계정한도는기존미확인상태유지,새추정없음. 다음동작은사용자준비완료후비밀값없는형식확인→5218만재시작→제한된실제연결검증이다. 근거:connection-preparation-evidence.json의weatherLocationFix절.

## 사용자 설정 완료 후 실제 서버 연결

비밀값없는형식확인후5218만같은DB로재시작.중복enable flag는마지막approved만남기고allowlist dotenv인용형식만정리했으며대상/페이지/필드값과token/key/callback은보존했다.

실제5218 Workers의Notion transport=live/readState=live_verified/속성조회200/항목조회200·22개(승인3페이지포함).Status=Not started/In progress/Done,Next Quest=rich_text,Due=date.프로젝트값digest읽기전후동일.매핑/프로젝트대응자동확정안함;writePages0으로원격쓰기0회.

Google configured=true/not_connected.직접URL자동열기차단후같은origin settings의Google로연결을통해계정선택화면정상열림.본인계정선택/동의는사용자에게인계하고자동수행안함.실제Google조회/일정쓰기는아직미검증.근거:connection-preparation-evidence.json의settingsActivated와소유통합폴더의ready-connections-evidence.json.5191/운영DB/배포변경없음.기존테스트/빌드반복안함.

## Google 실제 연결·사용자 흐름 완료

사용자OAuth동의후5218앱서버의primary실제조회Pass.신규합성일정만생성·제목수정·Google재조회일치Pass(source=google_remote/verificationBasis=google_requery).2026-10-17종일 **YONGJU 연결 검증 · 로컬 합성 · 수정 확인**,종료2026-10-18배타,Asia/Seoul.합성일정은삭제안함.기존일정변경/삭제/초대/알림0.확인주소 http://localhost:5218/calendar?date=2026-10-17&view=day.

같은5218 local-d1의owner일치·소비OAuth state1·암호화verifier/token존재·성공합성작업2를readonly복사본에서확인.민감값출력없음.실제실패/철회/unknown을만들지않고기존mock정책근거재사용.5191/운영연결로확대해석안함.앱코드변경/전체검증/빌드반복없음.다음은Notion테스트page공유·쓰기allowlist·사용자매핑/프로젝트확인과preview수동적용이며업무쓰기없음.근거:connection-preparation-evidence.json googleLive.

브라우저 실제확인:5218의2026-10-17일보기에서연결됨/Google Calendar기본캘린더출처와합성종일일정수정제목이표시됨.초기클라이언트로딩상태를완료상태로사용하지않고API반영후확인했다.이로컬Calendar흐름은API와UI모두확인,운영/5191은여전히별도다.

## YQ-23 실제 미리보기 — 사용자 확인 대기

상태Partial.실제5218앱서버에서승인Quest datasource·실제pageID/parent/inTrash·YQ-23/title유일1개확인.설정private백업후그page만readPages/writePages추가(4/1);token/기존readTargets/Google설정/key/callback값보존검증.5218만재시작,5191/운영미변경.

합성 LOCAL ONLY 연결 검증 프로젝트에만연결,Next Quest rich_text매핑확정.현재Not started는앱상태로임의치환안하고상태쓰기보류,Paused생성/Due매핑없음.실제pull22항목/source=notion_remote/dispatched0/프로젝트원본전후동일.합성프로젝트로컬저장→outbox→previewed까지완료.변경전Next Quest빈값→`YQ-23 연결 검증 — 수동 적용 확인`.원격쓰기0,사용자확인대기.10분preview만료/원본·매핑변경시거부/새확인,unknown재조회만.다른프로젝트값동일.

최소backend보강은읽기응답questId/notionStatus와서버catalog필드선택2파일이며쓰기정책/schema/migration/UI불변.관련transport9/새HTTP계약1Pass,문서/diffPass.전체/Google/복구반복없음.85file source/bundle/소유통합본해시일치.구체적변경목록·manifest해시는connection-preparation-evidence.json의yq23절.최종Claude인계는remaining-deployment-plan.md한곳에유지하고Claude폴더읽기전용--check만수행(85검사/10차이/미적용).

운영official metadata조회에서bindingDB/12사용자테이블·legacy resource_items확인,사용자행/토큰/SQL·변경0.신규library/Notion/Calendar/weekly테이블없음.이목록으로receipt추정안함.운영source파일diff/실제인증userId/운영allowlist/OAuth/DB이력·백업복구·계정한도는계속차단.배포승인요청전그근거가필요하다.이미성공한Google합성일정은그대로보존했다.

## 승인 적용 최종 결과

YQ-23(3fa1b1c9b6f380e9962ff3b6145076df) Next Quest 빈값→`YQ-23 연결 검증 — 수동 적용 확인` 명시승인후실행. 만료preview갱신시대상/속성/before/desired동일확인. apply1회/attempt1, applied/notion_remote/notion_requery, 원격재조회일치. Status Not started전후동일. Due/body/relation/다른page를요청에포함안함.값복원/페이지삭제없음. UI의성공/보낸뒤재조회일치문구확인.

최종runtime소스236파일지문 `82720ecbe4ab512b903a2975338d7d40150afdb88d0570dda73c80b309e1eacf`,HEAD e6a7ef0e76c56d32ae2af64e78ff4baa14b5eb82+미커밋. 이전build후Quest ID보강이있어현재후보build1회수행Pass,224산출물actual secret/token/key없음. 전체테스트/Google/backup복구반복없음. 문서validate/diffPass. bundle최종manifest해시와파일별목록은finalBackendBundle참조. 최종인계/적용안내는remaining-deployment-plan.md한곳이다. 운영source/DB/실제owner·quota/복구차단이남아운영적용·배포승인을요청하지않는다.
