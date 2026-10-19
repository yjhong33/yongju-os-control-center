# TASK — BE-8 실제 연결 검증 초안

## 상태

- 상태: Partial — 2026-10-19 제한 가드·0014·시험 Worker 배포 완료. live Notion 적용/Calendar write scope 재동의 및 실제 자료 export는 사용자 세션/공식 export 경로 대기
- 담당: Codex backend / 사용자 권한 확인

## 2026-10-19 통합 승인·설계 검토

최신 사용자 지시가 이 초안의 과거 PR #45/Q1~Q6/자격증명 교체 선행 조건을 승인 범위 내에서 대체한다. 현재 승인에는 기존 동일 시험 Worker/D1, append-only 비파괴 migration(백업·격리 복원·기존 데이터/관계 보존을 선행), 기존 본인 Sites 자료의 비공개 읽기/export, 정확히 지정된 YQ-23 합성 프로젝트의 `Next Quest` 단일 값 쓰기, Calendar 본인 소유 기본 캘린더의 제목에 `YONGJU 연결 검증 · 합성`이 포함된 합성 일정 생성·수정이 포함된다. 업무 Quest, 기존 일정, 본문/관계/삭제/참석자/알림, 공개 범위·운영 Sites·5191·5218 변경은 계속 제외한다.

설계 검토 Pass: 기존 BE-8 preview/claim/requery와 Calendar idempotency/etag/unknown 원장을 재사용한다. Worker의 외부 쓰기는 server-side 시험 모드에서만 열고, Notion은 하드코드된 page/property/value와 매번 원격 schema의 property 이름·형식을 확인한다. Calendar는 정확한 `calendar.events.owned` grant 및 서버 synthetic-only guard가 모두 있어야 하며, 앱이 만든 성공 create intent와 private operation marker가 일치하는 일정만 PATCH한다. 인증·사용자 범위·allowlist·preview/version 검사는 유지한다. 기존 시험 D1의 0014 적용은 별도 backup→격리 restore 증거를 확보한 뒤 완료했고, DB migration 이력과 row 보존을 다시 확인하기 전 재실행하지 않는다. 기존 Sites resource export/관계 대응을 확보하지 못해 실제 자료 복사는 미착수로 유지한다.

완료조건: 실제 외부 성공은 `google_remote/google_requery` 또는 Notion server apply/requery만 증거로 인정한다. session 만료·현재 remote preview 없음·scope 불일치·`read_only` mode이면 해당 live 작업은 fail-closed 대기이며, mock 테스트는 실제 연결 완료를 뜻하지 않는다.

### 2026-10-19 실행 결과

Notion exact-page/property/value guard, Calendar saved-scope read/write separation 및 app-created synthetic event-only PATCH guard 구현. 최종 349/349 전체 테스트, build, project validation, diff check 통과. 시험 D1 `0014` 적용 후 migration list pending 0. 동일 Worker version `f70faa4f-c618-46ff-9e31-3fcfc30428e2`에 synthetic-only mode 배포, 비인증 HTML/API/private static 경계 응답 확인. 로그인 브라우저에는 본인 로그인 화면이 열려 있음. session이 없어 현재 Notion preview/apply/requery와 Calendar OAuth write-scope 재동의를 아직 수행하지 않았다. 운영 Sites 원본 자료의 완전한 export/restore 역시 제공자 도구에서 확보하지 못해 자료 복사는 하지 않았다.

## 목표와 선행 조건

실제 Notion 읽기/쓰기 승인, 대상 allowlist, integration 권한, 사용자 Q1~Q6 답변과 확인된 schema/property/option mapping을 별도로 받아 검증한다. 권장 답을 승인으로 저장하지 않는다. secret 제공·보관은 별도 승인 절차이며 이번 작업에서는 읽지 않았다. PR #45 전체 승인을 이 초안이나 로컬 테스트로 대체하지 않는다.

## 검증 설계 제안

처음에는 명시적 한 대상 read만 검증하고, 별도 쓰기 승인 후 허용 세 속성(status/next_action/planned_on)의 한 항목 preview/requery/patch/requery를 검토한다. fixture evidence와 live evidence를 분리한다. 원격 CAS/원자성/exactly-once를 보장하지 않는다. dispatch intent 이후 timeout/503/연결 중단/저장 실패는 unknown으로 기록하고 자동 반복 patch를 하지 않는다. 재조회 불일치는 새 확인만으로 성공 또는 미적용으로 단정하지 않는다.

