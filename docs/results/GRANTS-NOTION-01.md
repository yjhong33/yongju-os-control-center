# Codex Result Report — GRANTS-NOTION-01

## Outcome

- 상태: Completed
- 공식 공고 → Notion 수집 전용 속성 → 앱 지원사업 화면의 실제 갱신·재조회·양식 표시를 확인했다. 사용자 검토와 준비자료를 보존한다.
- 동일 비공개 Worker 배포 완료: ee7d61d132ee233bb20efcd6841243b2aa681808, 2026-10-22T08:13:26Z.

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| lib/projects/grant-sources.mjs | 고정 공식 출처의 날짜·양식 수집, 차단·부분 실패 구분 |
| lib/projects/grant-notion.mjs | 정확한 DB의 reader/writer, 공고 키 중복 감지, 사용자 필드 보존 |
| lib/projects/grant-sync.mjs | owner 캐시·lease·실패 보존·KST 날짜별 일간 실행 |
| worker/private-api.mjs, worker/cloudflare.ts | 인증 API와 기존 일간 Cron 연결 |
| app/components/v2/project/notion-grants.tsx, patent-project-workspace.tsx | 자동 재조회·공식 양식·오류 표시 |
| tests/grant-notion-sync.test.mjs | parser·Notion·격리 D1·KST 날짜 경계 검증 11건 |
| tests/oidc-fixture.mjs | 합성 토큰 시계 경합 보완, 운영 인증 계약 유지 |
| docs/GRANTS_NOTION_SYNC.md | 주기·원장·제한·복구 계약 |

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| pnpm validate:project | Pass | 13개 문서 |
| pnpm exec tsc --noEmit | Pass | 최종 통합 소스 |
| TASK 테스트 | Pass | 11개, 날짜·첨부·사용자 보존·중복·unknown write·owner·lease·cache·KST 경계 |
| node --test tests/*.test.mjs | Pass | 최종 소스 로컬 및 CI 482개 Pass, 0 Fail |
| pnpm build | Pass | 최종 소스, 기존 manifest 경고 유지 |
| 운영 배포 | Pass | Actions 39745720231 성공, private 인증 gate 통과 |
| 실제 Notion 및 앱 | Pass | 16:52 KST 실제 5건 갱신, 17:01 재실행 API200·메모 반영·중복 없음 |
| 공식 출처 | 부분 확인 | Modoo checkpoint와 일부 요청 timeout. MSS 공식 대체 공고 사용, 기존 자료 보존 |

## 완료조건 판정

- [x] 공식 공고의 원문·날짜·구조화 양식이 Notion 및 앱에 표시된다.
- [x] 실제 재실행 후 공고5건/고유키5/수집해시5 유지, 사용자 검토 상태 보존.
- [x] Notion 준비자료 수정이 앱 재조회에 반영된다.
- [x] 매일 00:00 KST Cron 연결, 앱 진입·복귀·표시 중5분 재조회 및 실패 표시.
- [x] 최종 검사 및 동일 비공개 Worker 배포 완료. 최초 실제 자정 Cron은 미관찰로 구분한다.

## 가정

- 활성 patent 프로필이 정확히 하나인 현재 개인 앱 대상. 다중 프로필이면 자동 쓰기를 중단한다.
- 목록당 최대20개 링크와 실행당 상세5개 제한으로 전수 탐색을 보장하지 않는다.

## 잔여 위험

- Modoo 직접 수집은 보안 화면으로 차단되어 MSS 공식 공고로 보완한다. 일부 공식 사이트 timeout은 부분 실패로 표시하고 마지막 자료를 유지한다.
- 최초 실제 자정 Cron 실행과 운영 환경의 신규 공고 생성 POST는 미관찰. 기존5건 PATCH·재조회는 실제 확인했고 신규 생성·결과 불명 복구는 테스트로 검증했다.
- Notion 키는 unique constraint가 아니다. 외부에서 중복 키를 만들면 감지 후 쓰기를 중단한다.
- 실제 화면은1155px에서 확인했다. 390px 모바일 검증으로 주장하지 않는다.

## 외부 영향과 승인

- 사용자 지시한 동일 비공개 Worker 및 공고 DB 범위. 새 비용·리소스·migration·생성형 API·메일·신청·제출·삭제·공개 변경 없음.
- 기존 서버 전용 token 재사용. 비밀값을 출력하거나 코드·문서에 저장하지 않았다.
- 필요한 추가 사용자 설정: 없음. 기존 연결로 실제 읽기·갱신 확인.

## 후속 작업

- 첫 자정 Cron의 실제 실행 여부는 이후 운영 기록에서 확인한다. 수동 수집과 동일 파이프라인 및 날짜 경계 테스트는 통과했다.
- 되돌리기: 같은 Worker의 이전 배포7d45649로 복귀 가능. Notion 자료 삭제 불필요.
- 원본 worktree 및 main/Sites source는 변경하지 않았다. 증거 문서 후속 commit은 배포 소스와 구분한다.

## 운영 증거

- 앱: https://yongju-os-private-trial.yongju5138.workers.dev/projects?id=388577df-3477-42f0-a34b-8c6a539fbce1&pt=grants
- CI: https://github.com/yjhong33/yongju-os-control-center/actions/runs/39745720231
- 운영 허브: https://www.notion.so/4001b1c9b6f381a1b350eaf20d849554
- 실제 왕복 화면: docs/evidence/grants-notion/live-roundtrip.png
- 최초 왕복은7d45649 배포에서 검증했고 KST 날짜 경계 보완은ee7d61d에서 검사·배포했다. 오후 수동 수집이 다음 자정 실행을 막지 않도록24시간 간격 대신 KST 날짜를 비교한다.
