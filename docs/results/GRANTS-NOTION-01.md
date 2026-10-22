# Codex Result Report — GRANTS-NOTION-01

## Outcome

- 상태: 실제 왕복 검증 완료 — 사용자 연결 후 read/write/양식/Notion 수정 반영 확인. KST 일간 경계 수정 배포 중.
- 공식 공개 공고 → Notion 수집 전용 속성 → Notion 재조회 → 앱 지원 사업 목록을 연결했다. 기존 수동 공고·사용자 확정값 보존.

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| lib/projects/grant-sources.mjs | 고정 공식 출처의 목록/상세/날짜/양식 수집, 차단·형식 변경 구분 |
| lib/projects/grant-notion.mjs | 정확한 DB의 schema/owner/중복 키 검증과 제한 writer/reader |
| lib/projects/grant-sync.mjs | owner 캐시·동시성 lease·만료·실패 보존·정기/수동 API |
| worker/private-api.mjs, worker/cloudflare.ts | 인증 API 및 기존 일간 Cron 연결 |
| app/components/v2/project/notion-grants.tsx, patent-project-workspace.tsx | Notion 목록·자동 재조회·공식 양식·오류 표시 |
| tests/oidc-fixture.mjs | 합성 토큰의 request-frozen clock 초 경계 경합 수정. 실제 인증 검증은 그대로 |
| tests/grant-notion-sync.test.mjs | parser·Notion 계약·실제 격리 D1·권한·실패 검증 10건 |
| docs/GRANTS_NOTION_SYNC.md | 원장/주기/제한/복구 운영 계약 |

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| pnpm validate:project | Pass | 13개 문서 |
| pnpm exec tsc --noEmit | Pass | 최종 통합 소스 |
| TASK 테스트 | Pass | 10개, 공식 날짜·첨부/사용자 보존/부분·중복/unknown write/owner/lease/cache |
| node --test tests/*.test.mjs | Pass | 최종7d45649 CI 전체481개 Pass/0 fail(실제 built Worker 포함). 최종 feed 배분/합성 로그인 시계 보완 검증 완료. 로컬 과부하 일괄 실행의 로그인/DB timeout 2건은 각각 원인 보정 및 격리 재실행 Pass(18개+3개). 빌드 병행 최초 실행의 dist 삭제 경합 1건은 빌드 종료 후 전체 재실행으로 해소 |
| pnpm build | Pass | 데이터 없는 private shell 6개. 기존 route 분류/manifest 경고 유지 |
| 공식 출처 | 부분 확인 | K-Startup/MSS 공개 페이지 실제 읽기. Modoo Vercel checkpoint 차단, 우회 없음 |
| 실제 Notion | seed 생성 확인 | 공식 출처 확인5건 등록(모두의 창업3건·K-Startup2건), 원문·접수기간/시간·첨부 링크. 마감/보류/후보 구분. runtime 자동 등록 증거가 아닌 connector 등록. |
| 운영 배포/왕복 | 배포 Pass / 권한 차단 | 7d45649768b0d4ee582a4cf2369c9090c832c4c7 / Actions39741171274 성공(2026-10-22T07:35:53Z). 실제 앱에서 notion_permission_required. 기존 Quest Read check는 같은날16:06 KST 성공. |

## 완료조건 판정

- [x] 공식 출처 제한 수집과 Notion 수집 전용 schema/seed 등록.
- [x] 합성 원장으로 중복 방지·수정 반영·실패 자료 보존·owner 격리.
- [x] 기존 매일 00:00 KST Cron 연결 및 앱 진입/복귀/표시 중 5분 읽기 구현.
- [ ] 운영 runtime 권한·실제 writer→Notion→앱·직접 Notion 수정 반영.

## 가정

- 활성 patent 프로필이 정확히 하나인 현재 개인 앱을 대상. 다중 프로필이면 자동 쓰기 중단.
- 일간 목록당 20개 링크/상세 5개 한도는 전수 탐색이 아님.

## 잔여 위험

- Modoo 직접 수집은 보안 차단. 동일 프로그램 MSS 공식 검색/공고 대체.
- Notion token은 기존 Quest를 실제 읽었으나 새 공고 DB의 runtime 접근 권한이 없음. Notion 공고·기회 DB에서 기존 앱 연결을 추가해야 함.
- Notion 키는 unique constraint가 아니며 앱 lease 외부의 사람이 동시에 같은 키를 만들면 중복 감지로 멈춤.
- 별도 알림 발송/지원 신청 없음. 앱 내 추적 범위.

## 외부 영향과 승인

- 사용자 지시한 동일 비공개 Worker/공고 DB에 한정. 새 리소스·migration·모델 API·비용·메일 발송·신청/제출·삭제·공개 변경 없음.
- 기존 서버 전용 NOTION_API_TOKEN 재사용. 비밀값을 출력·저장하지 않음.
- 인증·권한 확대가 실제 필요하면 해당 동작만 사용자에게 요청.

## 후속 작업

- 사용자에게 공고·기회 DB의 ⋯ → 연결에서 현재 앱의 기존 Notion 연결 추가(읽기/새 공고 생성/수정)를 요청했다. 비밀값 재입력·새 토큰 생성은 요청하지 않음. 완료 후 수동 수집→Notion 재조회→앱, 두 번 실행 중복 없음과 Notion 수정 반영을 검증한다.
- 일간 Cron 최초 실제 실행은 아직 관찰하지 않았으며 운영 성공으로 표시하지 않는다.
- 실제 viewport855px 화면에서 오류 표시·가로 넘침 없음 확인. 390px override는 실제 적용되지 않아 모바일 확인으로 계산하지 않음. docs/evidence/grants-notion/permission-855.png.

## 최종 운영 인계

- 배포: https://yongju-os-private-trial.yongju5138.workers.dev/projects?id=388577df-3477-42f0-a34b-8c6a539fbce1&pt=grants
- CI: https://github.com/yjhong33/yongju-os-control-center/actions/runs/39741171274 (source7d45649, 481 pass/0 fail, private gate Pass).
- Notion 초기 자료: 5 records/5 unique 공고 키/has_more=false 재조회. 수집 hash를 비워 최초 runtime writer가 공식 구조화 양식 필드를 채우도록 함.
- 운영 결과: 기존 Quest Read check 성공, 새 공고 DB 권한 부족. UI에서 성공 시각을 만들어 표시하지 않음.
- 새 DB 연결 권한 허용 전에는 실제 동기화 완료·정기 실행 성공으로 보고하지 않는다.
- 원본 worktree 및 main/Sites source는 수정하지 않았다. 증거 문서 후속 commit은 배포 source와 구분한다.

## 사용자 연결 후 실제 검증 · 2026-10-22

- 사용자 연결 완료 응답 후 기존 앱 read 성공(16:51 KST).
- 16:52 실제 공고 수집으로5건 모두 수집 해시 및 구조화 양식 링크 갱신. Notion 직접 재조회5건/고유키5/해시5. 사용자 검토 상태 보존.
- 새 공고의 필요 자료에 지난 모집의 PDF/HWPX 검토 메모를 기록하고17:01 API200 재조회에서 앱 반영 확인. 앱 원문/Notion/HWPX/PDF 링크 표시.
- 재실행 후5건/고유키5 유지. 공식 사이트의 일부 요청 timeout·Modoo checkpoint는 partial로 표시하고 기존 자료 유지. 일부 UI 요청은 일시 실패 후 정상200으로 재확인했다.
- 권한 추가나 비밀값 입력을 다시 요구하지 않았다. 로컬 Wrangler 진단 계정은7403 권한 거부라 재시도하지 않고 실제 앱과 Notion 검증을 사용했다.
- 공고 수집의 중복 제한을24시간 간격에서 KST 달력 날짜로 수정: 낮 수동 수집이 다음 자정 Cron을 건너뛰지 않으며 Cron의 밀리초 차이에도 매일 실행. 새 경계 테스트 포함482개 전체 Pass/타입/문서/build Pass.
- 런타임 동작은 기존 배포7d45649에서 확인했고 날짜 경계 수정 소스는 후속 배포로 구분한다. 최초 일간 Cron 실제 실행은 아직 관찰하지 않았다.
- 증거: docs/evidence/grants-notion/live-roundtrip.png (실제 viewport1155px).