증분 읽기의 timestamp 동률·페이지 변경·opaque cursor 무효화·권한 철회·검색 부재는 별도 실제 문서/fixture/live 근거가 필요하다. 사용자 행 삭제 근거로 사용하지 않는다. 비용·권한·데이터 변경과 운영 DB/Cron/배포는 각각 승인 경계를 분리한다.

## 완료조건

- [ ] 별도 사용자 승인·Q1~Q6 실제 답·대상/권한/매핑 확인·Ready.
- [ ] live transport의 최소 권한/허용 요청/오류 정규화·unknown 보존 검토.
- [ ] 읽기와 쓰기의 독립 증거 및 사용자 데이터 보존 확인.
- [ ] 로컬·전체 검증 후 별도 운영/배포 승인.

이번 실행에서는 문서 초안 외 아무 외부 동작도 하지 않는다.

## 2026-10-08 설계 검토 · Pass (로컬 구현 범위)

사용자 추가 승인은 기존 Quest 읽기·매핑, 서버 최소 권한, 별도 테스트 페이지의 사용자 미리보기 확인 후 properties 쓰기를 허용한다. PR #45 전체·Q1~Q6·운영 DB·배포 승인이 아니다. 기존 D1/outbox 정책 재사용. 이번 backend 수직 범위는 프로젝트 status/next_action/planned_on 편집 및 outbox 적재, 사용자별 주간 제목/내용 CAS 저장, 기존 library API를 통한 프로젝트 자료/원문 조회다. 전체 IMPL-02 단계 플랫폼이나 frontend 구현은 포함하지 않는다. 기존 초안의 미승인 문구는 위 추가 승인 범위에서 superseded다.

실제 schema에서 Paused와 예정일 속성이 없어 임의 매핑 금지. 업무 Quest 수정은 사용자가 대상·매핑·preview 확인하기 전 보류. 테스트 페이지/서버 credential이 미준비면 실제 쓰기만 보류하고 로컬 구현 계속. append-only 0011은 현재 0010 이후 생성하며 기존 SQL/snapshot/journal 항목을 보존하고 임시 D1만 검증한다. 비밀값과 live payload는 변경 묶음에서 제외.

## 실행 결과 (2026-10-08)

로컬 backend 구현/관련 검증 완료. live TASK는 실제 MCP 읽기 완료, server credential/allowlist·test page·사용자 preview 확인이 없어 실제 쓰기 및 server 활성화는 Partial. 주간은 backend 완료, 화면 통합 미완료. 증거: docs/results/BE-8-live-user-flow.md. Ready 설계 범위의 구현만 수행했으며 미완료 범위를 완료로 확장하지 않는다.

## 2026-10-08 남은 사용자 기능 승인과 설계 검토

상태: Ready. 최신 사용자 요청은 프로젝트/주간/자료 기존 코드 재사용, site-primary 읽기 정책, 대상 내 항목 목록, 무료 개인 날씨, Calendar 서버 OAuth/조회/수동 생성·수정, 격리 D1과 통합 bundle·배포 준비를 승인했다. 운영 DB/배포/원본 작업 폴더 수정은 제외한다.

검토: owner 인증·CAS·append-only 신규 migration·암호화 OAuth state/token·서버 지정 transport·Calendar primary 및 owned scope·참석자/삭제/알림 차단·외부 쓰기 intent와 unknown 재조회·날씨 캐시를 채택한다. 실제 secret와 OAuth 동의가 없으면 해당 live 검증만 보류한다. 기존 테스트의 전체 재실행은 최종 한 번이며, PR 병합을 로컬 착수 조건으로 요구하지 않는다.

완료조건: 관련 D1 HTTP/경합/보존 테스트, 최신 API 계약과 일관된 bundle, 전체 테스트/문서/build/diff 최종 증거. Notion 공유 권한 재승인 요청 없음. API와 Claude UI 연결 및 실제 외부 연결은 각각 판정한다.

## 2026-10-08 최신 결과

승인된 로컬 backend 구현·최종286/286·문서/build/diff 검증 완료. API 계약과 bundle 갱신. 외부 설정/실연동/Claude UI 연결/운영 DB·배포는 완료와 분리해 Partial로 유지한다. 주간 관계/회고는 기존 제목·내용 보존하고 optional 지원, Lam 원문은 기존 자료 참조만 저장한다. 상세 증거: docs/results/remaining-user-features.md.

