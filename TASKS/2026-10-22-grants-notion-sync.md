# TASK — GRANTS-NOTION-01

## 상태
- 상태: Completed — 실제 왕복 검증 및 KST 날짜 경계 보완 배포 완료
- 담당: Codex
- 사용자 요청: K-Startup/모두의 창업을 정기 확인해 Notion 공고·기한·양식을 갱신하고 앱에 자동 반영.
- 기준: mobile-deploy d220b32, 독립 codex/grants-notion-sync-20261022. 기존 worktree 변경 보존.

## 1. 목표
공식 공개 공고 → 제한된 수집 작업 → 기존 Notion 공고·기회 DB → 앱 지원사업 화면의 실제 왕복 경로를 구현한다.
## 2. 현재 상태
기존 공식 출처/마감 Cron·project-programs UI·Notion token 이름이 있다. 사용자 연결 후 새 DB runtime 읽기·갱신 검증 완료. 모두의 창업은 보안 화면을 반환해 MSS 공식 공고를 대체 근거로 사용한다.
## 3. 입력
AGENTS/자율진행/제품/아키텍처/상태/결정/운영/개발정책, 기존 program API·Worker·테스트, 실제 Notion DB b392145a-b62f-4149-9177-065f881365a0, 사용자 PDF(과거 탐색 기준).
## 4. 흐름
기존 일간 Cron에서 수집→Notion upsert→Notion 재조회→owner-scoped 캐시. 앱 진입/복귀/표시중5분에 읽기 재확인. 수동 재확인도 제공.
## 5. 요구사항
공식 원문/게시일/접수일/마감/양식 링크 분리, 같은 공고 키 중복 방지, 사용자 검토·마감 수정을 scraper로 덮어쓰지 않음. 보안차단/빈 결과/부분 조회/쓰기 결과불명 구분. app project ID 검증.
## 6. 데이터
기존 notion_snapshot 캐시와 lease용 scope 재사용, migration 없음. Notion 수집 전용 속성 추가만. 앱은 원문 field와 사용자 field를 구분해 Notion에서 읽음; 기존 앱 수동 원장 보존.
## 7. API
별도 /api/project-programs/notion GET/POST에 owner-scoped Notion cache 상태/수동 sync 경로 추가. 수집기는 고정 HTTPS 출처만, Notion은 정확한 data source만.
## 8. 경계
사용자가 요청한 해당 Notion DB 자동 쓰기와 같은 비공개 Worker 배포 범위. 기존 token 재사용, 신규 모델/API 비용/메일/신청/제출/삭제/공유 없음. 새 capability·직접 로그인은 실제 필요한 단계만 요청.
## 9. 오류
요청 timeout/본문 크기/페이지 수 제한. lease로 겹침 차단. create unknown은 키 재조회 후 다음 실행에서만 복구. 실패는 마지막 성공 캐시 유지, 시각/부분/오류 표시.
## 10. 순서
계약→parser/Notion transport/cache/scheduler→기존 API/UI 연결→fixture/실출처 검증→최종 검증→동일 Worker 배포·실제 왕복.
## 11. 검사
parser 날짜·첨부·차단/악성URL, Notion pagination/중복·사용자보존/권한·unknown, owner/lease/cache 실패, 앱 표시. 최종 전체 tests/*.test.mjs, 타입, validate:project, build.
## 12. 완료조건
- [x] 실제 Modoo 공식 대체 공고 Notion 등록과 원문/양식 재조회(사용자 연결 후16:52 KST runtime 갱신, PDF/HWPX 앱 표시).
- [x] 재실행 중복 없음·Notion 수정→앱 갱신·실패 시 캐시 유지(17:01 재실행200, 고유키5/공고5 유지, 준비자료 수정 앱 표시).
- [x] 정기 실행 연결·마지막 성공/실패 표시·원문 링크(실제 일간 최초 실행은 미관찰).
- [x] 최종 검사 및 실제 배포/미확인 경계 기록(ee7d61d / CI39745720231 / 482 Pass).
## 13. 제외
캡차 우회, 로그인된 사이트 scraping, 신청·제출·결제, 생성형 API, 전수 공고 보장.
## 14. 결과
CODEX_RESULT_TEMPLATE.md, docs/results/GRANTS-NOTION-01.md.
## 15. 중단
권한 부족·보안 차단은 우회하지 않고 독립 구현 계속. 운영 schema 변경·비용·신규 리소스는 범위 밖.
## 설계 검토
Pass: 기존 cache/cron/UI 재사용, 일간1회 bounded deterministic agent, Notion 사용자 필드와 수집 전용 field 분리. 실패·부분·중복·보안 게이트 검증. runtime 권한 및 실제 갱신·재조회 성공 확인.

## 실제 결과
Completed: 사용자 연결 후 실제 공고5건 갱신·양식 표시·Notion 수정의 앱 반영·재실행 중복 방지 확인. KST 날짜별 일간 실행 보완도 동일 비공개 Worker 배포 완료(ee7d61d, CI39745720231, 482 Pass). 외부 출처 일부 timeout/차단은 partial로 표시하며 기존 자료 보존. 최초 실제 자정 Cron 실행은 미관찰. docs/results/GRANTS-NOTION-01.md 참조.

## 2026-10-22 후속 설계 검토
사용자 연결 완료 후 실제 read/write/양식 표시/Notion 준비자료 수정 반영 확인. 수동 확인 후 24시간 미만의 다음 자정 Cron이 건너뛰어지는 조건을 KST 달력 날짜 기준으로 수정한다. 기존 동일 Cron/Worker/DB/권한 범위. Pass, 경계 시각 및 같은 날짜 중복 실행 검증.
