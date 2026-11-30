# Codex Result Report — HABIT-INSIGHTS-CARDS

## Outcome

- 상태: Completed (implementation and local verification; not deployed)
- 요일별 차이와 특정 기록을 읽기 쉽게 하고, 삭제 후 복귀 및 프로젝트 카드의 정보 순서와 기간 표기를 수정했다.

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| personal-os/insight-summary.tsx, lib/personal-os/focused-insights.mjs | 질문별 결과, 선택 기간의 미완료 횟수와 동률 처리, 최저 날짜 기록 열기 |
| personal-os/thirty-days-insight-panels.tsx, personal-os.css | 0–100% 축을 유지한 152px 요일 막대와 비율 표시 |
| personal-os/thirty-days-screen.tsx | 체크 시각 패널 및 해당 읽기 제거 |
| personal-os/item-actions.tsx | 삭제 성공 후 이전 화면 복귀, 직접 접근 시 챌린지 대체 경로, 캐시와 목록 갱신, 되돌리기 유지 |
| project/project-quick-actions.tsx, home/thirty-days-home-card.tsx, app/projects/projects-screen.tsx, v2.css | 제목 → 진행 칸 → 항목 순서, 전체 너비의 진행 칸, 오른쪽 위 기간 배지 |
| lib/projects/period-label.mjs | 공통 30d/2M/3M/6M/1Y 형식, 임의 기간은 실제 일수 표시 |
| tests/insights-card-refinements.* | 기간/동률 계산과 실제 브라우저 회귀 검사 |

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| pnpm validate:project | Pass | 프로젝트 문서 검사 |
| pnpm exec tsc --noEmit | Pass | 타입 오류 없음 |
| pnpm build | Pass | 기존 비공개 Worker 빌드 |
| 관련 단위 테스트 | Pass | 인사이트/보관/기간/CSS 25개 + 언어 4개 |
| insights-card-refinements.browser.mjs | Pass | 390/430/1440px × Light/Dark, 질문 전환과 요일 비율, 진행 칸 순서·너비, 30d/3M 배지 |
| 삭제 브라우저 회귀 | Pass | 목록 → 현황 → 삭제 시 이전 챌린지 복귀; 새 탭의 직접 주소 → 삭제 시 해당 챌린지 복귀 |
| ui-polish-audit.browser.mjs | Pass | 색·언어·입력 필드·레이아웃 안정성, 8개 화면 및 메뉴/시트/대화상자 |
| ui-spacing-audit.browser.mjs | Pass | 13개 화면 × Light/Dark |
| design-audit.browser.mjs | Pass | 13개 화면 × Light/Dark |

## 완료조건 판정

- [x] 요일별 막대는 0–100% 기준을 유지하고 높이와 숫자로 차이를 보여준다.
- [x] 최저 날짜와 가장 많이 놓친 항목을 각각 확인할 수 있다. 오늘·미래·비대상 날짜는 기존 집계 기준으로 제외한다.
- [x] 체크 시각 패널을 표시하거나 조회하지 않는다. 저장된 기록은 보존한다.
- [x] 삭제 성공 후 상세 화면에 남지 않고 복귀한다. 실패 시 기존 화면에 남는다.
- [x] 진행 칸은 항목보다 위에, 기간 배지는 오른쪽 위에 표시하며 두 언어에서 같은 형식을 사용한다.

## 가정

- 요청의 status 박스는 카드의 진행 칸으로 해석했다. 완료율 축을 잘라 확대하지 않고 시각적 높이와 정확한 숫자를 보강했다.
- 기간이 없는 목표 프로젝트에는 기간을 임의로 만들지 않는다.

## 잔여 위험

- 실제 사용자 계정의 기록을 수정하지 않았고, 합성 데이터의 격리된 D1에서 검증했다.
- 실제 iPhone의 터치 확인과 운영 배포는 이 변경의 로컬 검증에 포함되지 않는다.

## 외부 영향과 승인

- 외부 발송·공개·비용·운영 데이터 삭제: 없음.
- 비밀값을 저장하지 않음. 스키마·권한·날씨 제공처 변경 없음.

## 후속 작업

- 사용자가 운영 반영을 요청하면 현재 배포 소스와 비교하고 검증된 변경을 기존 배포 절차로 반영한다.