## 최신 추가 승인 검토와 실행 (2026-10-08)

Ready 유지. 로컬 서버 설정·소유한 통합 복사본·격리 D1, 승인 Quest 읽기/별도 테스트 properties 쓰기, 사용자 OAuth 동의 후 합성 Calendar 검증까지 허용한다. 원본/Claude 폴더·운영 DB·배포는 제외한다. 기존286개 통과 증거와85파일 해시를 재사용하고 변경한 transport만 관련 검증한다.

실제 Workers에서 redirect:error 미지원이 확인되어 세 transport를 manual로 수정한다. 인증 요청의 3xx는 따라가지 않으며 쓰기는 unknown으로 분류한다. 로컬 통합 HTTP·실제 날씨/캐시·최종 통합 build 완료. Notion 서버 credential/테스트 페이지와 Google client/사용자 동의가 없어 해당 실제 검증은 보류한다. 현재 결과는 docs/results/BE-8-local-live-integration.md, 유일한 설정/적용 안내는 docs/results/remaining-deployment-plan.md다.

## 설정·복구·최종 통합 지원 (최신 승인)

Ready 설계 검토 Pass 유지. 사용자 최신 승인은 로컬 safe integration/서버 설정, 새 격리 DB backup→restore, 승인 대상/별도 test page live 검증과 본인 Google OAuth/합성 일정, 배포 준비다. 기존 DB/운영 적용/commit/push/PR/merge/deploy는 제외한다. 신규 schema/API/날씨 구현 없이 기존 기능 재사용한다.

새 격리 D1의 physical backup/복구/재시작·40테이블/14 migration receipts·관계·unknown 재조회-only 검증 Pass. Claude 최신 frontend33파일의 소유한 통합 복사본 반영, 관련 adapter13테스트/최종 UI source build Pass.286·22·HTTP13 과거 증거를 해당 범위로 재사용한다. UI 최종 통합 완료 시 현재 변경된 transport/UI source에서 전체 검증1회를 Claude에 인계한다.

서버 secret/allowlist/test page와 Google client/본인 동의가 미준비여서 실제 Notion/Google server 연결은 보류. 운영 source SHA read-only 확인했으나 파일 내용 접근 불가/정확한SHA GitHub404로 파일별 diff 미확인. 통합/복구 근거가 있다고 운영 인증/DB 적용·배포까지 완료로 확장하지 않는다. 최신 네 상태·주체/완료조건은 docs/results/BE-8-local-live-integration.md, 설정/적용 안내 단일 원본은 remaining-deployment-plan.md.

### 2026-10-16 런타임·callback 환경 검토

최신 승인 범위 Ready/Pass 유지.5218/5191 실제cwd·D1 open files 대조, local/production callback 분리와 state/PKCE/owner/DB 일치 확인. 기존 origin guard 재사용하고 새 mismatched callback 회귀1개만 실행해 Pass. 기존286/22/13·backup복구는 반복 안 함. local secret/test page·Googleclient/동의는 미준비여서 실제Notion/Calendar는 보류, 설정 변경 없어 서버 재시작 없음. 운영source는 provenance만 확인/파일diff 미확인 유지. 단일 설정/적용안내에 환경표·운영 보존/대체 검증 범위를 반영한다.

### 설정 파일 열기·날씨 지역 전환 수정 승인

Ready/설계 Pass: 최신 사용자 요청은5218 secret 편집기 열기와 준비 후5218만재시작, 날씨 지역 변경 cooldown 최소수정을 승인했다. .dev.vars를TextEdit로 열었으며 내용출력없음/Gitignore·미추적·bundle제외 확인. 기존callback/key/allowlist 덮어쓰기 없음.

날씨 cache claim의지역버전 조건·null freshness만 수정. 새지역의이전cooldown무효/현재claim유지/동일지역제한/늦은응답차단/이전payload미표시를 관련5테스트와실제5218 Workers 서울→부산→서울로검증Pass. schema/API/UI변경없음. 기존전체/화면/복구검증반복안함; 이변경만으로Claude에반복요구안함. 실제Notion/Google은사용자준비완료후형식검사·5218재시작·본인동의로진행.

### 사용자 설정 완료 후 live 읽기

