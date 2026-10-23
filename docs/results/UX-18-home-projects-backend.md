# Codex Result Report — UX-18 홈·프로젝트 backend 하위 작업

## Outcome
- 상태: Partial — backend 구현·격리 검증 완료, UI 통합과 승인된 원격 schema 적용은 미완료.
- 계정별 홈 순서와 프로젝트 preset을 version CAS로 저장하는 API를 추가했다. 기존 description 수정·메모 보관/복원 API를 재사용한다.

## 변경 파일
| 파일 | 변경 목적 |
|---|---|
| lib/life/display-settings-api.mjs | 정확한 순열·계정 격리·버전 경쟁·membership 변경 방어, archive/restore 안정성, preset 기본값 |
| app/api/display-settings/route.ts | 인증된 GET/PUT |
| drizzle/0024_ux_18_account_display_settings.sql | 사용자 승인된 additive account display settings migration |
| docs/contracts/ux-18-home-projects.md | Claude UI 계약 |
| tests/ux18-display-settings.test.mjs | 저장·경쟁·격리·schema·preset 검증 |

## 검증 결과
| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| node --test tests/ux18-display-settings.test.mjs | Pass | 3/3, 격리 SQLite에 현재 정식 migration+pending 적용 |
| node --test tests/journal-archive.test.mjs tests/life-data.test.mjs tests/project-execution-weekly.test.mjs tests/ux18-display-settings.test.mjs | Pass | 21/21 (preset 추가 전 2 신규 tests 포함), 기존 메모·프로젝트 19 tests 회귀 없음 |
| targeted eslint, node --check | Pass | 오류 없음 |
| pnpm validate:project / pnpm build | Pending | 부모 통합 소스에서 수행 |

## 완료조건 판정
- [x] 계정 공유 순서 저장 계약, CAS·실패 시 원본 보존, 보관/복원, 새 프로젝트 뒤에 추가
- [x] ID 검증, preset, pinned 기존 컬럼/소비처 유지, description·메모 기존 API 확인
- [ ] Claude UI 통합·모바일/웹 실제 확인
- [ ] 실제 계정 저장 검증(원격 schema 미적용)

## 가정
- 사용자의 홈 섹션 편집 대상은 Today / Next Actions / Needs Attention 3개. 날짜·날씨·주간컨셉은 기존 상단 맥락 유지.

## 잔여 위험
- 공통 설정 저장소가 없어 신규 테이블이 필요하다. 미적용 환경은 503 schema_required로 명시하며 저장 성공이나 기기간 공유 완료를 주장하지 않는다.
- 기본 아이콘은 folder, 기본 색상은 ID hash의 안정적 preset이다. 사용자 preset은 module 연결을 수정하지 않는다.

## 외부 영향과 승인
- 외부 발송·공개·비용·삭제 없음. 원격 migration 실행 안 함. 비밀값 저장 안 함.
- 필요한 승인: 승인된 DB 대상에 pending SQL 적용, 사전 백업·schema 확인·로컬 통과 증거 확인 후 진행.

## 후속 작업
- 부모가 Claude 소스 통합·필수 최종 검사·배포 결과를 최종 UX-18 보고서에 포함.

## 추가 검토 (2026-10-23)
- reset:true가 홈 순서만 초기화하고 사용자 아이콘·색상을 보존하도록 수정했다. 해당 회귀 assertion 포함 신규 tests 3/3 Pass.
- 원격 적용 대상·조건·단일 파일 명령·사후 확인은 계약 문서에 명시했다. 원격 SQL 실행하지 않았다.

## 프로젝트 메모 범위 보강
- 기존 journal PATCH에 선택 projectId 검증을 추가했다. archive/restore atomic UPDATE가 user와 project를 동시에 확인한다.
- 프로젝트 불일치·다른 사용자·입력 오류·복원·기존 projectId 생략 호환성 검증 포함 journal/life 14/14 Pass.
- 신규 endpoint/schema 없이 기존 API를 확장했고 UI에는 archive/Undo 양쪽 projectId 전송 계약을 전달했다.
