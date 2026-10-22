# Codex Result Report — GRANTS-NOTION-01

## Outcome

- 상태: Partial — 구현 및 로컬 검증, 운영 권한/왕복 확인 진행 중.
- 공식 공개 공고 → Notion 수집 전용 속성 → Notion 재조회 → 앱 지원 사업 목록을 연결했다. 기존 수동 공고·사용자 확정값 보존.

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| lib/projects/grant-sources.mjs | 고정 공식 출처의 목록/상세/날짜/양식 수집, 차단·형식 변경 구분 |
| lib/projects/grant-notion.mjs | 정확한 DB의 schema/owner/중복 키 검증과 제한 writer/reader |
| lib/projects/grant-sync.mjs | owner 캐시·동시성 lease·만료·실패 보존·정기/수동 API |
| worker/private-api.mjs, worker/cloudflare.ts | 인증 API 및 기존 일간 Cron 연결 |
| app/components/v2/project/notion-grants.tsx, patent-project-workspace.tsx | Notion 목록·자동 재조회·공식 양식·오류 표시 |
| tests/grant-notion-sync.test.mjs | parser·Notion 계약·실제 격리 D1·권한·실패 검증 8건 |
| docs/GRANTS_NOTION_SYNC.md | 원장/주기/제한/복구 운영 계약 |

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| pnpm validate:project | Pass | 13개 문서 |
| pnpm exec tsc --noEmit | Pass | 최종 통합 소스 |
| TASK 테스트 | Pass | 8개, 공식 날짜·첨부/사용자 보존/부분·중복/unknown write/owner/lease/cache |
| node --test tests/*.test.mjs | Pass | 최종 통합 소스 479개 Pass. 빌드 병행 최초 실행의 dist 삭제 경합 1건은 빌드 종료 후 전체 재실행으로 해소 |
| pnpm build | Pass | 데이터 없는 private shell 6개. 기존 route 분류/manifest 경고 유지 |
| 공식 출처 | 부분 확인 | K-Startup/MSS 공개 페이지 실제 읽기. Modoo Vercel checkpoint 차단, 우회 없음 |
| 실제 Notion | seed 생성 확인 | 2026 모두의 창업 2차(마감) 4011b1c9-b6f3-8150-ad5d-d9f4bd7243ca. 날짜·공식 원문·양식 링크 |
| 운영 배포/왕복 | 진행 중 | 아래 후속 기록 참조 |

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
- Notion token 이름은 기존 Worker에 존재하지만 새 DB 읽기/쓰기 capability는 runtime 확인 필요.
- Notion 키는 unique constraint가 아니며 앱 lease 외부의 사람이 동시에 같은 키를 만들면 중복 감지로 멈춤.
- 별도 알림 발송/지원 신청 없음. 앱 내 추적 범위.

## 외부 영향과 승인

- 사용자 지시한 동일 비공개 Worker/공고 DB에 한정. 새 리소스·migration·모델 API·비용·메일 발송·신청/제출·삭제·공개 변경 없음.
- 기존 서버 전용 NOTION_API_TOKEN 재사용. 비밀값을 출력·저장하지 않음.
- 인증·권한 확대가 실제 필요하면 해당 동작만 사용자에게 요청.

## 후속 작업

- 동일 Worker 배포 후 실제 앱/Notion 결과와 잔여 차단을 기록한다.
