# Codex Result Report — UX-18

## Outcome
- 상태: Partial — 구현·Claude 통합·검증 진행, 원격 설정 테이블 적용 승인 대기
- 한 줄 결과: 홈·프로젝트·Gmail·지원사업·LAM 개선을 기존 private trial 앱에 통합한다. 실제 자료 조사와 저장·배포 성공은 별도로 판정한다.

## 변경 파일
| 파일 | 변경 목적 |
|---|---|
| lib/life/display-settings-api.mjs, app/api/display-settings/route.ts, worker/private-api.mjs | 계정 공유 순서·외형 설정, CAS·권한·실패 처리 |
| db/pending/0024_account_display_settings.sql | 원격 미적용 설정 테이블 후보, 공식 migration chain 무변경 |
| lib/gmail/content.mjs, diary-pptx.mjs, import-store.mjs, api.mjs, workspaces-api.mjs | 본문·첨부 LAM 섹션 수집, 라벨 연결·진행·동기화 안전성 |
| lib/gmail/schedule-extract.mjs, lib/projects/project-mail-actions-api.mjs | 명시 마감 자동 내부 태스크, 변경·불명확 후보·출처 |
| lib/lam/journal-api.mjs, lesson-parse.mjs | 학습탭 section metadata·원본 관계·기록 보존 |
| lib/projects/grant-unified.mjs, program-api.mjs | 출처 통합·정확 관계·한국어 표시 계약 |
| Claude UX-18 frontend | 홈 편집·프로젝트 정보·라벨·일정·지원사업·메모 UI |
| tests/ux18* | CAS·격리·실제 built Worker·브라우저·파서 회귀 |

## 검증 결과
| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| 실제 메일·앱 조사 | Pass | docs/results/UX-18-source-audit.md; 앱8교안/마지막10/2, 다이어리19건 |
| backend 영향 검사 | Pass | 설정·지원사업8, Gmail/LAM 관련29 |
| pnpm validate:project | 진행 | 최종 소스에서 수행 |
| 전체 tests/*.test.mjs | 진행 | 최종 build 이후 built Worker 포함 |
| 타입·lint·build | 진행 | 최종 통합 후 순차 검사 |
| 390/1440 브라우저 | 진행 | 최종 built Worker·합성 격리 D1 |
| 승인 범위 배포 | 진행 | 기존 codex/mobile-deploy Actions만 |
| 실제 메일 앱 반영 | 진행 | 배포 후 기존 Gmail 읽기 수집 경로 실행 및 학습탭 확인 |

## 완료조건 판정
- [x] 기존 구현·실제 메일·UI·승인 조사, Ready 설계와 계약 작성.
- [x] 계정 공유 순서·CAS·아이콘·색상 backend 구현과 로컬 테이블 검증.
- [x] Gmail 라벨 ID·원본/첨부·중복 정책 재사용, 학습 섹션/첨부 파서와 guard 구현.
- [x] 지원사업 정확 연결과 한국어 표시 계약.
- [ ] Claude 최종 소스 통합·최종 전체 검증·배포.
- [ ] 실제 학습 자료 저장·재수집 안전 결과 확인.
- [ ] 원격 설정 테이블 적용 — 기존 승인 밖이므로 자동 실행 안 함.

## 가정
- 기존 사용자/메일당 프로젝트 1개 정책 보존. 다른 프로젝트에 연결된 원본을 이동하거나 삭제하지 않는다.
- 새 프로젝트는 계정 순서 끝, 보관 위치는 저장 원문에 보존하고 복원 시 복귀.

## 잔여 위험
- account_display_settings 미적용이면 503 schema_required. 순서/외형은 기본 표시이며 저장 성공으로 보고하지 않는다.
- 기존 프로젝트 내부 일정은 날짜 단위(project_steps.due_on)다. 명시 날짜의 마감만 자동 추가하고 시각·상대날짜·변경/취소는 근거와 함께 확인 후보로 남긴다. 시각 일정 자동 확정까지 완료라고 보고하지 않는다.
- PPTX는 LAM 슬라이드 발췌이며 없는 퀴즈·정답을 생성하지 않는다. 학습일 불명확 자료는 날짜 연결 필요로 남긴다.
- Gmail Cron 없음. 화면 방문/복귀/표시중5분 기존 갱신만이며 브라우저가 닫힌 상태의 자동 업데이트는 제공하지 않는다.

## 외부 영향과 승인
- 메일 발송·Gmail 라벨/읽음/삭제·외부 Calendar 쓰기·새 AI 호출·새 비용·공개 확대·영구 삭제 없음.
- 기존 같은 비공개 Worker만 배포 가능. main 병합·원격 migration 실행 없음.
- 비밀값을 소스/문서/클라이언트에 저장하지 않음. 실제 원문 fixture 저장 없음.
- 필요한 승인: 같은 trial D1에 신규 account_display_settings 테이블 1개 생성. 정확한 DB binding/ID·최근 백업·복원·비파괴 사전확인 후 db/pending/0024_account_display_settings.sql 단일 파일만 적용. 기존 행/테이블 변경이나 삭제 없음. 세부 조건 docs/contracts/ux-18-home-projects.md.

## 후속 작업
- 승인된 범위의 구현·검증·배포를 계속하고, 원격 테이블 적용만 사용자 경계로 남긴다.