사용자준비완료→비밀값없는형식확인→enable중복/allowlist인용정리(값보존)→5218만재시작.실제Notion schema/item조회Pass/live_verified/22항목·승인3페이지확인,사이트프로젝트digest읽기전후동일.원격쓰기0.프로젝트대응·매핑은사용자확정대기이며추정안함.Google configured=true이나사용자OAuth동의대기,실제Google연결미검증.쓰기allowlist0으로테스트쓰기만보류.기존테스트/빌드/복구반복없음.

### Google 실제 OAuth/합성 일정 완료

본인동의후5218 callback/동일owner DB·소비state/암호화PKCE/token저장확인.실제primary읽기와새합성종일일정2026-10-17생성·제목수정·Google재조회일치Pass/sourcegoogle_remote/google_requery.기존일정수정/삭제/초대/알림0.합성일정은보존.실제실패·철회·unknown강제테스트안함(기존mock증거재사용).5191/운영미변경.앱코드변경없고전체테스트/빌드반복없음.Notion테스트쓰기/사용자대응확인은계속대기.

### YQ-23 실제 쓰기 미리보기 범위 검토

Ready/설계Pass.사용자지정테스트항목은제목+YQ-23+실제pageID/parent유일성으로확인하고그page만보존된private allowlist에추가.읽기응답에server선택questId/원본Status를추가했으며기존쓰기정책/DB변경없음.9transport+1새HTTP계약검증Pass.합성프로젝트/Next Quest매핑/실제pull원본보존/저장→queue→preview까지완료.빈값→YQ-23 연결 검증 — 수동 적용 확인,사용자확인전원격쓰기0.상태Not started임의치환/Paused생성/Due매핑없음.만료/원본변경/권한/매핑충돌시중단,unknown재조회만.독립운영metadata조회에서DB12테이블/legacy resource_items확인,사용자행/SQL/변경없음.운영migration·source/userId/복구/계정한도미확인차단유지.기존Google/전체테스트/복구반복없음.

### 사용자 승인 YQ-23 적용 완료

정확한한page/Next Quest빈값→승인문구명시승인에따라원격값대조→동일새preview→apply1/attempt1→notion_requery일치/applied확인.원본Status동일,그밖의property/body/relation/page쓰기없음.실제UI성공문구확인.테스트값/페이지/Google합성일정보존.승인된로컬실연결범위완료;업무연결추정안함/운영배포차단유지.전체테스트/Google/backup복구반복안함.최종후보build는이전build후추가된identity소스를반영해1회확인한다.

## 최종 통합 후보와 운영 적용 조사 승인

Ready / 설계 검토 Pass. 최신 사용자는 Claude 원본 읽기와 manifest 대조, 소유한 독립 후보 복사본 구성, 변경 범위 검증, 운영 메타데이터의 읽기 전용 조사를 승인했다. 오래된 outbox 초안의 비결정적 수동 읽기 충돌 판정은 현재 프로젝트 버전에 결합해 수정한다. 운영 source/DB/설정 변경·배포·Git mutation 및 외부 추가 쓰기는 제외한다. 기존 실제 연결·복구 증거는 재사용한다. 통합 후보 fingerprint/새 manifest와 차단 판정은 단일 remaining-deployment-plan.md에 기록한다.

### 최종 후보 검토 결과

로컬 최종 후보 구성·충돌 재현 수정·AI 실행 차단·관련 검사·최종 Workers build 완료. schema/migration 변경 없음. 기존327 통합 테스트 중319 Pass와 누락fixture8개 관련 재실행8/8, 마지막AI차단1개 Pass를 구분 기록한다. 운영Console의Google callback 미등록/Testing·실제quota 확인 완료. 운영source 파일·인증runtime ID·DB 이력/export/복원·Sites실제quota는 도구기능/권한 부족으로 Partial이다. 배포 조건 미충족이며 승인 요청/운영 변경 없음. 최종 증거는 final-candidate-evidence.json 및 단일 remaining-deployment-plan.md.

### 운영 차단 해소·화성시 최소 확장 승인

Ready / 설계검토Pass 유지. 이번 범위는 credential 미발급 상태의 권한/만료/철회 설명, 기존 권한의source조회, DB공식관리/export/복원경로·자료호환최소안·Claude표시계약의단일인계와 후보지역목록의화성시1항목 추가다. 기존328/328·외부/복구증거를재사용하며추가코드는지역목록과그관련fixture검증만실행한다. 기존원본/Claude/5191/5218·운영설정/DB·credential발급·Git원격변경·배포금지. 자료의의미/관계미확인은실제행이동없이차단을유지한다.
